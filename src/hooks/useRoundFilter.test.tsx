// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { useRoundFilter } from './useRoundFilter';
import { Match } from '../types';

const makeMatch = (id: string, roundNumber: number, tableNumber: number): Match => ({
  id,
  tournament_id: 't1',
  round_number: roundNumber,
  table_number: tableNumber,
  player1_id: 'p1',
  player2_id: 'p2',
  winner_id: null,
  is_bye: false,
  is_double_loss: false,
  status: 'pending',
  created_at: '2026-01-01T00:00:00Z',
});

describe('useRoundFilter', () => {
  const matches: Match[] = [
    makeMatch('m1', 1, 1),
    makeMatch('m2', 2, 1),
    makeMatch('m3', 2, 2),
    makeMatch('m4', 3, 1),
  ];

  it('defaults to round 1 and syncs when currentRound advances', () => {
    const { result, rerender } = renderHook(
      ({ round }) => useRoundFilter(round, matches),
      { initialProps: { round: 0 as number | undefined } }
    );

    expect(result.current.selectedRoundFilter).toBe(1);
    expect(result.current.availableRounds).toEqual([1]);
    expect(result.current.displayedMatches.map((m) => m.id)).toEqual(['m1']);

    rerender({ round: 2 });
    expect(result.current.selectedRoundFilter).toBe(2);
    expect(result.current.availableRounds).toEqual([1, 2]);
    expect(result.current.displayedMatches.map((m) => m.id)).toEqual(['m2', 'm3']);
  });

  it('allows manually selecting a previous round and filters displayedMatches', () => {
    const { result } = renderHook(() => useRoundFilter(3, matches));

    expect(result.current.selectedRoundFilter).toBe(3);
    expect(result.current.availableRounds).toEqual([1, 2, 3]);
    expect(result.current.displayedMatches.map((m) => m.id)).toEqual(['m4']);

    act(() => {
      result.current.setSelectedRoundFilter(1);
    });

    expect(result.current.selectedRoundFilter).toBe(1);
    expect(result.current.displayedMatches.map((m) => m.id)).toEqual(['m1']);
  });
});
