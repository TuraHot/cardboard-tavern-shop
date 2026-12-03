import { useEffect, useMemo, useState } from 'react';
import { Match } from '../types';

export function useRoundFilter(
  currentRound: number | undefined,
  matches: Match[]
) {
  const [selectedRoundFilter, setSelectedRoundFilter] = useState<number>(1);

  useEffect(() => {
    if (currentRound && currentRound > 0) {
      setSelectedRoundFilter(currentRound);
    }
  }, [currentRound]);

  const totalRoundsPlayed = currentRound ?? 0;

  const availableRounds = useMemo(
    () =>
      Array.from({ length: Math.max(1, totalRoundsPlayed) }, (_, i) => i + 1),
    [totalRoundsPlayed]
  );

  const displayedMatches = useMemo(
    () => matches.filter((m) => m.round_number === selectedRoundFilter),
    [matches, selectedRoundFilter]
  );

  return {
    selectedRoundFilter,
    setSelectedRoundFilter,
    availableRounds,
    displayedMatches,
  };
}
