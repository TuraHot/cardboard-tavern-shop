import { Match } from '../types';

export function isMatchPendingConfirmation(match: Match): boolean {
  return (
    match.status === 'pending' &&
    match.confirmation_status === 'pending_confirmation'
  );
}

export function isMatchDisputed(match: Match): boolean {
  return (
    match.status === 'pending' &&
    match.confirmation_status === 'disputed'
  );
}

export function isMatchBlockingNextRound(match: Match): boolean {
  return (
    match.status === 'pending' &&
    match.confirmation_status !== 'pending_confirmation'
  );
}

export function applyAutoConfirmToMatches(
  matches: Match[],
  roundNumber: number
): Match[] {
  return matches.map((m) => {
    if (
      m.round_number === roundNumber &&
      m.status === 'pending' &&
      m.confirmation_status === 'pending_confirmation'
    ) {
      return {
        ...m,
        winner_id: m.reported_winner_id ?? null,
        is_double_loss: Boolean(m.reported_is_double_loss),
        status: 'completed',
        confirmation_status: 'auto_confirmed',
      };
    }
    return m;
  });
}
