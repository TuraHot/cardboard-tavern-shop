import { describe, expect, it } from 'vitest';
import { Match, Player } from '../types';
import {
  calculateStandings,
  formatRate,
  getOfficialMatchesForStandings,
  isRoundFullyCompleted,
} from './tiebreaker';

const makePlayer = (
  id: string,
  name: string,
  luckyDrawNumber: number,
  overrides: Partial<Player> = {}
): Player => ({
  id,
  tournament_id: 't1',
  name,
  nation: 'Dragon Empire',
  deck_boss: null,
  lucky_draw_number: luckyDrawNumber,
  is_dropped: false,
  has_received_bye: false,
  created_at: '2026-01-01T00:00:00Z',
  ...overrides,
});

const makeMatch = (
  id: string,
  roundNumber: number,
  player1Id: string,
  player2Id: string | null,
  winnerId: string | null,
  overrides: Partial<Match> = {}
): Match => ({
  id,
  tournament_id: 't1',
  round_number: roundNumber,
  table_number: 1,
  player1_id: player1Id,
  player2_id: player2Id,
  winner_id: winnerId,
  is_bye: player2Id === null,
  is_double_loss: false,
  status: 'completed',
  created_at: '2026-01-01T00:00:00Z',
  ...overrides,
});

describe('formatRate', () => {
  it('formats match win / OMW / OOMW rates to 4 decimal places', () => {
    expect(formatRate(0.5)).toBe('0.5000');
    expect(formatRate(0.44444)).toBe('0.4444');
    expect(formatRate(1)).toBe('1.0000');
    expect(formatRate(0.33)).toBe('0.3300');
  });
});

describe('isRoundFullyCompleted & getOfficialMatchesForStandings', () => {
  it('detects whether all matches in a round are completed', () => {
    const p1 = makePlayer('p1', 'A', 1);
    const p2 = makePlayer('p2', 'B', 2);
    const pending = makeMatch('m1', 1, p1.id, p2.id, null, { status: 'pending' });
    const done = makeMatch('m2', 1, p1.id, p2.id, p1.id, { status: 'completed' });

    expect(isRoundFullyCompleted([done, pending], 1)).toBe(false);
    expect(isRoundFullyCompleted([done], 1)).toBe(true);
    expect(isRoundFullyCompleted([], 1)).toBe(false);
  });

  it('excludes incomplete ongoing round matches from official standings', () => {
    const r1Done = makeMatch('m1', 1, 'p1', 'p2', 'p1');
    const r2Pending = makeMatch('m2', 2, 'p1', 'p2', null, { status: 'pending' });
    const r2Done = makeMatch('m3', 2, 'p3', 'p4', 'p3');

    const official = getOfficialMatchesForStandings(
      { current_round: 2, status: 'ongoing' },
      [r1Done, r2Pending, r2Done]
    );

    expect(official.map((m) => m.id)).toEqual(['m1']);
  });
});

describe('calculateStandings', () => {
  it('calculates points for wins (3), BYEs (3), losses (0), and double losses (0)', () => {
    const players = [
      makePlayer('p1', 'Alice', 1),
      makePlayer('p2', 'Bob', 2),
      makePlayer('p3', 'Charlie', 3),
    ];

    const matches: Match[] = [
      makeMatch('m1', 1, 'p1', 'p2', 'p1'),
      makeMatch('m2', 1, 'p3', null, 'p3', { is_bye: true }),
      makeMatch('m3', 2, 'p2', 'p3', null, { is_double_loss: true }),
    ];

    const standings = calculateStandings(players, matches);
    const byId = Object.fromEntries(standings.map((s) => [s.player.id, s]));

    expect(byId.p1.points).toBe(3);
    expect(byId.p1.wins).toBe(1);
    expect(byId.p1.losses).toBe(0);

    expect(byId.p3.points).toBe(3);
    expect(byId.p3.byes).toBe(1);
    expect(byId.p3.losses).toBe(1);

    expect(byId.p2.points).toBe(0);
    expect(byId.p2.losses).toBe(2);
  });

  it('applies the 0.33 minimum floor on OMW and breaks exact ties by lucky_draw_number', () => {
    const players = [
      makePlayer('p1', 'HighLucky', 10),
      makePlayer('p2', 'LowLucky', 2),
      makePlayer('p3', 'Opp1', 3),
      makePlayer('p4', 'Opp2', 4),
    ];

    const matches: Match[] = [
      makeMatch('m1', 1, 'p1', 'p3', 'p1'),
      makeMatch('m2', 1, 'p2', 'p4', 'p2'),
    ];

    const standings = calculateStandings(players, matches);

    // Both winners beat 0%-win opponents, whose win rate floors at 0.33
    expect(standings[0].omw).toBeCloseTo(0.33, 4);
    expect(standings[1].omw).toBeCloseTo(0.33, 4);
    // With identical points, OMW, and OOMW, smaller lucky_draw_number wins tiebreaker
    expect(standings[0].player.id).toBe('p2');
    expect(standings[1].player.id).toBe('p1');
  });

  it('ranks higher OMW above lower OMW when points are equal', () => {
    const players = [
      makePlayer('p1', 'StrongOppWinner', 1),
      makePlayer('p2', 'WeakOppWinner', 2),
      makePlayer('p3', 'OpponentA', 3),
      makePlayer('p4', 'OpponentB', 4),
    ];

    const matches: Match[] = [
      // Round 1
      makeMatch('m1', 1, 'p1', 'p3', 'p1'),
      makeMatch('m2', 1, 'p2', 'p4', 'p2'),
      // Round 2: OpponentA beats OpponentB, while p1 & p2 get BYEs so points stay equal (6)
      makeMatch('m3', 2, 'p3', 'p4', 'p3'),
      makeMatch('m4', 2, 'p1', null, 'p1', { is_bye: true }),
      makeMatch('m5', 2, 'p2', null, 'p2', { is_bye: true }),
    ];

    const standings = calculateStandings(players, matches);

    expect(standings[0].player.id).toBe('p1');
    expect(standings[1].player.id).toBe('p2');
    expect(standings[0].omw).toBeGreaterThan(standings[1].omw);
  });
});
