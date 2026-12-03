import React from 'react';
import {
  AlertTriangle,
  CheckCircle,
  History,
  Loader2,
  Play,
  RotateCcw,
} from 'lucide-react';
import { Match, Player, Tournament } from '../../types';
import { PairingsList } from '../PairingsList';

interface AdminRoundTabProps {
  tournament: Tournament;
  players: Player[];
  displayedMatches: Match[];
  availableRounds: number[];
  selectedRoundFilter: number;
  onSelectRound: (round: number) => void;
  hasBlockingPendingMatchesInCurrentRound: boolean;
  pendingConfirmationCount: number;
  disputedMatches: Match[];
  isGeneratingRound: boolean;
  onGenerateNextRound: () => void;
  onRequestEndTournament: () => void;
  onRequestResetRound1: () => void;
  onSelectMatch: (match: Match) => void;
  onExportPdf: () => void;
}

export const AdminRoundTab: React.FC<AdminRoundTabProps> = ({
  tournament,
  players,
  displayedMatches,
  availableRounds,
  selectedRoundFilter,
  onSelectRound,
  hasBlockingPendingMatchesInCurrentRound,
  pendingConfirmationCount,
  disputedMatches,
  isGeneratingRound,
  onGenerateNextRound,
  onRequestEndTournament,
  onRequestResetRound1,
  onSelectMatch,
  onExportPdf,
}) => {
  const totalRoundsPlayed = tournament.current_round;
  const isCurrentRoundActive =
    tournament.status === 'ongoing' &&
    selectedRoundFilter === tournament.current_round;

  return (
    <div className="space-y-6">
      <div className="p-6 rounded-2xl bg-[#0c121e]/90 border border-white/[0.08] flex flex-col md:flex-row md:items-center justify-between gap-4 tcg-card">
        <div>
          <div className="text-sm font-semibold text-gray-200">
            {tournament.status === 'registering'
              ? 'ขั้นตอนปัจจุบัน: เปิดรับสมัครผู้เข้าแข่งขัน'
              : tournament.status === 'ongoing'
                ? `ขั้นตอนปัจจุบัน: กำลังแข่งขันรอบที่ ${tournament.current_round} จากทั้งหมด ${tournament.max_rounds} รอบ`
                : 'ขั้นตอนปัจจุบัน: จบการแข่งขันแล้ว (Completed)'}
          </div>
          <div className="text-xs text-gray-400 mt-1 font-light">
            ผู้เล่นที่มีสิทธิ์แข่งขัน:{' '}
            <span className="text-amber-300 font-semibold font-mono">
              {players.filter((p) => !p.is_dropped).length}
            </span>{' '}
            คน
          </div>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          {tournament.status !== 'completed' &&
            tournament.current_round !== tournament.max_rounds && (
              <button
                onClick={onGenerateNextRound}
                disabled={
                  isGeneratingRound ||
                  players.filter((p) => !p.is_dropped).length < 2 ||
                  (tournament.status === 'ongoing' &&
                    hasBlockingPendingMatchesInCurrentRound) ||
                  tournament.current_round >= tournament.max_rounds
                }
                className={`px-5 py-2.5 rounded-xl font-black text-xs sm:text-sm flex items-center gap-2 shadow-lg transition-all disabled:opacity-50 disabled:cursor-not-allowed disabled:pointer-events-none cursor-pointer ${
                  hasBlockingPendingMatchesInCurrentRound &&
                  tournament.status === 'ongoing'
                    ? 'bg-white/[0.04] text-gray-500 border border-white/[0.06]'
                    : tournament.current_round >= tournament.max_rounds
                      ? 'bg-white/[0.04] text-gray-500'
                      : 'bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-gray-950 shadow-[0_0_20px_rgba(245,158,11,0.25)] active:scale-95'
                }`}
              >
                {isGeneratingRound ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Play className="w-4 h-4 fill-current" />
                )}
                <span>
                  {isGeneratingRound
                    ? 'กำลังสุ่มประกบคู่...'
                    : tournament.current_round === 0
                      ? 'เริ่มรอบที่ 1 (Start Round 1)'
                      : `รอบที่ ${tournament.current_round + 1}`}
                </span>
              </button>
            )}

          {tournament.status === 'ongoing' && (
            <button
              onClick={onRequestEndTournament}
              className="px-4 py-2.5 rounded-xl bg-white/[0.04] hover:bg-rose-950 text-gray-300 hover:text-rose-300 border border-white/10 hover:border-rose-500/30 text-xs sm:text-sm font-semibold transition-colors"
            >
              จบการแข่งขัน
            </button>
          )}

          {tournament.current_round === 1 &&
            tournament.status === 'ongoing' && (
              <button
                type="button"
                onClick={onRequestResetRound1}
                className="px-4 py-2.5 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 hover:text-rose-200 border border-rose-500/30 text-xs sm:text-sm font-bold flex items-center gap-1.5 transition-all shadow-sm active:scale-95"
                title="ยกเลิกการจับคู่รอบที่ 1 และย้อนกลับไปเปิดรับสมัครผู้เล่นใหม่"
              >
                <RotateCcw className="w-4 h-4 text-rose-400" />
                <span>ย้อนกลับไปรับสมัคร (ยกเลิก Pairing)</span>
              </button>
            )}
        </div>
      </div>

      {disputedMatches.length > 0 && tournament.status === 'ongoing' && (
        <div className="p-3.5 rounded-xl bg-rose-950/50 border border-rose-500/40 text-rose-200 text-xs sm:text-sm flex items-center gap-2 font-medium">
          <AlertTriangle className="w-4 h-4 text-rose-400 flex-shrink-0" />
          <span>
            พบผลการแข่งขันขัดแย้ง (Disputed) {disputedMatches.length} โต๊ะ
            (โต๊ะ {disputedMatches.map((m) => m.table_number).join(', ')}) —
            กรุณาคลิกที่การ์ดโต๊ะเพื่อตรวจสอบและตัดสินผลก่อนเริ่มรอบถัดไป
          </span>
        </div>
      )}

      {hasBlockingPendingMatchesInCurrentRound && tournament.status === 'ongoing' && (
        <div className="p-3.5 rounded-xl bg-amber-950/40 border border-amber-500/30 text-amber-200 text-xs sm:text-sm flex items-center gap-2 font-light">
          <AlertTriangle className="w-4 h-4 text-amber-400 flex-shrink-0" />
          <span>
            ยังมีโต๊ะที่กำลังแข่งขันในรอบที่ {tournament.current_round}{' '}
            (หรือมีผลขัดแย้งรอตรวจสอบ) กรุณาบันทึกผลการแข่งขันให้ครบทุกโต๊ะก่อนจับคู่รอบถัดไป
          </span>
        </div>
      )}

      {!hasBlockingPendingMatchesInCurrentRound &&
        pendingConfirmationCount > 0 &&
        tournament.status === 'ongoing' && (
          <div className="p-3.5 rounded-xl bg-cyan-950/40 border border-cyan-500/30 text-cyan-200 text-xs sm:text-sm flex items-center gap-2 font-light">
            <CheckCircle className="w-4 h-4 text-cyan-400 flex-shrink-0" />
            <span>
              มี {pendingConfirmationCount}{' '}
              โต๊ะที่ผู้ชนะแจ้งผลแล้วแต่ฝั่งแพ้ยังไม่กดยืนยัน — หากกดเริ่มรอบถัดไป
              (หรือจบทัวร์นาเมนต์) ระบบจะยืนยันผลตามที่ผู้ชนะแจ้งให้อัตโนมัติ
            </span>
          </div>
        )}

      {totalRoundsPlayed > 0 && (
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          <span className="text-xs text-gray-400 font-semibold uppercase tracking-wider mr-1">
            เลือกรอบ:
          </span>
          {availableRounds.map((r) => (
            <button
              key={r}
              onClick={() => onSelectRound(r)}
              className={`px-3.5 py-1.5 rounded-xl text-xs transition-all flex items-center gap-1.5 whitespace-nowrap ${
                selectedRoundFilter === r
                  ? 'bg-amber-500 text-slate-950 font-bold shadow-sm'
                  : 'bg-slate-800/80 text-slate-300 hover:bg-slate-700 border border-slate-700 font-semibold'
              }`}
            >
              {r < tournament.current_round && (
                <History className="w-3 h-3 opacity-60" />
              )}
              <span>รอบที่ {r}</span>
              {r === tournament.current_round && ' (รอบปัจจุบัน)'}
            </button>
          ))}
        </div>
      )}

      <div>
        <div className="flex items-center justify-between mb-3 flex-wrap gap-2">
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            {tournament.status === 'registering' ? (
              <span>รายชื่อคู่แข่งขัน (ยังไม่เริ่มการแข่งขัน)</span>
            ) : (
              <span>รายชื่อคู่แข่งขันรอบที่ {selectedRoundFilter}</span>
            )}
            {selectedRoundFilter < tournament.current_round && (
              <span className="inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded-md bg-amber-500/10 border border-amber-500/20 text-amber-300 font-normal">
                <History className="w-3 h-3 text-amber-400" /> รอบที่ผ่านมา
              </span>
            )}
            {tournament.status === 'completed' && (
              <span className="inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded-md bg-emerald-500/10 border border-emerald-500/20 text-emerald-300 font-normal">
                <CheckCircle className="w-3 h-3 text-emerald-400" />{' '}
                จบการแข่งขันแล้ว
              </span>
            )}
          </h3>
          {tournament.status === 'registering' ? (
            <span className="text-[11px] text-gray-400 font-medium">
              *กรุณากดปุ่ม &quot;เริ่มรอบที่ 1&quot; ด้านบนเพื่อทำการจับคู่แข่งขัน
            </span>
          ) : tournament.status === 'completed' ? (
            <span className="text-[11px] text-gray-400 font-medium">
              *จบการแข่งขันแล้ว ไม่สามารถแก้ไขผลการแข่งขันได้
            </span>
          ) : isCurrentRoundActive ? (
            <span className="text-[11px] text-amber-300/80 font-medium">
              *Admin สามารถคลิกโต๊ะใดก็ได้เพื่อแก้ไขผลการแข่งได้ทันที
            </span>
          ) : (
            <span className="text-[11px] text-amber-300/90 font-medium flex items-center gap-1">
              *คลิกปุ่ม &quot;แก้ไขผล&quot; เพื่อเปลี่ยนผลย้อนหลัง
              (เมื่อบันทึกจะย้อนกลับมารอบนี้เพื่อแก้คู่อื่นต่อได้)
            </span>
          )}
        </div>

        <PairingsList
          matches={displayedMatches}
          players={players}
          canReport={tournament.status === 'ongoing'}
          onSelectMatch={onSelectMatch}
          onExportPdf={
            isCurrentRoundActive && displayedMatches.length > 0
              ? onExportPdf
              : undefined
          }
        />
      </div>
    </div>
  );
};
