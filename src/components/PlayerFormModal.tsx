import React from 'react';
import { Loader2, Shield } from 'lucide-react';
import { BossRow, NationRow, VanguardNation } from '../types';
import { VANGUARD_NATIONS, getNationConfig } from '../utils/nations';
import { useEscapeKey } from '../hooks/useEscapeKey';
import { DeckBossAutocomplete } from './DeckBossAutocomplete';

interface PlayerFormModalProps {
  mode: 'add' | 'edit' | null;
  onClose: () => void;
  onSubmit: (e: React.FormEvent) => void;
  name: string;
  onNameChange: (val: string) => void;
  nation: VanguardNation | '';
  onNationChange: (val: VanguardNation | '') => void;
  deckBoss: string;
  onDeckBossChange: (val: string) => void;
  nations: NationRow[];
  currentNationBosses: BossRow[];
  submitting: boolean;
}

export const PlayerFormModal: React.FC<PlayerFormModalProps> = ({
  mode,
  onClose,
  onSubmit,
  name,
  onNameChange,
  nation,
  onNationChange,
  deckBoss,
  onDeckBossChange,
  nations,
  currentNationBosses,
  submitting,
}) => {
  useEscapeKey(Boolean(mode) && !submitting, onClose);

  if (!mode) return null;

  const isAdd = mode === 'add';
  const nationOptions =
    nations.length > 0
      ? nations.map((n) => ({
          name: n.name_en as VanguardNation,
          thaiName: n.name_th,
          id: n.id,
        }))
      : VANGUARD_NATIONS.map((n) => ({
          name: n.name,
          thaiName: n.thaiName,
          id: n.name,
        }));

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md"
      onClick={(e) => {
        if (e.target === e.currentTarget && !submitting) onClose();
      }}
    >
      <div className="bg-[#0e1422] border border-white/[0.12] w-full max-w-md rounded-2xl shadow-2xl p-6 tcg-card">
        <h3 className="text-lg font-bold text-white mb-4 flex items-center gap-2">
          {isAdd && <Shield className="w-5 h-5 text-amber-400" />}
          <span>{isAdd ? 'เพิ่มผู้เข้าแข่งขันใหม่' : 'แก้ไขข้อมูลผู้เล่น'}</span>
        </h3>

        <form onSubmit={onSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-gray-300 mb-1">
              ชื่อผู้เล่น
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => onNameChange(e.target.value)}
              placeholder={isAdd ? 'เช่น ไค โทชิกิ' : undefined}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#070a12] border border-white/10 text-white text-sm focus:outline-none focus:border-amber-500 shadow-inner"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-300 mb-1">
              ประเทศ (Nation){' '}
              <span className="text-gray-500 font-normal">(ไม่บังคับ)</span>
            </label>
            <select
              value={nation}
              onChange={(e) => {
                onNationChange(e.target.value as VanguardNation | '');
                onDeckBossChange('');
              }}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#070a12] border border-white/10 text-white text-sm focus:outline-none focus:border-amber-500 shadow-inner"
            >
              <option value="">-- เลือกประเทศ --</option>
              {nationOptions.map((n) => {
                const cfg = getNationConfig(n.name);
                return (
                  <option key={n.id} value={n.name}>
                    {cfg.iconSymbol} {n.name} ({n.thaiName})
                  </option>
                );
              })}
            </select>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="block text-xs font-semibold text-gray-300">
                ชื่อแวนการ์ดหลัก{' '}
                <span className="text-gray-500 font-normal">(ไม่บังคับ)</span>
              </label>
              {nation && currentNationBosses.length > 0 && (
                <span className="text-[11px] text-amber-300/80">
                  พบ {currentNationBosses.length} แวนการ์ดหลัก
                </span>
              )}
            </div>
            <DeckBossAutocomplete
              value={deckBoss}
              onChange={onDeckBossChange}
              bosses={currentNationBosses}
              disabled={!nation}
              disabledPlaceholder={
                !nation
                  ? '-- กรุณาเลือกประเทศก่อน --'
                  : '-- ไม่พบแวนการ์ดหลักในเนชั่นนี้ --'
              }
            />
          </div>

          <div className="flex justify-end gap-2 pt-4 border-t border-white/[0.08]">
            <button
              type="button"
              disabled={submitting}
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-white/[0.05] hover:bg-white/10 text-gray-300 text-sm font-medium disabled:opacity-50"
            >
              ยกเลิก
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-gray-950 text-sm font-black shadow-md flex items-center gap-1.5 transition-all active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed disabled:pointer-events-none cursor-pointer"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>กำลังบันทึก...</span>
                </>
              ) : (
                <span>{isAdd ? 'เพิ่มผู้เล่น' : 'บันทึกการแก้ไข'}</span>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
