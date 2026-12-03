import { describe, expect, it } from 'vitest';
import { escapeHtml } from './pdfExport';
import { extractBannerStoragePath, formatEventDate } from './tournaments';
import { getBossThaiName } from './bosses';

describe('escapeHtml', () => {
  it('escapes special HTML characters to prevent XSS', () => {
    expect(escapeHtml(`<script>alert("xss" & '1')</script>`)).toBe(
      '&lt;script&gt;alert(&quot;xss&quot; &amp; &#39;1&#39;)&lt;/script&gt;'
    );
    expect(escapeHtml(null)).toBe('');
    expect(escapeHtml(undefined)).toBe('');
    expect(escapeHtml(42)).toBe('42');
  });
});

describe('formatEventDate', () => {
  it('returns "-" for missing or invalid dates and formats valid timestamps in Thai', () => {
    expect(formatEventDate(null)).toBe('-');
    expect(formatEventDate(undefined)).toBe('-');
    expect(formatEventDate('not-a-date')).toBe('-');

    const d = new Date(2026, 10, 27, 14, 5);
    expect(formatEventDate(d.toISOString())).toBe('27 พ.ย. 14:05');
  });
});

describe('extractBannerStoragePath', () => {
  it('extracts decoded object key for Supabase banners URLs and ignores local defaults', () => {
    expect(
      extractBannerStoragePath(
        'https://xyz.supabase.co/storage/v1/object/public/banners/banner_123.jpg?t=1'
      )
    ).toBe('banner_123.jpg');
    expect(
      extractBannerStoragePath(
        'https://xyz.supabase.co/storage/v1/object/public/banners/folder%201/poster.jpg'
      )
    ).toBe('folder 1/poster.jpg');
    expect(extractBannerStoragePath('/images/vanguard_banner_1.jpg')).toBeNull();
    expect(extractBannerStoragePath(null)).toBeNull();
  });
});

describe('getBossThaiName spelling fixes', () => {
  it('translates corrected English boss names properly', () => {
    expect(getBossThaiName('Decay Hollow Dragon')).toBe('มังกรกลวงแห่งการเสื่อมสลาย');
    expect(getBossThaiName('Maelstrom')).toBe('เมลสตอร์ม');
    expect(getBossThaiName('Violence Bruce')).toBe('ไวโอเลนซ์ บรูซ');
  });
});
