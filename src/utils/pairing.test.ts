import { describe, expect, it } from 'vitest';
import { Match, Player } from '../types';
import { generateSwissPairings } from './pairing';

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

const makeCompletedMatch = (
  id: string,
  roundNumber: number,
  tableNumber: number,
  player1Id: string,
  player2Id: string | null,
  winnerId: string | null
): Match => ({
  id,
  tournament_id: 't1',
  round_number: roundNumber,
  table_number: tableNumber,
  player1_id: player1Id,
  player2_id: player2Id,
  winner_id: winnerId,
  is_bye: player2Id === null,
  is_double_loss: false,
  status: 'completed',
  created_at: '2026-01-01T00:00:00Z',
});

function simulateSwissTournament(playerCount: number, rounds: number) {
  const players = Array.from({ length: playerCount }, (_, idx) =>
    makePlayer(`p${idx + 1}`, `Player ${idx + 1}`, idx + 1)
  );
  const allMatches: Match[] = [];
  const seenPairs = new Set<string>();
  const byeRecipients: string[] = [];

  for (let r = 1; r <= rounds; r++) {
    const result = generateSwissPairings('t1', r, players, allMatches);
    if (result.byePlayerId) {
      byeRecipients.push(result.byePlayerId);
      const byePlayer = players.find((p) => p.id === result.byePlayerId);
      if (byePlayer) byePlayer.has_received_bye = true;
    }

    result.matches.forEach((m, idx) => {
      if (!m.is_bye && m.player2_id) {
        const pairKey = [m.player1_id, m.player2_id].sort().join('-');
        expect(seenPairs.has(pairKey)).toBe(false);
        seenPairs.add(pairKey);
      }

      allMatches.push(
        makeCompletedMatch(
          `r${r}-t${idx + 1}`,
          r,
          m.table_number,
          m.player1_id,
          m.player2_id,
          m.is_bye ? m.player1_id : m.player1_id
        )
      );
    });
  }

  return { allMatches, seenPairs, byeRecipients };
}

describe('generateSwissPairings', () => {
  it('throws when fewer than 2 active players remain', () => {
    const players = [
      makePlayer('p1', 'Active', 1),
      makePlayer('p2', 'Dropped', 2, { is_dropped: true }),
    ];

    expect(() => generateSwissPairings('t1', 1, players, [])).toThrow(
      'ต้องมีผู้เล่นที่ยังอยู่ในการแข่งขันอย่างน้อย 2 คน'
    );
  });

  it('excludes dropped players and assigns BYE to an odd lowest-ranked player without prior BYE', () => {
    const players = [
      makePlayer('p1', 'Winner1', 1),
      makePlayer('p2', 'LoserWithBye', 2, { has_received_bye: true }),
      makePlayer('p3', 'LoserNoBye', 3, { has_received_bye: false }),
      makePlayer('p4', 'DroppedPlayer', 4, { is_dropped: true }),
    ];

    const round1Matches: Match[] = [
      makeCompletedMatch('m1', 1, 1, 'p1', 'p3', 'p1'),
      makeCompletedMatch('m2', 1, 2, 'p2', null, 'p2'),
    ];

    const result = generateSwissPairings('t1', 2, players, round1Matches);

    expect(result.byePlayerId).toBe('p3');
    expect(result.matches).toHaveLength(2);

    const pairedIds = result.matches
      .filter((m) => !m.is_bye)
      .flatMap((m) => [m.player1_id, m.player2_id]);
    expect(pairedIds.sort()).toEqual(['p1', 'p2']);
    expect(pairedIds).not.toContain('p4');

    const byeMatch = result.matches.find((m) => m.is_bye);
    expect(byeMatch).toMatchObject({
      player1_id: 'p3',
      player2_id: null,
      winner_id: 'p3',
      status: 'completed',
    });
  });

  it('avoids rematches in Swiss Round 2 with 4 players', () => {
    const players = [
      makePlayer('p1', 'P1', 1),
      makePlayer('p2', 'P2', 2),
      makePlayer('p3', 'P3', 3),
      makePlayer('p4', 'P4', 4),
    ];

    const round1Matches: Match[] = [
      makeCompletedMatch('m1', 1, 1, 'p1', 'p2', 'p1'),
      makeCompletedMatch('m2', 1, 2, 'p3', 'p4', 'p3'),
    ];

    const round2 = generateSwissPairings('t1', 2, players, round1Matches);

    expect(round2.byePlayerId).toBeNull();
    expect(round2.matches).toHaveLength(2);

    const pairs = round2.matches.map((m) =>
      [m.player1_id, m.player2_id].sort().join('-')
    );

    expect(pairs).toContain('p1-p3');
    expect(pairs).toContain('p2-p4');
  });

  it('runs 3 rounds of 6-player Swiss with zero rematches and no BYE', () => {
    const { seenPairs, byeRecipients } = simulateSwissTournament(6, 3);
    expect(seenPairs.size).toBe(9);
    expect(byeRecipients).toHaveLength(0);
  });

  it('runs 3 rounds of 8-player Swiss with zero rematches and no BYE', () => {
    const { seenPairs, byeRecipients } = simulateSwissTournament(8, 3);
    expect(seenPairs.size).toBe(12);
    expect(byeRecipients).toHaveLength(0);
  });

  it('falls back cleanly when only 2 active players exist and already played each other', () => {
    const players = [
      makePlayer('p1', 'P1', 1),
      makePlayer('p2', 'P2', 2),
    ];
    const round1 = [makeCompletedMatch('m1', 1, 1, 'p1', 'p2', 'p1')];

    const round2 = generateSwissPairings('t1', 2, players, round1);
    expect(round2.byePlayerId).toBeNull();
    expect(round2.matches).toHaveLength(1);
    expect([round2.matches[0].player1_id, round2.matches[0].player2_id].sort()).toEqual([
      'p1',
      'p2',
    ]);
  });
});
