import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Hourglass,
  ShieldAlert,
  Swords,
  Trophy,
  XCircle,
} from 'lucide-react';
import { Match, Player } from '../types';
import { NationBadge } from './NationBadge';
import { ConfirmModal } from './ConfirmModal';

interface PlayerMatchActionCardProps {
  match: Match;
  myPlayer: Player;
  opponent?: Player;
  currentUserId: string;
  format?: string | null;
  onReport: (matchId: string, isDoubleLoss: boolean) => Promise<void>;
  onConfirm: (matchId: string) => Promise<void>;
  onDispute: (matchId: string) => Promise<void>;
}

export const PlayerMatchActionCard: React.FC<PlayerMatchActionCardProps> = ({
  match,
  myPlayer,
  opponent,
  currentUserId,
  format,
  onReport,
  onConfirm,
  onDispute,
}) => {
  const [confirmAction, setConfirmAction] = useState<
    null | 'win' | 'confirm' | 'dispute'
  >(null);
  const [submitting, setSubmitting] = useState(false);

  const isBye = match.is_bye || !opponent;
  const confStatus = match.confirmation_status ?? 'none';
  const isMyReport = match.reported_by === currentUserId;
  const reportedWinnerIsMe = match.reported_winner_id === myPlayer.id;
  const reportedWinnerName = reportedWinnerIsMe
    ? myPlayer.name
    : opponent?.name || 'ผู้ชนะ';

  const runAction = async (fn: () => Promise<void>) => {
    if (submitting) return;
    try {
      setSubmitting(true);
      await fn();
      setConfirmAction(null);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mb-6 rounded-2xl bg-gradient-to-br from-[#10192b] to-[#0a101d] border border-amber-500/35 p-4 sm:p-5 shadow-[0_12px_30px_rgba(0,0,0,0.6)]">
      <div className="flex items-center justify-between gap-3 flex-wrap pb-3 mb-3 border-b border-white/[0.08]">
        <div className="flex items-center gap-2">
          <span className="px-2.5 py-1 rounded-lg bg-amber-500/20 border border-amber-500/40 text-amber-300 font-mono text-xs font-black">
            โต๊ะ {match.table_number} · รอบที่ {match.round_number}
          </span>
          <span className="text-xs sm:text-sm font-bold text-white flex items-center gap-1.5">
            <Swords className="w-4 h-4 text-amber-400" />
            <span>แมตช์ของคุณในรอบนี้</span>
          </span>
        </div>

        <span className="text-xs text-gray-300 font-mono">
          คุณ: 🍀 #{myPlayer.lucky_draw_number ?? '-'} {myPlayer.name}
        </span>
      </div>

      {isBye ? (
        <div className="p-4 rounded-xl bg-cyan-950/30 border border-cyan-500/30 text-cyan-200 text-sm font-semibold flex items-center justify-center gap-2">
          <Trophy className="w-4 h-4 text-cyan-300" />
          <span>รอบนี้คุณได้รับสิทธิ์ชนะ BYE (+3 คะแนน)</span>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3 rounded-xl bg-black/35 border border-white/[0.06]">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs text-gray-400">คู่แข่งของคุณ:</span>
              <span className="font-mono text-xs px-2 py-0.5 rounded bg-emerald-950/60 text-emerald-300 border border-emerald-500/30 font-bold">
                🍀 #{opponent.lucky_draw_number ?? '-'}
              </span>
              <span className="font-bold text-white text-sm sm:text-base">
                {opponent.name}
              </span>
            </div>
            <NationBadge
              nation={opponent.nation}
              deckBoss={opponent.deck_boss}
              format={format}
              size="sm"
            />
          </div>

          {match.status === 'completed' ? (
            <div
              className={`p-3.5 rounded-xl border text-xs sm:text-sm font-bold flex items-center justify-between flex-wrap gap-2 ${
                match.is_double_loss
                  ? 'bg-rose-950/40 border-rose-500/35 text-rose-200'
                  : match.winner_id === myPlayer.id
                    ? 'bg-emerald-950/40 border-emerald-500/40 text-emerald-200'
                    : 'bg-slate-800/50 border-slate-700 text-gray-200'
              }`}
            >
              <div className="flex items-center gap-2">
                {match.is_double_loss ? (
                  <>
                    <XCircle className="w-4 h-4 text-rose-400" />
                    <span>ผลการแข่งขันรอบนี้: แพ้คู่ (Double Loss)</span>
                  </>
                ) : match.winner_id === myPlayer.id ? (
                  <>
                    <Trophy className="w-4 h-4 text-emerald-400" />
                    <span>ผลการแข่งขันรอบนี้: คุณชนะ (+3 คะแนน)</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-4 h-4 text-gray-400" />
                    <span>ผลการแข่งขันรอบนี้: {opponent.name} ชนะ</span>
                  </>
                )}
              </div>
              {confStatus === 'auto_confirmed' && (
                <span className="text-[11px] font-normal text-cyan-300">
                  ยืนยันผลอัตโนมัติเมื่อเริ่มรอบถัดไป
                </span>
              )}
            </div>
          ) : confStatus === 'disputed' ? (
            <div className="p-3.5 rounded-xl bg-rose-950/45 border border-rose-500/40 text-rose-200 text-xs sm:text-sm flex items-start gap-2.5">
              <ShieldAlert className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
              <div>
                <div className="font-bold text-rose-300">
                  ผลขัดแย้ง · รอแอดมินตรวจสอบและตัดสิน
                </div>
                <p className="text-xs text-gray-300 mt-0.5">
                  มีการโต้แย้งผลที่ส่งเข้ามา กรุณาแจ้งหรือรอแอดมินประจำร้านตรวจสอบโต๊ะที่{' '}
                  {match.table_number}
                </p>
              </div>
            </div>
          ) : confStatus === 'pending_confirmation' ? (
            isMyReport ? (
              <div className="p-3.5 rounded-xl bg-cyan-950/40 border border-cyan-500/35 text-cyan-100 text-xs sm:text-sm flex items-start gap-2.5">
                <Hourglass className="w-5 h-5 text-cyan-300 shrink-0 mt-0.5" />
                <div>
                  <div className="font-bold text-cyan-200">
                    ส่งผลแล้ว:{' '}
                    {match.reported_is_double_loss
                      ? 'แพ้คู่ (Double Loss)'
                      : `${reportedWinnerName} ชนะ`}
                  </div>
                  <p className="text-xs text-gray-300 mt-0.5">
                    กำลังรอคู่แข่งกดยืนยันผล (หากคู่แข่งไม่กด ระบบจะยืนยันตามผลที่ส่งมาให้อัตโนมัติเมื่อแอดมินเริ่มรอบถัดไป)
                  </p>
                </div>
              </div>
            ) : (
              <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/40 space-y-3">
                <div className="flex items-start gap-2.5">
                  <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
                  <div className="text-xs sm:text-sm">
                    <div className="font-bold text-white">
                      คู่แข่ง ({opponent.name}) ส่งผลว่า:{' '}
                      <span className="text-amber-300">
                        {match.reported_is_double_loss
                          ? 'แพ้คู่ (Double Loss)'
                          : `${reportedWinnerName} เป็นผู้ชนะ`}
                      </span>
                    </div>
                    <p className="text-xs text-gray-300 mt-0.5">
                      กรุณาตรวจสอบและกดยืนยันหากถูกต้อง หรือกดโต้แย้งหากผลไม่ตรง
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => setConfirmAction('confirm')}
                    className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-gray-950 font-black text-xs sm:text-sm flex items-center gap-1.5 shadow-md transition-all active:scale-95 cursor-pointer"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>ยืนยันผลถูกต้อง</span>
                  </button>

                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => setConfirmAction('dispute')}
                    className="px-4 py-2 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 border border-rose-500/35 font-bold text-xs sm:text-sm flex items-center gap-1.5 transition-all cursor-pointer"
                  >
                    <ShieldAlert className="w-4 h-4" />
                    <span>โต้แย้งผล (แจ้งแอดมิน)</span>
                  </button>
                </div>
              </div>
            )
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-gray-400">
                ผู้ชนะเป็นผู้ส่งผลการแข่งขัน จากนั้นให้ฝั่งแพ้กดยืนยัน
              </p>
              <button
                type="button"
                disabled={submitting}
                onClick={() => setConfirmAction('win')}
                className="px-4 py-2 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-gray-950 font-black text-xs sm:text-sm flex items-center gap-1.5 shadow-md transition-all active:scale-95 cursor-pointer"
              >
                <Trophy className="w-4 h-4" />
                <span>ฉันชนะ (ส่งผลแข่ง)</span>
              </button>
            </div>
          )}
        </div>
      )}

      {/* Alert Modal ยืนยันก่อนส่งผล / ยืนยันผล / โต้แย้งผล */}
      <ConfirmModal
        isOpen={confirmAction !== null}
        onClose={() => !submitting && setConfirmAction(null)}
        onConfirm={() => {
          if (confirmAction === 'win') {
            return runAction(() => onReport(match.id, false));
          }
          if (confirmAction === 'confirm') {
            return runAction(() => onConfirm(match.id));
          }
          if (confirmAction === 'dispute') {
            return runAction(() => onDispute(match.id));
          }
        }}
        isLoading={submitting}
        variant={confirmAction === 'dispute' ? 'danger' : 'success'}
        title={
          confirmAction === 'win'
            ? 'ยืนยันการส่งผลการแข่งขัน'
            : confirmAction === 'confirm'
              ? 'ยืนยันผลการแข่งขันถูกต้อง'
              : 'ยืนยันการโต้แย้งผลการแข่งขัน'
        }
        confirmText={
          confirmAction === 'win'
            ? 'ยืนยันส่งผลชนะ'
            : confirmAction === 'confirm'
              ? 'ยืนยันผลถูกต้อง'
              : 'ยืนยันแจ้งแอดมิน'
        }
        cancelText="ยกเลิก"
        icon={
          confirmAction === 'dispute' ? (
            <ShieldAlert className="w-5 h-5 text-rose-400" />
          ) : confirmAction === 'confirm' ? (
            <CheckCircle2 className="w-5 h-5 text-emerald-400" />
          ) : (
            <Trophy className="w-5 h-5 text-emerald-400" />
          )
        }
        description={
          confirmAction === 'win' ? (
            <span>
              คุณแน่ใจหรือไม่ว่าต้องการส่งผลว่า{' '}
              <strong className="text-emerald-300">{myPlayer.name}</strong>{' '}
              เป็นผู้ชนะในโต๊ะที่ {match.table_number} (รอบที่{' '}
              {match.round_number})?
            </span>
          ) : confirmAction === 'confirm' ? (
            <span>
              คุณยืนยันว่าผลการแข่งขันโต๊ะที่ {match.table_number} (
              <strong className="text-amber-300">
                {match.reported_is_double_loss
                  ? 'แพ้คู่ (Double Loss)'
                  : `${reportedWinnerName} ชนะ`}
              </strong>
              ) ถูกต้องใช่หรือไม่?
            </span>
          ) : (
            <span>
              ต้องการโต้แย้งผลการแข่งขันโต๊ะที่ {match.table_number} และแจ้งให้แอดมินตรวจสอบใช่หรือไม่?
            </span>
          )
        }
        warningText={
          confirmAction === 'win'
            ? 'หลังส่งผลแล้ว ระบบจะแจ้งให้คู่แข่งกดยืนยันผล (หากส่งผิด กรุณาแจ้งแอดมิน)'
            : confirmAction === 'dispute'
              ? 'แมตช์นี้จะถูกทำเครื่องหมายว่าผลขัดแย้ง และรอแอดมินตัดสินผลให้'
              : undefined
        }
      />
    </div>
  );
};
