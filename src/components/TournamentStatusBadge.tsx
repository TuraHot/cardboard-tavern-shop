import React from 'react';
import { CheckCircle, Swords } from 'lucide-react';
import { Tournament } from '../types';

interface TournamentStatusBadgeProps {
  tournament: Pick<
    Tournament,
    'status' | 'current_round' | 'max_rounds' | 'max_players'
  >;
  showCapacity?: boolean;
}

export const TournamentStatusBadge: React.FC<TournamentStatusBadgeProps> = ({
  tournament,
  showCapacity = false,
}) => {
  if (tournament.status === 'registering') {
    return (
      <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-emerald-950/60 text-emerald-300 border border-emerald-500/30 font-semibold flex items-center gap-1.5">
        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
        <span>
          เปิดรับสมัคร
          {showCapacity && tournament.max_players
            ? ` (${tournament.max_players} คน)`
            : ''}
        </span>
      </span>
    );
  }

  if (tournament.status === 'ongoing') {
    return (
      <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-amber-950/60 text-amber-300 border border-amber-500/30 font-semibold flex items-center gap-1.5">
        <Swords className="w-3.5 h-3.5 text-amber-400" />
        <span>
          กำลังแข่งขัน รอบที่ {tournament.current_round}/{tournament.max_rounds}
        </span>
      </span>
    );
  }

  return (
    <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-white/[0.06] text-gray-300 border border-white/10 font-semibold flex items-center gap-1.5">
      <CheckCircle className="w-3.5 h-3.5 text-gray-400" />
      <span>จบการแข่งขันแล้ว</span>
    </span>
  );
};
