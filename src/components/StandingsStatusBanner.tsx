import React from 'react';
import { AlertCircle, CheckCircle } from 'lucide-react';
import { TournamentStatus } from '../types';

interface StandingsStatusBannerProps {
  status: TournamentStatus;
  currentRound: number;
  isCurrentRoundFullyCompleted: boolean;
  detailed?: boolean;
  className?: string;
}

export const StandingsStatusBanner: React.FC<StandingsStatusBannerProps> = ({
  status,
  currentRound,
  isCurrentRoundFullyCompleted,
  detailed = false,
  className = '',
}) => {
  if (status !== 'ongoing') return null;

  if (!isCurrentRoundFullyCompleted) {
    return (
      <div
        className={`px-4 py-2.5 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-300 text-xs flex items-center gap-2 ${className}`}
      >
        <AlertCircle className="w-4 h-4 shrink-0" />
        <span>
          {detailed
            ? `ตารางคะแนนทางการอิงตามรอบที่ ${Math.max(0, currentRound - 1)} ที่เสร็จสิ้นแล้ว (คะแนนรอบที่ ${currentRound} กำลังแข่งขัน และจะอัปเดตอย่างเป็นทางการพร้อมกันทุกจอเมื่อแข่งครบทุกโต๊ะ)`
            : `ตารางคะแนนทางการอิงตามรอบที่ ${Math.max(0, currentRound - 1)} (คะแนนรอบที่ ${currentRound} จะอัปเดตอัตโนมัติเมื่อแข่งขันเสร็จครบทุกโต๊ะ)`}
        </span>
      </div>
    );
  }

  return (
    <div
      className={`px-4 py-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-300 text-xs flex items-center gap-2 ${className}`}
    >
      <CheckCircle className="w-4 h-4 shrink-0" />
      <span>
        {detailed
          ? `ตารางคะแนนล่าสุดรวมผลการแข่งรอบที่ ${currentRound} ครบถ้วนแล้ว (บันทึกผลครบทุกโต๊ะแล้ว)`
          : `ตารางคะแนนล่าสุดรวมผลการแข่งรอบที่ ${currentRound} เรียบร้อยแล้ว`}
      </span>
    </div>
  );
};
