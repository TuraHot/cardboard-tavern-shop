import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  Check,
  Clock,
  Edit2,
  Plus,
  RotateCcw,
  Shield,
  Trash2,
  UserCheck,
  UserX,
  X,
} from 'lucide-react';
import { Player, Tournament } from '../../types';
import { NationBadge } from '../NationBadge';
import { useEscapeKey } from '../../hooks/useEscapeKey';

interface AdminPlayersTabProps {
  tournament: Tournament;
  players: Player[];
  pendingPlayers: Player[];
  processingPlayerId: string | null;
  bossesCount: number;
  onOpenBossManager: () => void;
  onOpenAddPlayer: () => void;
  onOpenEditPlayer: (player: Player) => void;
  onApprovePlayer: (player: Player) => void;
  onRejectPlayer: (player: Player) => void;
  onRequestToggleDrop: (player: Player) => void;
  onRequestDeletePlayer: (player: Player) => void;
  onRequestResetRound1: () => void;
}

export const AdminPlayersTab: React.FC<AdminPlayersTabProps> = ({
  tournament,
  players,
  pendingPlayers,
  processingPlayerId,
  bossesCount,
  onOpenBossManager,
  onOpenAddPlayer,
  onOpenEditPlayer,
  onApprovePlayer,
  onRejectPlayer,
  onRequestToggleDrop,
  onRequestDeletePlayer,
  onRequestResetRound1,
}) => {
  const maxPlayers = tournament.max_players || 20;
  const isAtCapacity = players.length >= maxPlayers;
  const [isPendingModalOpen, setIsPendingModalOpen] = useState(false);

  useEscapeKey(isPendingModalOpen && !processingPlayerId, () =>
    setIsPendingModalOpen(false),
  );

  useEffect(() => {
    if (pendingPlayers.length === 0 && isPendingModalOpen) {
      setIsPendingModalOpen(false);
    }
  }, [pendingPlayers.length, isPendingModalOpen]);

  return (
    <div className="space-y-6">
      {tournament.current_round === 1 && tournament.status === 'ongoing' && (
        <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/25 text-amber-200 text-xs sm:text-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-inner">
          <div className="flex items-center gap-2.5">
            <AlertCircle className="w-5 h-5 text-amber-400 shrink-0" />
            <div>
              <div className="font-bold text-white text-xs sm:text-sm">
                การแข่งขันเริ่มรอบที่ 1 แล้ว (สถานะ: กำลังแข่งขัน)
              </div>
              <div className="text-gray-300 text-xs mt-0.5">
                หากต้องการเพิ่ม ลบ หรือแก้ไขข้อมูลผู้เล่น
                สามารถกดยกเลิกการจับคู่เพื่อย้อนกลับไปสถานะรับสมัครได้
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onRequestResetRound1}
            className="px-4 py-2 rounded-xl bg-gradient-to-r from-rose-600 to-rose-700 hover:from-rose-500 hover:to-rose-600 text-white font-bold text-xs shrink-0 transition-all flex items-center gap-1.5 self-start sm:self-auto shadow-[0_0_15px_rgba(225,29,72,0.3)] active:scale-95"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>ย้อนกลับไปรับสมัคร (ยกเลิก Pairing)</span>
          </button>
        </div>
      )}

      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h3 className="text-lg font-bold text-white">
            รายชื่อผู้เข้าแข่งขันทั้งหมด
          </h3>
          <p className="text-xs text-gray-400 font-light">
            สามารถเพิ่ม แก้ไขข้อมูล หรือตั้งค่า Drop
            สำหรับผู้เล่นที่ต้องการออกจากการแข่งขัน
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {pendingPlayers.length > 0 && (
            <button
              type="button"
              onClick={() => setIsPendingModalOpen(true)}
              className="px-3.5 py-2 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 text-amber-200 border border-amber-500/35 font-bold text-xs sm:text-sm flex items-center gap-1.5 transition-all shadow-sm cursor-pointer"
              title={`คำขอสมัครรออนุมัติ (${pendingPlayers.length})`}
            >
              <Clock className="w-4 h-4 text-amber-400" />
              <span>อนุมัติผู้เล่น</span>
              <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-amber-400 text-gray-950 font-black font-mono">
                {pendingPlayers.length}
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={onOpenBossManager}
            className="px-3.5 py-2 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] text-gray-200 border border-white/10 font-bold text-xs sm:text-sm flex items-center gap-1.5 transition-all shadow-sm"
            title="จัดการฐานข้อมูลแวนการ์ดหลัก"
          >
            <Shield className="w-4 h-4 text-amber-400" />
            <span>แวนการ์ดหลัก</span>
            {bossesCount > 0 && (
              <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-amber-500/20 text-amber-300 font-mono">
                {bossesCount}
              </span>
            )}
          </button>

          {tournament.status === 'registering' && (
            <button
              disabled={isAtCapacity}
              onClick={onOpenAddPlayer}
              className={`px-4 py-2 rounded-xl font-black text-xs sm:text-sm flex items-center gap-1.5 transition-all shadow-md ${
                isAtCapacity
                  ? 'bg-white/[0.04] text-gray-500 border border-white/5 cursor-not-allowed'
                  : 'bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-gray-950 shadow-[0_0_15px_rgba(245,158,11,0.2)] active:scale-95'
              }`}
              title={
                isAtCapacity
                  ? `ผู้เล่นเต็มโควตาแล้ว (${players.length}/${maxPlayers} คน)`
                  : 'เพิ่มผู้เล่นใหม่'
              }
            >
              <Plus className="w-4 h-4 stroke-[3]" />
              <span>
                {isAtCapacity
                  ? `ผู้เล่นเต็ม (${players.length}/${maxPlayers})`
                  : `เพิ่มผู้เล่น (${players.length}/${maxPlayers})`}
              </span>
            </button>
          )}
        </div>
      </div>

      <div className="rounded-2xl border border-white/[0.08] bg-[#0c121e]/90 overflow-hidden shadow-xl tcg-card">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-white/[0.08] bg-black/40 text-[11px] font-bold text-gray-400 uppercase tracking-wider">
                <th className="py-3 px-4 text-center w-16">🍀 #</th>
                <th className="py-3 px-4">ชื่อผู้เล่น</th>
                <th className="py-3 px-4">ประเทศ / แวนการ์ดหลัก</th>
                <th className="py-3 px-4 text-center">สถานะ</th>
                <th className="py-3 px-4 text-right">จัดการ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.04] text-sm">
              {players.length === 0 ? (
                <tr>
                  <td
                    colSpan={5}
                    className="py-12 text-center text-gray-500 text-xs"
                  >
                    ยังไม่มีผู้เล่นลงทะเบียน
                  </td>
                </tr>
              ) : (
                players.map((p) => (
                  <tr
                    key={p.id}
                    className={`hover:bg-white/[0.02] transition-colors ${
                      p.is_dropped ? 'opacity-40 line-through' : ''
                    }`}
                  >
                    <td className="py-3 px-4 text-center font-mono font-bold text-emerald-400">
                      #{p.lucky_draw_number ?? '-'}
                    </td>
                    <td className="py-3 px-4 font-bold text-white">
                      <span>{p.name}</span>
                      {p.user_id && (
                        <span className="ml-2 text-[10px] px-1.5 py-0.5 rounded bg-sky-500/15 text-sky-300 border border-sky-500/30 font-semibold align-middle">
                          สมาชิก
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4">
                      <NationBadge
                        nation={p.nation}
                        deckBoss={p.deck_boss}
                        format={tournament.format}
                        size="sm"
                      />
                    </td>
                    <td className="py-3 px-4 text-center">
                      {p.is_dropped ? (
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-rose-950 text-rose-300 border border-rose-500/30">
                          ดรอปแล้ว
                        </span>
                      ) : (
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-950 text-emerald-300 border border-emerald-500/30 font-semibold">
                          แข่งขันอยู่
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          onClick={() => onOpenEditPlayer(p)}
                          className="p-1.5 rounded-lg bg-white/[0.04] hover:bg-white/10 text-gray-300 transition-colors border border-white/[0.06]"
                          title="แก้ไขข้อมูล"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>

                        <button
                          onClick={() => onRequestToggleDrop(p)}
                          className={`p-1.5 rounded-lg transition-colors border ${
                            p.is_dropped
                              ? 'bg-emerald-950/40 hover:bg-emerald-900/60 text-emerald-300 border-emerald-500/30'
                              : 'bg-amber-950/40 hover:bg-amber-900/60 text-amber-300 border-amber-500/30'
                          }`}
                          title={p.is_dropped ? 'กลับเข้าแข่ง' : 'ตั้งค่าดรอป'}
                        >
                          {p.is_dropped ? (
                            <UserCheck className="w-3.5 h-3.5" />
                          ) : (
                            <UserX className="w-3.5 h-3.5" />
                          )}
                        </button>

                        {tournament.status === 'registering' && (
                          <button
                            onClick={() => onRequestDeletePlayer(p)}
                            className="p-1.5 rounded-lg bg-rose-950/40 hover:bg-rose-900/60 text-rose-300 border border-rose-500/30 transition-colors"
                            title="ลบผู้เล่น"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal: คำขอสมัครรออนุมัติ */}
      {isPendingModalOpen && pendingPlayers.length > 0 && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
          onClick={() => !processingPlayerId && setIsPendingModalOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="คำขอสมัครรออนุมัติ"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl rounded-3xl bg-[#0e1422] border border-amber-500/30 shadow-[0_25px_60px_-15px_rgba(0,0,0,0.95)] overflow-hidden flex flex-col max-h-[85vh]"
          >
            {/* Modal Header */}
            <div className="px-5 py-4 border-b border-white/[0.08] bg-[#0a0f1a] flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-300 shrink-0">
                  <Clock className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="text-sm sm:text-base font-bold text-white">
                    คำขอสมัครรออนุมัติ ({pendingPlayers.length})
                  </h4>
                  <p className="text-[11px] text-gray-400">
                    อนุมัติแล้ว {players.length}/{maxPlayers} คน
                    {isAtCapacity && (
                      <span className="ml-2 text-rose-300 font-semibold">
                        · โควต้าเต็มแล้ว
                      </span>
                    )}
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={Boolean(processingPlayerId)}
                onClick={() => setIsPendingModalOpen(false)}
                aria-label="ปิดหน้าต่าง"
                className="p-1.5 rounded-lg text-gray-400 hover:text-white hover:bg-white/10 transition-colors disabled:opacity-50 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-4 sm:p-5 overflow-y-auto">
              <div className="divide-y divide-white/[0.06] rounded-2xl bg-black/35 border border-white/[0.06] overflow-hidden">
                {pendingPlayers.map((p) => {
                  const isProcessing = processingPlayerId === p.id;
                  return (
                    <div
                      key={p.id}
                      className="p-3.5 sm:px-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 flex-wrap">
                        <span className="font-bold text-white text-sm">
                          {p.name}
                        </span>
                        <NationBadge
                          nation={p.nation}
                          deckBoss={p.deck_boss}
                          format={tournament.format}
                          size="sm"
                        />
                      </div>
                      <div className="flex items-center gap-2 self-end sm:self-auto">
                        <button
                          type="button"
                          disabled={isProcessing || isAtCapacity}
                          onClick={() => onApprovePlayer(p)}
                          className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs font-bold flex items-center gap-1 transition-all cursor-pointer"
                        >
                          <Check className="w-3.5 h-3.5" />
                          <span>อนุมัติ</span>
                        </button>
                        <button
                          type="button"
                          disabled={isProcessing}
                          onClick={() => onRejectPlayer(p)}
                          className="px-3 py-1.5 rounded-lg bg-rose-950/70 hover:bg-rose-900/80 disabled:opacity-50 disabled:cursor-not-allowed text-rose-200 border border-rose-500/30 text-xs font-bold flex items-center gap-1 transition-all cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                          <span>ปฏิเสธ</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
