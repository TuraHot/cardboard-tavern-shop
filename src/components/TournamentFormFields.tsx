import React from 'react';
import {
  DEFAULT_BANNER_URL,
  DEFAULT_LOCATION,
  DEFAULT_STORE_NAME,
  TOURNAMENT_FORMATS,
  formatEventDate,
  uploadBannerImage,
} from '../utils/tournaments';
import { TournamentFormat } from '../types';
import { EventDateTimeField } from './EventDateTimeField';
import { BannerUploadField } from './BannerUploadField';

export interface TournamentFormValues {
  name: string;
  format: TournamentFormat;
  eventDate: string;
  entryFee: number;
  maxPlayers: number;
  maxRounds: number;
  roundDuration: number;
  storeName: string;
  location: string;
  description: string;
  bannerUrl: string;
}

export async function resolveBannerUpload(
  compressedBlob: Blob | null,
  fallbackUrl: string,
  onWarning: (message: string) => void
): Promise<string> {
  if (!compressedBlob) return fallbackUrl || DEFAULT_BANNER_URL;
  try {
    const { publicUrl, errorMessage } = await uploadBannerImage(compressedBlob);
    if (errorMessage) {
      console.warn('Storage upload notice:', errorMessage);
      onWarning(`อัปโหลดรูปภาพไม่สำเร็จ: ${errorMessage}`);
    } else if (publicUrl) {
      return publicUrl;
    }
  } catch (storageErr) {
    console.warn('Storage upload error:', storageErr);
    onWarning('อัปโหลดรูปภาพไม่สำเร็จ ระบบจะใช้แบนเนอร์เดิมแทน');
  }
  return fallbackUrl || DEFAULT_BANNER_URL;
}

interface TournamentFormFieldsProps {
  values: TournamentFormValues;
  onChange: (patch: Partial<TournamentFormValues>) => void;
  onFormatChange?: (format: TournamentFormat) => void;
  onApplyPresetDescription?: () => void;
  bannerFile: File | null;
  bannerPreview: string | null;
  onBannerImageReady: (file: File, blob: Blob, objectUrl: string) => void;
  onBannerClear: () => void;
  disabled?: boolean;
  bannerVariant?: 'card' | 'wide';
  eventDateLabel?: string;
  minMaxPlayers?: number;
  maxPlayersLimit?: number;
  currentPlayersCount?: number;
  minMaxRounds?: number;
  maxRoundsLimit?: number;
  currentRound?: number;
  minRoundDuration?: number;
  showFallbackBanner?: boolean;
}

