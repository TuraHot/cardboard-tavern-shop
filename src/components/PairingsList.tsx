import React, { useState } from 'react';
import { Match, Player } from '../types';
import {
  Search,
  Trophy,
  XCircle,
  Clock,
  ChevronRight,
  Swords,
  Shield,
  Printer,
  X,
  AlertTriangle,
  Hourglass,
} from 'lucide-react';

interface PlayerMatchSlotProps {
  player?: Player;
  won: boolean;
  lost: boolean;
  isPending: boolean;
}

const PlayerMatchSlot: React.FC<PlayerMatchSlotProps> = ({
  player,
  won,
  lost,
  isPending,
}) => (
  <div
    className={`flex-1 min-w-0 flex items-center justify-between gap-2 p-3.5 rounded-xl border transition-all ${
      won
        ? 'bg-emerald-950/20 border-emerald-500/50 shadow-[0_0_15px_rgba(52,211,153,0.15)] ring-1 ring-emerald-500/20'
        : lost
          ? 'bg-slate-800/40 border-slate-700/70'
          : 'bg-slate-800/40 border-slate-700/70 hover:border-slate-600'
    }`}
  >
    <div className="flex flex-col gap-1.5 min-w-0">
      <div className="flex items-center gap-2 min-w-0">
        <span className="font-mono text-xs px-2 py-0.5 rounded bg-emerald-950/60 text-emerald-300 border border-emerald-500/30 font-bold shrink-0">
          🍀 #{player?.lucky_draw_number ?? '-'}
        </span>
        <span
          className={`font-bold text-base truncate ${won ? 'text-emerald-200' : 'text-white'}`}
        >
          {player?.name ?? 'ไม่พบข้อมูล'}
        </span>
      </div>
    </div>

    {won && (
      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-emerald-500/20 text-emerald-200 border border-emerald-500/40 text-xs font-black shadow-sm shrink-0">
        <Trophy className="w-3.5 h-3.5 text-emerald-300" />
        <span>ชนะ</span>
      </span>
    )}
    {lost && (
      <span className="bg-red-500/10 text-red-400 border border-red-500/20 px-2.5 py-1 rounded text-xs font-medium shrink-0">
        แพ้
      </span>
    )}
    {isPending && (
      <span className="bg-slate-700/50 text-slate-300 border border-slate-600/50 px-2.5 py-1 rounded text-xs font-medium shrink-0">
        กำลังแข่งขัน
      </span>
    )}
  </div>
);

interface PairingsListProps {
  matches: Match[];
  players: Player[];
  onSelectMatch?: (match: Match) => void;
  canReport?: boolean;
  onExportPdf?: () => void;
}

