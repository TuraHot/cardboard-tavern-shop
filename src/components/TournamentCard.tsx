import React from 'react';
import { Calendar, Copy, MapPin, Trash2, Users } from 'lucide-react';
import { Tournament } from '../types';
import {
  DEFAULT_BANNER_URL,
  DEFAULT_LOCATION,
  DEFAULT_STORE_NAME,
  SHOP_LOGO_URL,
} from '../utils/tournaments';

interface TournamentCardProps {
  tournament: Tournament;
  index: number;
  currentPlayers: number;
  isAdmin: boolean;
  formattedDate: string;
  onSelect: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
}

export const TournamentCard: React.FC<TournamentCardProps> = ({
  tournament,
  index,
  currentPlayers,
  isAdmin,
  formattedDate,
  onSelect,
  onDuplicate,
  onDelete,
}) => {
  const isRegistering = tournament.status === 'registering';
  const isOngoing = tournament.status === 'ongoing';
  const isCompleted = tournament.status === 'completed';

  const bannerImage =
    tournament.banner_url ||
    (index % 2 === 0 ? DEFAULT_BANNER_URL : '/images/vanguard_banner_2.jpg');

  const maxCap = tournament.max_players || 20;
  const capacityRatio = maxCap > 0 ? currentPlayers / maxCap : 0;
  const isFull = currentPlayers >= maxCap;
  const isNearFull = !isFull && capacityRatio >= 0.75;
  const capacityPercent = Math.round(Math.min(capacityRatio, 1) * 100);
  const isFreeEntry = (tournament.entry_fee ?? 70) === 0;
  const feeText = isFreeEntry ? 'Free' : `฿${tournament.entry_fee ?? 70}`;
  const shopName = tournament.store_name || DEFAULT_STORE_NAME;
  const venue = tournament.location || DEFAULT_LOCATION;

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onSelect}
      onKeyDown={(e) => {
        if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault();
          onSelect();
        }
      }}
      className="w-full max-w-[380px] rounded-2xl border border-white/[0.08] bg-[#0d121f] hover:border-amber-400/50 shadow-[0_15px_35px_-10px_rgba(0,0,0,0.8)] overflow-hidden flex flex-col justify-between transition-all duration-300 hover:-translate-y-1.5 cursor-pointer group focus:outline-none focus:ring-2 focus:ring-amber-500/50"
    >
      <div>
        <div className="relative aspect-[6/5] w-full overflow-hidden bg-black/80">
          <img
            src={bannerImage}
            alt={tournament.name}
            className="w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-500"
            onError={(e) => {
              const img = e.currentTarget;
              if (img.dataset.fallbackApplied) {
                img.style.display = 'none';
                return;
              }
              img.dataset.fallbackApplied = '1';
              img.src = DEFAULT_BANNER_URL;
            }}
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#0d121f] via-transparent to-black/20 pointer-events-none" />

          <div className="absolute top-2.5 left-2.5 z-10 flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-black/75 backdrop-blur-md border border-white/15 text-[11px] font-bold text-white shadow-md">
            <Calendar className="w-3 h-3 text-slate-300" />
            <span>{formattedDate}</span>
          </div>

          <div className="absolute top-2.5 right-2.5 z-10 flex items-center gap-2">
            {isRegistering && (
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-md bg-emerald-500/20 border border-emerald-400/60 text-emerald-300 text-[10px] font-black uppercase tracking-wider backdrop-blur-md shadow-lg">
                <span className="w-2 h-2 rounded-full bg-current animate-pulse mr-1.5" />
                <span>RECEPTION</span>
              </span>
            )}
            {isOngoing && (
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-md bg-amber-500/20 border border-amber-400/60 text-amber-300 text-[10px] font-black uppercase tracking-wider backdrop-blur-md shadow-lg">
                <span className="w-2 h-2 rounded-full bg-current animate-pulse mr-1.5" />
                <span>ONGOING R{tournament.current_round}</span>
              </span>
            )}
            {isCompleted && (
              <span className="px-2.5 py-0.5 rounded-md bg-slate-800/80 border border-white/20 text-gray-300 text-[10px] font-bold uppercase tracking-wider backdrop-blur-md shadow-lg">
                COMPLETED
              </span>
            )}
          </div>

          <div className="absolute bottom-2.5 right-2.5 z-10 text-[9px] font-mono uppercase tracking-widest text-amber-300 font-black bg-black/70 px-2 py-0.5 rounded-md backdrop-blur-sm border border-amber-500/30">
            {tournament.format}
          </div>
        </div>

        <div className="p-3.5 pt-3">
          <h3 className="text-[15px] font-black text-white tracking-tight leading-snug line-clamp-1 mb-2 group-hover:text-amber-300 transition-colors uppercase">
            {tournament.name}
          </h3>

          <div className="space-y-1 text-xs">
            <div className="flex items-center gap-2 text-gray-200">
              <div className="w-4 h-4 rounded-full bg-gradient-to-tr from-amber-500 to-amber-700 flex-shrink-0 flex items-center justify-center p-[1px] shadow-sm overflow-hidden">
                <img
                  src={SHOP_LOGO_URL}
                  alt="CT"
                  className="w-full h-full object-cover rounded-full"
                  onError={(e) => {
                    (e.target as HTMLElement).style.display = 'none';
                  }}
                />
              </div>
              <span className="font-semibold text-[13px] text-gray-200 truncate">
                {shopName}
              </span>
            </div>

            <div className="flex items-center gap-1.5 text-gray-400 font-normal">
              <MapPin className="w-3.5 h-3.5 text-rose-500 fill-rose-500/20 flex-shrink-0" />
              <span className="text-[12px] text-gray-400 truncate">
                {venue}
              </span>
            </div>
          </div>
        </div>
      </div>

      <div className="p-3.5 pt-1">
        <div className="h-1.5 w-full bg-slate-800 rounded-full overflow-hidden mb-2.5">
          <div
            className={`h-full rounded-full transition-all duration-500 ${
              isFull
                ? 'bg-red-500'
                : isNearFull
                  ? 'bg-amber-500'
                  : 'bg-emerald-500'
            }`}
            style={{ width: `${capacityPercent}%` }}
          />
        </div>

        <div className="flex items-center justify-between pt-2.5 border-t border-white/[0.06] gap-2 flex-wrap">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span
              className={
                isFreeEntry
                  ? 'inline-flex items-center px-2.5 py-1 rounded-lg bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 text-[11px] font-mono font-semibold'
                  : 'inline-flex items-center px-2.5 py-1 rounded-lg bg-[#161e30] border border-white/10 text-[11px] font-mono font-bold text-gray-300 shadow-inner'
              }
            >
              {feeText}
            </span>

            <span
              title={isFull ? 'เต็มแล้ว' : undefined}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-mono font-bold ${
                isFull
                  ? 'bg-red-500/15 text-red-400 border border-red-500/30'
                  : isNearFull
                    ? 'bg-amber-500/15 text-amber-400 border border-amber-500/30'
                    : 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
              }`}
            >
              <Users className="w-3 h-3 shrink-0" />
              <span>
                {currentPlayers}/{maxCap}
              </span>
            </span>
          </div>

          {isAdmin && (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onDuplicate();
                }}
                className="p-1.5 px-2 rounded-lg bg-cyan-500/10 hover:bg-cyan-500/20 text-cyan-300 hover:text-cyan-200 border border-cyan-500/30 transition-all text-xs font-semibold flex items-center gap-1 shadow-sm active:scale-95"
                title="คัดลอกการแข่งขันนี้"
              >
                <Copy className="w-3.5 h-3.5" />
                <span className="text-[11px]">คัดลอก</span>
              </button>

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onDelete();
                }}
                className="p-1.5 px-2.5 rounded-lg bg-rose-950/40 hover:bg-rose-900/80 text-rose-400 hover:text-rose-200 border border-rose-500/20 hover:border-rose-500/40 transition-all text-xs font-semibold flex items-center gap-1 shadow-sm active:scale-95"
                title="ลบการแข่งขัน"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span className="text-[11px]">ลบ</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
