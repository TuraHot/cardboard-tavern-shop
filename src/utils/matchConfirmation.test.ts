import { describe, it, expect } from 'vitest';
import { Match, Player } from '../types';
import {
  applyAutoConfirmToMatches,
  isMatchBlockingNextRound,
  isMatchDisputed,
  isMatchPendingConfirmation,
} from './matchConfirmation';
import { calculateStandings } from './tiebreaker';
import { generateSwissPairings } from './pairing';

function makePlayer(id: string, name: string, luckyDrawNumber: number): Player {
  return {
    id,
    tournament_id: 'tour-1',
    name,
    nation: 'Dragon Empire',
    deck_boss: 'Varga Dragres',
    lucky_draw_number: luckyDrawNumber,
    is_dropped: false,
    has_received_bye: false,
    registration_status: 'approved',
    created_at: '2026-01-01T00:00:00Z',
  };
}

function makeMatch(overrides: Partial<Match>): Match {
  return {
    id: 'm-1',
    tournament_id: 'tour-1',
    round_number: 1,
    table_number: 1,
    player1_id: 'p1',
    player2_id: 'p2',
    winner_id: null,
    is_bye: false,
    is_double_loss: false,
    status: 'pending',
    confirmation_status: 'none',
    created_at: '2026-01-01T00:00:00Z',
    ...overrides,
  };
}

describe('matchConfirmation helpers', () => {
  it('distinguishes pending_confirmation, disputed, and blocking matches', () => {
    const noneMatch = makeMatch({ id: 'm1', status: 'pending', confirmation_status: 'none' });
    const pendingConfMatch = makeMatch({
      id: 'm2',
      status: 'pending',
      confirmation_status: 'pending_confirmation',
      reported_winner_id: 'p1',
    });
    const disputedMatch = makeMatch({
      id: 'm3',
      status: 'pending',
      confirmation_status: 'disputed',
      reported_winner_id: 'p1',
    });
    const completedMatch = makeMatch({
      id: 'm4',
      status: 'completed',
      confirmation_status: 'confirmed',
      winner_id: 'p1',
    });

    expect(isMatchPendingConfirmation(pendingConfMatch)).toBe(true);
    expect(isMatchPendingConfirmation(noneMatch)).toBe(false);
    expect(isMatchPendingConfirmation(completedMatch)).toBe(false);

    expect(isMatchDisputed(disputedMatch)).toBe(true);
    expect(isMatchDisputed(pendingConfMatch)).toBe(false);

    expect(isMatchBlockingNextRound(noneMatch)).toBe(true);
    expect(isMatchBlockingNextRound(disputedMatch)).toBe(true);
    expect(isMatchBlockingNextRound(pendingConfMatch)).toBe(false);
    expect(isMatchBlockingNextRound(completedMatch)).toBe(false);
  });

  it('auto-confirms only pending_confirmation matches in the target round and updates standings & round 2 pairings', () => {
    const players = [
      makePlayer('p1', 'Alice', 1),
      makePlayer('p2', 'Bob', 2),
      makePlayer('p3', 'Carol', 3),
      makePlayer('p4', 'Dave', 4),
    ];

    const round1Matches: Match[] = [
      makeMatch({
        id: 'm1',
        round_number: 1,
        table_number: 1,
        player1_id: 'p1',
        player2_id: 'p2',
        status: 'pending',
        confirmation_status: 'pending_confirmation',
        reported_winner_id: 'p1',
        reported_is_double_loss: false,
      }),
      makeMatch({
        id: 'm2',
        round_number: 1,
        table_number: 2,
        player1_id: 'p3',
        player2_id: 'p4',
        status: 'completed',
        confirmation_status: 'confirmed',
        winner_id: 'p3',
      }),
      makeMatch({
        id: 'm-other-round',
        round_number: 2,
        table_number: 1,
        player1_id: 'p2',
        player2_id: 'p4',
        status: 'pending',
        confirmation_status: 'pending_confirmation',
        reported_winner_id: 'p2',
      }),
    ];

    const updated = applyAutoConfirmToMatches(round1Matches, 1);

    expect(updated[0]).toMatchObject({
      id: 'm1',
      status: 'completed',
      confirmation_status: 'auto_confirmed',
      winner_id: 'p1',
      is_double_loss: false,
    });
    expect(updated[1]).toEqual(round1Matches[1]);
    expect(updated[2]).toEqual(round1Matches[2]);

    const r1Only = updated.filter((m) => m.round_number === 1);
    const standings = calculateStandings(players, r1Only);
    const pointsById = new Map(standings.map((s) => [s.player.id, s.points]));
    expect(pointsById.get('p1')).toBe(3);
    expect(pointsById.get('p2')).toBe(0);
    expect(pointsById.get('p3')).toBe(3);
    expect(pointsById.get('p4')).toBe(0);

    const round2 = generateSwissPairings('tour-1', 2, players, r1Only);
    expect(round2.matches).toHaveLength(2);
    const tablePairs = round2.matches.map((m) =>
      [m.player1_id, m.player2_id].sort().join('-'),
    );
    expect(tablePairs).toContain('p1-p3');
    expect(tablePairs).toContain('p2-p4');
  });

  it('auto-confirms reported_is_double_loss cleanly without awarding points', () => {
    const players = [makePlayer('p1', 'Alice', 1), makePlayer('p2', 'Bob', 2)];
    const matches: Match[] = [
      makeMatch({
        id: 'm1',
        round_number: 1,
        player1_id: 'p1',
        player2_id: 'p2',
        status: 'pending',
        confirmation_status: 'pending_confirmation',
        reported_winner_id: null,
        reported_is_double_loss: true,
      }),
    ];

    const updated = applyAutoConfirmToMatches(matches, 1);
    expect(updated[0]).toMatchObject({
      status: 'completed',
      confirmation_status: 'auto_confirmed',
      winner_id: null,
      is_double_loss: true,
    });

    const standings = calculateStandings(players, updated);
    expect(standings.every((s) => s.points === 0 && s.losses === 1)).toBe(true);
  });
});
