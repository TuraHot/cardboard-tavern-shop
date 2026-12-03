import React, { useEffect, useRef, useState } from 'react';
import { Calendar, Loader2, Trash2, Upload } from 'lucide-react';
import { compressImage } from '../utils/compressImage';
import { useToast } from '../contexts/ToastContext';
import { getErrorMessage } from '../utils/errors';

interface BannerUploadFieldProps {
  variant?: 'card' | 'wide';
  previewUrl: string | null;
  fallbackUrl?: string;
  selectedFile: File | null;
  disabled?: boolean;
  previewDateText?: string;
  onImageReady: (file: File, blob: Blob, objectUrl: string) => void;
  onClear: () => void;
}

export const BannerUploadField: React.FC<BannerUploadFieldProps> = ({
  variant = 'card',
  previewUrl,
  fallbackUrl,
  selectedFile,
  disabled = false,
  previewDateText,
  onImageReady,
  onClear,
}) => {
  const toast = useToast();
  const [compressing, setCompressing] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Revoke previous object URL on change or unmount to avoid memory leaks
  useEffect(() => {
    return () => {
      if (previewUrl && previewUrl.startsWith('blob:')) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  const handleFileChange = async (file: File) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      toast.warning('กรุณาเลือกไฟล์รูปภาพ (JPG, PNG, WebP) เท่านั้นครับ');
      return;
    }

    setCompressing(true);
    try {
      const { blob } = await compressImage(file, 1200, 1200, 0.82);
      const objectUrl = URL.createObjectURL(blob);
      onImageReady(file, blob, objectUrl);
    } catch (err: unknown) {
      console.error('Compression error:', err);
      toast.error('ไม่สามารถบีบอัดรูปภาพได้: ' + getErrorMessage(err));
    } finally {
      setCompressing(false);
    }
  };

  const handleClear = () => {
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
    onClear();
  };

  const displayUrl = previewUrl || (variant === 'wide' ? fallbackUrl : null);

  return (
    <div>
      <div className="flex items-center justify-between mb-2">
        <label className="text-xs font-semibold text-gray-200 flex items-center gap-1.5">
          {variant === 'card' && <Upload className="w-4 h-4 text-amber-400" />}
          <span>
            {variant === 'wide'
              ? 'รูปภาพโปสเตอร์การแข่งขัน'
              : 'อัปโหลดรูปโปสเตอร์การแข่งขัน'}
          </span>
        </label>
        {variant === 'wide' && (
          <span className="text-[11px] text-gray-400 font-normal">
            (ระบบจะบีบอัดภาพให้อัตโนมัติ)
          </span>
        )}
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) handleFileChange(file);
        }}
      />

      {displayUrl ? (
        <div
          className={`relative rounded-2xl overflow-hidden border ${
            variant === 'wide'
              ? 'border-white/10 bg-black/60 group'
              : 'border-white/15 bg-black/60 shadow-lg'
          }`}
        >
          <div
            className={
              variant === 'wide'
                ? 'relative aspect-[16/7] w-full overflow-hidden'
                : 'relative aspect-[6/5] w-full max-h-60 sm:max-h-72 overflow-hidden flex items-center justify-center'
            }
          >
            <img
              src={displayUrl}
              alt="Banner Preview"
              className="w-full h-full object-cover object-center"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-black/30 pointer-events-none" />

            {variant === 'card' ? (
              <>
                {previewDateText && (
                  <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-black/75 backdrop-blur-md border border-white/20 text-[11px] font-bold text-white shadow-md">
                    <Calendar className="w-3 h-3 text-slate-300" />
                    <span>{previewDateText}</span>
                  </div>
                )}

                <div className="absolute top-2.5 right-2.5">
                  <span className="px-2.5 py-0.5 rounded-md bg-emerald-500/20 border border-emerald-400/60 text-emerald-300 text-[10px] font-black uppercase tracking-wider backdrop-blur-md">
                    RECEPTION
                  </span>
                </div>

                <div className="absolute bottom-3 right-3 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={compressing || disabled}
                    className="px-3 py-1.5 rounded-xl bg-black/80 hover:bg-black/95 text-white text-xs font-semibold backdrop-blur-md border border-white/20 flex items-center gap-1.5 transition-all shadow-lg active:scale-95"
                  >
                    <Upload className="w-3.5 h-3.5 text-amber-400" />
                    <span>{compressing ? 'กำลังบีบอัด...' : 'เปลี่ยนรูปภาพ'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleClear}
                    className="p-1.5 px-2 rounded-xl bg-rose-950/80 hover:bg-rose-900 text-rose-200 border border-rose-500/30 text-xs font-semibold flex items-center gap-1 transition-colors shadow-lg"
                    title="ลบรูปและใช้ค่าเริ่มต้น"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>ลบ</span>
                  </button>
                </div>
              </>
            ) : (
              <div className="absolute inset-0 flex items-center justify-center gap-3 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity backdrop-blur-sm">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={compressing || disabled}
                  className="px-3.5 py-2 rounded-xl bg-black/80 hover:bg-black text-white text-xs font-semibold border border-white/20 flex items-center gap-1.5 shadow-lg active:scale-95 transition-all"
                >
                  <Upload className="w-3.5 h-3.5 text-amber-400" />
                  <span>{compressing ? 'กำลังบีบอัด...' : 'เปลี่ยนรูปภาพ'}</span>
                </button>

                {previewUrl && (
                  <button
                    type="button"
                    onClick={handleClear}
                    className="px-3 py-2 rounded-xl bg-rose-950/80 hover:bg-rose-900 text-rose-200 border border-rose-500/30 text-xs font-semibold flex items-center gap-1 shadow-lg transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>ยกเลิกรูปใหม่</span>
                  </button>
                )}
              </div>
            )}
          </div>

          <div className="p-2.5 bg-[#070a12] border-t border-white/[0.08] flex items-center justify-between text-xs text-gray-400">
            <span className="truncate max-w-[280px] text-gray-300 font-medium">
              📁{' '}
              {selectedFile
                ? selectedFile.name
                : variant === 'wide'
                  ? 'โปสเตอร์ปัจจุบัน'
                  : 'รูปภาพที่เลือก'}
            </span>
            {variant === 'wide' && (
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="text-amber-400 hover:text-amber-300 text-xs font-semibold"
              >
                เลือกรูปภาพใหม่
              </button>
            )}
          </div>
        </div>
      ) : (
        <div
          onClick={() => fileInputRef.current?.click()}
          onDragOver={(e) => {
            e.preventDefault();
            e.stopPropagation();
          }}
          onDrop={(e) => {
            e.preventDefault();
            e.stopPropagation();
            const file = e.dataTransfer.files?.[0];
            if (file) handleFileChange(file);
          }}
          className="cursor-pointer border-2 border-dashed border-white/15 hover:border-amber-400/50 rounded-2xl p-6 sm:p-7 bg-[#070a12]/70 hover:bg-white/[0.02] flex flex-col items-center justify-center text-center transition-all group"
        >
          <div className="w-12 h-12 rounded-2xl bg-amber-500/10 text-amber-400 flex items-center justify-center mb-2.5 group-hover:scale-110 transition-transform border border-amber-500/20">
            {compressing ? (
              <Loader2 className="w-6 h-6 animate-spin text-amber-400" />
            ) : (
              <Upload className="w-6 h-6" />
            )}
          </div>
          <p className="text-sm font-bold text-white mb-1">
            {compressing
              ? 'กำลังบีบอัดรูปภาพ...'
              : 'คลิกหรือลากไฟล์ภาพโปสเตอร์มาวางที่นี่'}
          </p>
          <p className="text-xs text-gray-400 max-w-sm mb-2.5">
            รองรับไฟล์ภาพ JPG, PNG, WebP
          </p>
        </div>
      )}
    </div>
  );
};
