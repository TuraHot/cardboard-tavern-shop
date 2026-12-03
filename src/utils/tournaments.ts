import { supabase } from '../lib/supabase';
import { TournamentFormat } from '../types';

export const DEFAULT_STORE_NAME = 'Cardboard Tavern';
export const DEFAULT_LOCATION = 'Lotus หลักสี่ ชั้น 2 (BTS วัดพระศรี)';
export const DEFAULT_BANNER_URL = '/images/vanguard_banner_1.jpg';
export const SHOP_LOGO_URL = '/images/shop_logo.png';

export const TOURNAMENT_FORMATS: { value: TournamentFormat; label: string }[] = [
  { value: 'Standard TH', label: 'Standard (TH) - การ์ดไทย' },
  { value: 'Standard JP', label: 'Standard (JP) - การ์ดญี่ปุ่น' },
  { value: 'Premium TH', label: 'Premium (TH) - การ์ดไทย' },
];

export const TOURNAMENT_FORMAT_VALUES: TournamentFormat[] = TOURNAMENT_FORMATS.map(
  (f) => f.value
);

export const DEFAULT_DESCRIPTIONS = {
  th: 'รางวัลอันดับที่ 1-3 โปรโมเดือนนี้คนละ 4 ใบ\nได้รับ Voucher กรณีมีผู้เข้าแข่งขัน 6 คนขึ้นไป\nอันดับที่ 4 เป็นต้นไปคนละ 2 ใบ\nมี Lucky Draw 🍀 กรณีผู้แข่ง 16 คนขึ้นไป',
  jp: 'รางวัลอันดับที่ 1–3: Cash Voucher\nรางวัลเข้าร่วม: ซอง PR 1ea (1 ซอง)\nหมายเหตุ: รางวัลอาจมีการเปลี่ยนแปลงตามจำนวนผู้เข้าแข่งขัน',
} as const;

export const FORMAT_PRESETS: Record<
  TournamentFormat,
  { name: string; bannerUrl: string; description: string }
> = {
  'Standard TH': {
    name: 'แข่งแวนการ์ด D TH วันเสาร์',
    bannerUrl: '/images/vanguard_banner_1.jpg',
    description: DEFAULT_DESCRIPTIONS.th,
  },
  'Standard JP': {
    name: 'แข่งแวนการ์ด D JP วันพฤหัสบดี',
    bannerUrl: '/images/vanguard_banner_3.jpg',
    description: DEFAULT_DESCRIPTIONS.jp,
  },
  'Premium TH': {
    name: 'แข่งแวนการ์ด Premium วันอาทิตย์',
    bannerUrl: '/images/vanguard_banner_2.jpg',
    description: DEFAULT_DESCRIPTIONS.th,
  },
};

export function getTodayDateString(d: Date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function getDefaultEventDateTime(d: Date = new Date(), time = '14:30'): string {
  return `${getTodayDateString(d)}T${time}`;
}

export function toLocalDatetimeInput(
  dateStr?: string | null,
  fallbackToTodayWithSourceTime = false
): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  const now = new Date();
  const defaultVal = `${getTodayDateString(now)}T14:30`;

  if (!dateStr) return defaultVal;
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return defaultVal;
    const datePart = fallbackToTodayWithSourceTime
      ? getTodayDateString(now)
      : getTodayDateString(d);
    return `${datePart}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  } catch {
    return defaultVal;
  }
}

export async function uploadBannerImage(
  blob: Blob
): Promise<{ publicUrl: string | null; errorMessage?: string }> {
  const fileName = `banner_${Date.now()}_${Math.random().toString(36).substring(2, 8)}.jpg`;

  const { data: uploadData, error: uploadErr } = await supabase.storage
    .from('banners')
    .upload(fileName, blob, {
      contentType: 'image/jpeg',
      upsert: true,
    });

  if (uploadErr) {
    return { publicUrl: null, errorMessage: uploadErr.message };
  }

  if (uploadData) {
    const { data: urlData } = supabase.storage.from('banners').getPublicUrl(fileName);
    if (urlData?.publicUrl) {
      return { publicUrl: urlData.publicUrl };
    }
  }

  return { publicUrl: null };
}

const BANNERS_PUBLIC_MARKER = '/storage/v1/object/public/banners/';

export function extractBannerStoragePath(url?: string | null): string | null {
  if (!url) return null;
  const idx = url.indexOf(BANNERS_PUBLIC_MARKER);
  if (idx === -1) return null;
  const raw = url.slice(idx + BANNERS_PUBLIC_MARKER.length).split(/[?#]/)[0];
  if (!raw) return null;
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
}

export async function deleteBannerImage(url?: string | null): Promise<void> {
  const path = extractBannerStoragePath(url);
  if (!path) return;
  try {
    const { error } = await supabase.storage.from('banners').remove([path]);
    if (error) {
      console.warn('Failed to remove old banner image:', error.message);
    }
  } catch (err) {
    console.warn('Failed to remove old banner image:', err);
  }
}

/**
 * Deletes a tournament by ID and cleans up its uploaded banner (if any).
 * Relies on PostgreSQL ON DELETE CASCADE on players.tournament_id and matches.tournament_id.
 */
export async function deleteTournament(
  tournamentId: string,
  bannerUrl?: string | null
): Promise<void> {
  const { error } = await supabase
    .from('tournaments')
    .delete()
    .eq('id', tournamentId);

  if (error) throw error;
  await deleteBannerImage(bannerUrl);
}

const THAI_MONTHS = [
  'ม.ค.',
  'ก.พ.',
  'มี.ค.',
  'เม.ย.',
  'พ.ค.',
  'มิ.ย.',
  'ก.ค.',
  'ส.ค.',
  'ก.ย.',
  'ต.ค.',
  'พ.ย.',
  'ธ.ค.',
];

export function formatEventDate(dateStr?: string | null): string {
  if (!dateStr) return '-';
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return '-';
    const day = d.getDate();
    const month = THAI_MONTHS[d.getMonth()];
    const hours = String(d.getHours()).padStart(2, '0');
    const mins = String(d.getMinutes()).padStart(2, '0');
    return `${day} ${month} ${hours}:${mins}`;
  } catch {
    return '-';
  }
}