export const PairingsList: React.FC<PairingsListProps> = ({
  matches,
  players,
  onSelectMatch,
  canReport = true,
  onExportPdf,
}) => {
  const [searchQuery, setSearchQuery] = useState('');

  const playerMap = new Map<string, Player>();
  for (const p of players) {
    playerMap.set(p.id, p);
  }

  const filteredMatches = matches.filter((m) => {
    if (!searchQuery.trim()) return true;
    const lower = searchQuery.toLowerCase().trim();
    const cleanQuery = lower.replace('🍀', '').trim();

    const p1 = playerMap.get(m.player1_id);
    const p2 = m.player2_id ? playerMap.get(m.player2_id) : undefined;

    const matchP1 =
      p1 &&
      (p1.name.toLowerCase().includes(lower) ||
        (p1.lucky_draw_number !== null &&
          p1.lucky_draw_number !== undefined &&
          p1.lucky_draw_number.toString() === cleanQuery));

    const matchP2 =
      p2 &&
      (p2.name.toLowerCase().includes(lower) ||
        (p2.lucky_draw_number !== null &&
          p2.lucky_draw_number !== undefined &&
          p2.lucky_draw_number.toString() === cleanQuery));

    const matchTable = m.table_number.toString() === cleanQuery;

    return matchP1 || matchP2 || matchTable;
  });

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="relative flex-1 min-w-[240px]">
          <Search className="w-4 h-4 text-gray-400 absolute left-4 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="ค้นหาชื่อผู้เล่น, โต๊ะ หรือหมายเลข 🍀..."
            className="w-full pl-11 pr-9 py-2.5 rounded-xl bg-[#0b101c]/80 border border-white/[0.08] text-sm text-white placeholder-gray-500 focus:outline-none focus:border-amber-500/60 focus:ring-1 focus:ring-amber-500/30 transition-all shadow-inner"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="ล้างคำค้นหา"
              className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-white p-0.5 rounded transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {onExportPdf && (
          <button
            type="button"
            onClick={onExportPdf}
            className="px-3.5 py-2.5 rounded-xl bg-white/[0.05] hover:bg-white/10 text-amber-300 hover:text-amber-200 border border-amber-500/30 font-bold text-xs sm:text-sm flex items-center gap-2 transition-all shadow-sm shrink-0 active:scale-95"
            title="พิมพ์หรือบันทึกตารางจับคู่นี้เป็น PDF"
          >
            <Printer className="w-4 h-4 text-amber-400" />
            <span>Export PDF ตารางแข่งขัน</span>
          </button>
        )}
      </div>

      {filteredMatches.length === 0 ? (
        <div className="p-12 text-center rounded-2xl bg-[#0c121e]/80 border border-white/[0.06] text-gray-500">
          <Swords className="w-10 h-10 mx-auto mb-3 text-gray-600 opacity-60" />
          <p className="text-sm">ไม่พบคู่แข่งขันที่ค้นหา หรือยังไม่มีการจับคู่ในรอบนี้</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3.5">
          {filteredMatches.map((match) => {
            const p1 = playerMap.get(match.player1_id);
            const p2 = match.player2_id ? playerMap.get(match.player2_id) : undefined;
            const isCompleted = match.status === 'completed';
            const isBye = match.is_bye || !p2;
            const confStatus = match.confirmation_status ?? 'none';
            const isPendingConfirmation =
              !isCompleted && confStatus === 'pending_confirmation';
            const isDisputed = !isCompleted && confStatus === 'disputed';

            const reportedWinnerName = match.reported_winner_id
              ? playerMap.get(match.reported_winner_id)?.name
              : undefined;

            const isDoubleLoss = isCompleted && Boolean(match.is_double_loss);
            const p1Won =
              isCompleted && !isDoubleLoss && match.winner_id === match.player1_id;
            const p2Won =
              isCompleted &&
              !isDoubleLoss &&
              Boolean(p2 && match.winner_id === p2.id);
            const p1Lost =
              isCompleted &&
              !isBye &&
              (isDoubleLoss ||
                (match.winner_id !== null &&
                  match.winner_id !== match.player1_id));
            const p2Lost =
              isCompleted &&
              !isBye &&
              (isDoubleLoss ||
                (match.winner_id !== null &&
                  Boolean(p2 && match.winner_id !== p2.id)));

            return (
              <div
                key={match.id}
                role={canReport && !isBye ? 'button' : undefined}
                tabIndex={canReport && !isBye ? 0 : undefined}
                onClick={() =>
                  canReport && !isBye && onSelectMatch && onSelectMatch(match)
                }
                onKeyDown={(e) => {
                  if (
                    canReport &&
                    !isBye &&
                    onSelectMatch &&
                    (e.key === 'Enter' || e.key === ' ')
                  ) {
                    e.preventDefault();
                    onSelectMatch(match);
                  }
                }}
                className={`p-4 rounded-2xl border transition-all tcg-card sleeve-frame ${
                  canReport && !isBye
                    ? 'cursor-pointer hover:border-amber-500/40 hover:shadow-[0_10px_25px_-5px_rgba(245,158,11,0.15)] hover:-translate-y-0.5 focus:outline-none focus:ring-2 focus:ring-amber-500/50'
                    : ''
                } ${
                  isDisputed
                    ? 'bg-rose-950/20 border-rose-500/45 shadow-lg'
                    : isPendingConfirmation
                      ? 'bg-[#0b1626] border-cyan-500/35 shadow-lg'
                      : isCompleted
                        ? 'bg-[#0a0f1b]/90 border-white/[0.06]'
                        : 'bg-[#0d1424] border-white/[0.1] shadow-lg'
                }`}
              >
                <div className="flex items-center justify-between mb-3.5 border-b border-white/[0.06] pb-2.5 flex-wrap gap-2">
                  <div className="flex items-center gap-2.5">
                    <span className="font-mono font-bold text-xs px-2.5 py-1 rounded-md bg-gradient-to-r from-amber-500/20 to-amber-600/10 text-amber-200 border border-amber-500/30 shadow-sm flex items-center gap-1.5">
                      <Shield className="w-3 h-3 text-amber-400" />
                      <span>โต๊ะ {match.table_number}</span>
                    </span>
                    <span className="text-xs text-gray-400 font-medium">
                      รอบที่ {match.round_number}
                    </span>
                  </div>

                  <div className="flex items-center gap-2.5">
                    {isCompleted ? (
                      <span className="inline-flex items-center gap-1 text-[11px] px-2.5 py-0.5 rounded-full bg-emerald-950/60 text-emerald-300 border border-emerald-500/30 font-semibold shadow-sm">
                        ✓ จบการแข่งขัน
                      </span>
                    ) : isDisputed ? (
                      <span className="inline-flex items-center gap-1 text-[11px] px-2.5 py-0.5 rounded-full bg-rose-950/70 text-rose-300 border border-rose-500/40 font-bold animate-pulse">
                        <AlertTriangle className="w-3 h-3" /> ผลขัดแย้ง · รอแอดมิน
                      </span>
                    ) : isPendingConfirmation ? (
                      <span className="inline-flex items-center gap-1 text-[11px] px-2.5 py-0.5 rounded-full bg-cyan-950/70 text-cyan-300 border border-cyan-500/35 font-semibold">
                        <Hourglass className="w-3 h-3" /> รอฝั่งแพ้ยืนยัน
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-[11px] px-2.5 py-0.5 rounded-full bg-amber-950/60 text-amber-300 border border-amber-500/30 font-semibold animate-pulse">
                        <Clock className="w-3 h-3" /> กำลังแข่งขัน
                      </span>
                    )}

                    {canReport && !isBye ? (
                      <span className="inline-flex items-center gap-1 text-xs px-2.5 py-0.5 rounded-lg bg-amber-500/10 hover:bg-amber-500/20 text-amber-300 hover:text-amber-200 border border-amber-500/30 font-semibold transition-all">
                        {isCompleted ? 'แก้ไขผล' : 'ลงผลการแข่ง'}{' '}
                        <ChevronRight className="w-3.5 h-3.5" />
                      </span>
                    ) : null}
                  </div>
                </div>

                <div className="flex flex-col md:flex-row items-stretch md:items-center gap-3">
                  <PlayerMatchSlot
                    player={p1}
                    won={p1Won}
                    lost={p1Lost}
                    isPending={!isCompleted && !isBye}
                  />

                  <div className="w-8 h-8 rounded-full bg-slate-800 border border-slate-700 flex items-center justify-center text-xs font-bold text-slate-400 shrink-0 self-center">
                    VS
                  </div>

                  {isBye ? (
                    <div className="flex-1 min-w-0 p-3.5 rounded-xl bg-gradient-to-r from-amber-500/10 to-transparent border border-amber-500/20 text-center text-amber-200 text-sm font-semibold flex items-center justify-center gap-2">
                      <span>ชนะ BYE</span>
                    </div>
                  ) : (
                    <PlayerMatchSlot
                      player={p2}
                      won={p2Won}
                      lost={p2Lost}
                      isPending={!isCompleted}
                    />
                  )}
                </div>

                {(isPendingConfirmation || isDisputed) && (
                  <div
                    className={`mt-2.5 text-center text-xs py-1.5 px-3 rounded-lg border flex items-center justify-center gap-1.5 font-medium ${
                      isDisputed
                        ? 'text-rose-200 bg-rose-950/40 border-rose-500/30'
                        : 'text-cyan-200 bg-cyan-950/35 border-cyan-500/30'
                    }`}
                  >
                    <span>
                      ผลที่ส่งเข้ามา:{' '}
                      {match.reported_is_double_loss
                        ? 'แพ้คู่ (Double Loss)'
                        : `${reportedWinnerName || 'ผู้ชนะ'} ชนะ`}
                    </span>
                  </div>
                )}

                {isDoubleLoss && (
                  <div className="mt-2.5 text-center text-xs text-rose-300 bg-rose-950/40 border border-rose-500/30 py-1.5 rounded-lg flex items-center justify-center gap-1.5 font-medium">
                    <XCircle className="w-3.5 h-3.5 text-rose-400" />
                    <span>แพ้คู่ (Double Loss)</span>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