export const TournamentFormFields: React.FC<TournamentFormFieldsProps> = ({
  values,
  onChange,
  onFormatChange,
  onApplyPresetDescription,
  bannerFile,
  bannerPreview,
  onBannerImageReady,
  onBannerClear,
  disabled = false,
  bannerVariant = 'card',
  eventDateLabel,
  minMaxPlayers = 2,
  maxPlayersLimit = 256,
  currentPlayersCount,
  minMaxRounds = 1,
  maxRoundsLimit = 15,
  currentRound,
  minRoundDuration = 5,
  showFallbackBanner = false,
}) => {
  return (
    <>
      <div>
        <label className="block text-xs font-semibold text-gray-200 mb-1.5">
          ชื่อการแข่งขัน<span className="text-amber-400">*</span>
        </label>
        <input
          type="text"
          required
          value={values.name}
          onChange={(e) => onChange({ name: e.target.value })}
          placeholder="เช่น แข่งแวนการ์ด D TH วันเสาร์, Cardfight!! Vanguard Store Championship"
          className="w-full px-3.5 py-2.5 rounded-xl bg-[#070a12] border border-white/10 text-white text-sm focus:outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500/30"
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-semibold text-gray-200 mb-1.5">
            รูปแบบการแข่งขัน<span className="text-amber-400">*</span>
          </label>
          <select
            value={values.format}
            onChange={(e) => {
              const nextFormat = e.target.value as TournamentFormat;
              if (onFormatChange) {
                onFormatChange(nextFormat);
              } else {
                onChange({ format: nextFormat });
              }
            }}
            className="w-full px-3.5 py-2.5 rounded-xl bg-[#070a12] border border-white/10 text-white text-sm focus:outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500/30"
          >
            {TOURNAMENT_FORMATS.map((f) => (
              <option key={f.value} value={f.value}>
                {f.label}
              </option>
            ))}
          </select>
        </div>

        <EventDateTimeField
          value={values.eventDate}
          onChange={(eventDate) => onChange({ eventDate })}
          label={eventDateLabel}
        />
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div>
          <label className="block text-xs font-semibold text-gray-200 mb-1.5">
            ค่าสมัคร (บาท)
          </label>
          <input
            type="number"
            min={0}
            step={5}
            value={values.entryFee}
            onChange={(e) =>
              onChange({ entryFee: Math.max(0, Number(e.target.value) || 0) })
            }
            placeholder="70"
            className="w-full px-3.5 py-2.5 rounded-xl bg-[#070a12] border border-white/10 text-white text-sm font-mono focus:outline-none focus:border-amber-500"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-gray-200 mb-1.5">
            <span>จำกัดผู้สมัคร (คน)</span>
            {currentPlayersCount !== undefined && currentPlayersCount > 0 && (
              <span className="text-[10px] text-amber-400 ml-1">
                (สมัคร {currentPlayersCount})
              </span>
            )}
          </label>
          <input
            type="number"
            min={minMaxPlayers}
            max={maxPlayersLimit}
            value={values.maxPlayers}
            onChange={(e) =>
              onChange({ maxPlayers: parseInt(e.target.value, 10) || minMaxPlayers })
            }
            placeholder="20"
            className="w-full px-3.5 py-2.5 rounded-xl bg-[#070a12] border border-white/10 text-white text-sm font-mono focus:outline-none focus:border-amber-500"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-gray-200 mb-1.5">
            เวลาต่อรอบ (นาที)
          </label>
          <input
            type="number"
            min={minRoundDuration}
            max={120}
            value={values.roundDuration}
            onChange={(e) =>
              onChange({ roundDuration: parseInt(e.target.value, 10) || 30 })
            }
            placeholder="30"
            className="w-full px-3.5 py-2.5 rounded-xl bg-[#070a12] border border-white/10 text-white text-sm font-mono focus:outline-none focus:border-amber-500"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-gray-200 mb-1.5">
            <span>จำนวนรอบสูงสุด</span>
            {currentRound !== undefined && currentRound > 0 && (
              <span className="text-[10px] text-amber-400 ml-1">
                (รอบ {currentRound})
              </span>
            )}
          </label>
          <input
            type="number"
            min={minMaxRounds}
            max={maxRoundsLimit}
            value={values.maxRounds}
            onChange={(e) =>
              onChange({ maxRounds: parseInt(e.target.value, 10) || minMaxRounds })
            }
            placeholder="4"
            className="w-full px-3.5 py-2.5 rounded-xl bg-[#070a12] border border-white/10 text-white text-sm font-mono focus:outline-none focus:border-amber-500"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="block text-xs font-semibold text-gray-200 mb-1.5">
            ชื่อร้านค้า
          </label>
          <input
            type="text"
            value={values.storeName}
            onChange={(e) => onChange({ storeName: e.target.value })}
            placeholder={DEFAULT_STORE_NAME}
            className="w-full px-3.5 py-2.5 rounded-xl bg-[#070a12] border border-white/10 text-white text-sm focus:outline-none focus:border-amber-500"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-gray-200 mb-1.5">
            สถานที่จัดแข่ง
          </label>
          <input
            type="text"
            value={values.location}
            onChange={(e) => onChange({ location: e.target.value })}
            placeholder={DEFAULT_LOCATION}
            className="w-full px-3.5 py-2.5 rounded-xl bg-[#070a12] border border-white/10 text-white text-sm focus:outline-none focus:border-amber-500"
          />
        </div>
      </div>

      <BannerUploadField
        variant={bannerVariant}
        previewUrl={bannerPreview}
        fallbackUrl={showFallbackBanner ? values.bannerUrl : undefined}
        selectedFile={bannerFile}
        disabled={disabled}
        previewDateText={
          bannerVariant === 'card' ? formatEventDate(values.eventDate) : undefined
        }
        onImageReady={onBannerImageReady}
        onClear={onBannerClear}
      />

      <div>
        <label className="text-xs font-semibold text-gray-200 mb-1.5 flex items-center justify-between gap-2">
          <div>
            <span>รายละเอียดการแข่งขัน / ของรางวัล / กำหนดการ</span>
            <span className="text-[11px] text-gray-500 font-light ml-1.5 hidden sm:inline">
              (แสดงในหน้าข้อมูลทัวร์นาเมนต์)
            </span>
          </div>

          {onApplyPresetDescription && (
            <button
              type="button"
              onClick={onApplyPresetDescription}
              className="text-[11px] text-amber-400 hover:text-amber-300 font-medium underline underline-offset-2 transition-colors"
            >
              + ใช้ข้อความตั้งต้นของร้าน
            </button>
          )}
        </label>

        <textarea
          rows={4}
          value={values.description?.replace(/\\n/g, '\n') || ''}
          onChange={(e) => onChange({ description: e.target.value })}
          placeholder={'เช่น:\nรางวัลอันดับที่ 1-3 ได้รับ...'}
          className="w-full px-3.5 py-2.5 rounded-xl bg-[#070a12] border border-white/10 text-white text-xs leading-relaxed focus:outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500/30 resize-y"
        />
      </div>
    </>
  );
};
