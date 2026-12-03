import React, { useEffect, useState } from 'react';
import { Loader2, Plus, Shield, Sparkles, X } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { Tournament, TournamentFormat } from '../types';
import {
  DEFAULT_BANNER_URL,
  DEFAULT_DESCRIPTIONS,
  DEFAULT_LOCATION,
  DEFAULT_STORE_NAME,
  FORMAT_PRESETS,
  getDefaultEventDateTime,
} from '../utils/tournaments';
import { getErrorMessage } from '../utils/errors';
import { useToast } from '../contexts/ToastContext';
import { useEscapeKey } from '../hooks/useEscapeKey';
import {
  TournamentFormFields,
  TournamentFormValues,
  resolveBannerUpload,
} from './TournamentFormFields';

interface CreateTournamentModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreated: (created: Tournament) => void;
  onRlsError: (msg: string) => void;
}

const createInitialValues = (): TournamentFormValues => ({
  name: FORMAT_PRESETS['Standard TH'].name,
  format: 'Standard TH',
  eventDate: getDefaultEventDateTime(),
  entryFee: 70,
  maxPlayers: 20,
  maxRounds: 4,
  roundDuration: 30,
  storeName: DEFAULT_STORE_NAME,
  location: DEFAULT_LOCATION,
  bannerUrl: DEFAULT_BANNER_URL,
  description: DEFAULT_DESCRIPTIONS.th,
});

export const CreateTournamentModal: React.FC<CreateTournamentModalProps> = ({
  isOpen,
  onClose,
  onCreated,
  onRlsError,
}) => {
  const toast = useToast();

  const [values, setValues] = useState<TournamentFormValues>(createInitialValues);
  const [bannerFile, setBannerFile] = useState<File | null>(null);
  const [bannerPreview, setBannerPreview] = useState<string | null>(null);
  const [compressedBlob, setCompressedBlob] = useState<Blob | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setValues((prev) => ({ ...prev, eventDate: getDefaultEventDateTime() }));
    }
  }, [isOpen]);

  useEscapeKey(isOpen && !submitting, onClose);

  if (!isOpen) return null;

  const updateValues = (patch: Partial<TournamentFormValues>) =>
    setValues((prev) => ({ ...prev, ...patch }));

  const handleFormatChange = (newFormat: TournamentFormat) => {
    const preset = FORMAT_PRESETS[newFormat];
    if (preset) {
      updateValues({
        format: newFormat,
        bannerUrl: preset.bannerUrl,
        name: preset.name,
        description: preset.description,
      });
    } else {
      updateValues({ format: newFormat });
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!values.name.trim() || submitting) return;

    try {
      setSubmitting(true);

      const finalBannerUrl = await resolveBannerUpload(
        compressedBlob,
        values.bannerUrl,
        (msg) => toast.warning(msg)
      );

      const payload = {
        name: values.name.trim(),
        format: values.format,
        max_rounds: Math.max(1, Number(values.maxRounds) || 4),
        round_duration_minutes: Math.max(5, Number(values.roundDuration) || 30),
        status: 'registering' as const,
        current_round: 0,
        event_date: values.eventDate
          ? new Date(values.eventDate).toISOString()
          : new Date().toISOString(),
        entry_fee: Math.max(0, Number(values.entryFee) || 0),
        max_players: Math.max(2, Number(values.maxPlayers) || 20),
        store_name: values.storeName.trim() || DEFAULT_STORE_NAME,
        location: values.location.trim() || DEFAULT_LOCATION,
        banner_url: finalBannerUrl,
        description: values.description.trim() || null,
      };

      const { data, error } = await supabase
        .from('tournaments')
        .insert(payload)
        .select()
        .single();

      if (error) throw error;

      onClose();
      if (data) {
        onCreated(data as Tournament);
      }
    } catch (err: unknown) {
      console.error('Error creating tournament:', err);
      const errObj = err as { code?: string; message?: string };
      const isRls =
        errObj?.code === '42501' ||
        errObj?.message?.includes('row-level security') ||
        errObj?.message?.includes('policy');
      if (isRls) {
        onRlsError(
          'ฐานข้อมูล Supabase ปฏิเสธการบันทึกเนื่องจากติด Row-Level Security (RLS) Policy'
        );
      } else {
        toast.error('ไม่สามารถสร้างทัวร์นาเมนต์ได้: ' + getErrorMessage(err));
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/85 backdrop-blur-md overflow-hidden"
      onClick={(e) => {
        if (e.target === e.currentTarget && !submitting) onClose();
      }}
    >
      <div className="bg-[#0e1422] border border-white/[0.12] w-full max-w-2xl max-h-[92vh] flex flex-col rounded-2xl shadow-2xl tcg-card overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/[0.08] bg-[#0e1422] flex-shrink-0">
          <h2 className="text-xl font-bold text-white flex items-center gap-2">
            <Shield className="w-5 h-5 text-amber-400" />
            <span>สร้างการแข่งขันใหม่</span>
          </h2>
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            className="text-gray-400 hover:text-white p-1 rounded-lg hover:bg-white/10 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="overflow-y-auto px-6 py-5 flex-1">
          <form onSubmit={handleSubmit} className="space-y-5">
            <TournamentFormFields
              values={values}
              onChange={updateValues}
              onFormatChange={handleFormatChange}
              onApplyPresetDescription={() => {
                updateValues({
                  description:
                    FORMAT_PRESETS[values.format]?.description ??
                    DEFAULT_DESCRIPTIONS.th,
                });
              }}
              bannerFile={bannerFile}
              bannerPreview={bannerPreview}
              bannerVariant="card"
              disabled={submitting}
              maxPlayersLimit={128}
              maxRoundsLimit={10}
              minRoundDuration={10}
              onBannerImageReady={(file, blob, objectUrl) => {
                setBannerFile(file);
                setCompressedBlob(blob);
                setBannerPreview(objectUrl);
              }}
              onBannerClear={() => {
                setBannerFile(null);
                setCompressedBlob(null);
                setBannerPreview(null);
                updateValues({ bannerUrl: DEFAULT_BANNER_URL });
              }}
            />

            <div className="flex items-center justify-between pt-4 border-t border-white/[0.08]">
              <div className="text-[11px] text-gray-400 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                <span>ข้อมูลทั้งหมดจะแสดงผลหน้ารายละเอียดการแข่งขัน</span>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 rounded-xl bg-white/[0.05] hover:bg-white/10 text-gray-300 text-sm font-medium transition-colors"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-gray-950 text-sm font-black shadow-md transition-all active:scale-95 flex items-center gap-1.5 disabled:opacity-50 disabled:cursor-not-allowed disabled:pointer-events-none cursor-pointer"
                >
                  {submitting ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Plus className="w-4 h-4 stroke-[3]" />
                  )}
                  <span>
                    {submitting ? 'กำลังสร้าง...' : 'สร้างทัวร์นาเมนต์'}
                  </span>
                </button>
              </div>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};
