import { useState, useEffect, useCallback, useMemo } from 'react';
import { supabase } from '../lib/supabase';
import { Tournament, Player, Match } from '../types';
import {
  calculateStandings,
  getOfficialMatchesForStandings,
  isRoundFullyCompleted,
} from '../utils/tiebreaker';
import { ensureNationsLoaded } from '../utils/nations';
import { ensureBossesLoaded } from '../utils/bosses';

export function useTournamentLive(
  tournamentId: string | undefined,
  channelPrefix: string
) {
  const [tournament, setTournament] = useState<Tournament | null>(null);
  const [allPlayers, setAllPlayers] = useState<Player[]>([]);
  const [matches, setMatches] = useState<Match[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchData = useCallback(async () => {
    if (!tournamentId) return;
    try {
      const [tRes, pRes, mRes] = await Promise.all([
        supabase.from('tournaments').select('*').eq('id', tournamentId).single(),
        supabase
          .from('players')
          .select('*')
          .eq('tournament_id', tournamentId)
          .order('lucky_draw_number', { ascending: true, nullsFirst: false })
          .order('created_at', { ascending: true }),
        supabase
          .from('matches')
          .select('*')
          .eq('tournament_id', tournamentId)
          .order('round_number', { ascending: true })
          .order('table_number', { ascending: true }),
        ensureNationsLoaded(),
        ensureBossesLoaded(),
      ]);

      if (tRes.error) throw tRes.error;
      if (pRes.error) throw pRes.error;
      if (mRes.error) throw mRes.error;

      setTournament(tRes.data);
      setAllPlayers((pRes.data || []) as Player[]);
      setMatches((mRes.data || []) as Match[]);
    } catch (err) {
      console.error(`Error fetching tournament data (${channelPrefix}):`, err);
    } finally {
      setLoading(false);
    }
  }, [tournamentId, channelPrefix]);

  useEffect(() => {
    if (!tournamentId) {
      setLoading(false);
      return;
    }

    fetchData();

    let timer: ReturnType<typeof setTimeout> | undefined;
    const refresh = () => {
      clearTimeout(timer);
      timer = setTimeout(fetchData, 300);
    };

    const channel = supabase
      .channel(`${channelPrefix}:${tournamentId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'tournaments',
          filter: `id=eq.${tournamentId}`,
        },
        refresh
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'players',
          filter: `tournament_id=eq.${tournamentId}`,
        },
        refresh
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'matches',
          filter: `tournament_id=eq.${tournamentId}`,
        },
        refresh
      )
      .subscribe();

    return () => {
      clearTimeout(timer);
      supabase.removeChannel(channel);
    };
  }, [tournamentId, channelPrefix, fetchData]);

  const players = useMemo(
    () =>
      allPlayers.filter(
        (p) => (p.registration_status ?? 'approved') === 'approved'
      ),
    [allPlayers]
  );

  const pendingPlayers = useMemo(
    () => allPlayers.filter((p) => p.registration_status === 'pending'),
    [allPlayers]
  );

  const currentRoundMatches = useMemo(() => {
    if (!tournament) return [];
    return matches.filter((m) => m.round_number === tournament.current_round);
  }, [matches, tournament]);

  const isCurrentRoundFullyCompleted = useMemo(() => {
    if (!tournament) return false;
    return isRoundFullyCompleted(matches, tournament.current_round);
  }, [matches, tournament]);

  const standings = useMemo(() => {
    if (!tournament) return [];
    const officialMatches = getOfficialMatchesForStandings(tournament, matches);
    return calculateStandings(players, officialMatches);
  }, [players, matches, tournament]);

  return {
    tournament,
    setTournament,
    allPlayers,
    players,
    pendingPlayers,
    matches,
    loading,
    refetch: fetchData,
    currentRoundMatches,
    isCurrentRoundFullyCompleted,
    standings,
  };
}
