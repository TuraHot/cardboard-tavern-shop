import React, { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { Tournament } from '../types';
import {
  DEFAULT_BANNER_URL,
  DEFAULT_LOCATION,
  DEFAULT_STORE_NAME,
  toLocalDatetimeInput,
  deleteBannerImage,
} from '../utils/tournaments';
import { getErrorMessage } from '../utils/errors';
import { useToast } from '../contexts/ToastContext';
import { useEscapeKey } from '../hooks/useEscapeKey';
import {
  TournamentFormFields,
  TournamentFormValues,
  resolveBannerUpload,
} from './TournamentFormFields';
import { Shield, Loader2, X, Save } from 'lucide-react';

interface EditTournamentModalProps {
  isOpen: boolean;
  onClose: () => void;
  tournament: Tournament | null;
  onSaved: (updated: Tournament) => void;
  currentPlayersCount?: number;
}

export const EditTournamentModal: React.FC<EditTournamentModalProps> = ({
  isOpen,
  onClose,
  tournament,
  onSaved,
  currentPlayersCount,
}) => {
  const toast = useToast();
  const [values, setValues] = useState<TournamentFormValues>({
    name: '',
    format: 'Standard TH',
    eventDate: '',
    entryFee: 70,
    maxPlayers: 20,
    maxRounds: 4,
    roundDuration: 30,
    storeName: DEFAULT_STORE_NAME,
    location: DEFAULT_LOCATION,
    description: '',
    bannerUrl: DEFAULT_BANNER_URL,
  });

  const [bannerFile, setBannerFile] = useState<File | null>(null);
  const [bannerPreview, setBannerPreview] = useState<string | null>(null);
  const [compressedBlob, setCompressedBlob] = useState<Blob | null>(null);
  const [submitting, setSubmitting] = useState<boolean>(false);

  useEffect(() => {
    if (tournament && isOpen) {
      setValues({
        name: tournament.name || '',
        format: tournament.format || 'Standard TH',
        eventDate: toLocalDatetimeInput(tournament.event_date),
        entryFee: tournament.entry_fee ?? 70,
        maxPlayers: tournament.max_players ?? 20,
        maxRounds: tournament.max_rounds ?? 4,
        roundDuration: tournament.round_duration_minutes ?? 30,
        storeName: tournament.store_name || DEFAULT_STORE_NAME,
        location: tournament.location || DEFAULT_LOCATION,
        description: tournament.description || '',
        bannerUrl: tournament.banner_url || DEFAULT_BANNER_URL,
      });
      setBannerFile(null);
      setBannerPreview(null);
      setCompressedBlob(null);
    }
  }, [tournament, isOpen]);

  useEscapeKey(isOpen && !submitting, onClose);

  if (!isOpen || !tournament) return null;

  const updateValues = (patch: Partial<TournamentFormValues>) =>
    setValues((prev) => ({ ...prev, ...patch }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tournament || submitting) return;

    try {
      setSubmitting(true);

      const finalBannerUrl = await resolveBannerUpload(
        compressedBlob,
        values.bannerUrl,
        (msg) => toast.warning(msg)
      );

      const numMaxPlayers = Math.floor(Number(values.maxPlayers));
      const minAllowedPlayers = currentPlayersCount
        ? Math.max(2, currentPlayersCount)
        : 2;
      if (numMaxPlayers < minAllowedPlayers) {
        toast.warning(
          currentPlayersCount
            ? `ไม่สามารถตั้งค่าผู้เล่นสูงสุดน้อยกว่า ${currentPlayersCount} คนได้ เนื่องจากมีผู้เล่นลงทะเบียนแล้ว ${currentPlayersCount} คน`
            : 'จำนวนผู้เล่นสูงสุดต้องมีอย่างน้อย 2 คน'
        );
        return;
      }

      const numMaxRounds = Math.floor(Number(values.maxRounds));
      const minAllowedRounds = tournament.current_round
        ? Math.max(1, tournament.current_round)
        : 1;
      if (numMaxRounds < minAllowedRounds) {
        toast.warning(
          tournament.current_round
            ? `ไม่สามารถตั้งค่ารอบสูงสุดน้อยกว่า ${tournament.current_round} รอบได้ เนื่องจากปัจจุบันกำลังแข่งขัน/แข่งขันไปถึงรอบที่ ${tournament.current_round} แล้ว`
            : 'จำนวนรอบแข่งขันสูงสุดต้องมีอย่างน้อย 1 รอบ'
        );
        return;
      }

      const numRoundDuration = Math.floor(Number(values.roundDuration));
      if (numRoundDuration < 5) {
        toast.warning('เวลาการแข่งขันต่อรอบต้องไม่น้อยกว่า 5 นาที');
        return;
      }

      const numEntryFee = Math.max(0, Number(values.entryFee) || 0);

      const updatePayload = {
        name: values.name.trim(),
        format: values.format,
        event_date: values.eventDate
          ? new Date(values.eventDate).toISOString()
          : tournament.event_date,
        entry_fee: numEntryFee,
        max_players: numMaxPlayers,
        max_rounds: numMaxRounds,
        round_duration_minutes: numRoundDuration,
        store_name: values.storeName.trim(),
        location: values.location.trim(),
        description: values.description.trim(),
        banner_url: finalBannerUrl,
      };

      const { data, error } = await supabase
        .from('tournaments')
        .update(updatePayload)
        .eq('id', tournament.id)
        .select()
        .single();

      if (error) throw error;

      if (finalBannerUrl !== tournament.banner_url) {
        void deleteBannerImage(tournament.banner_url);
      }

      toast.success('บันทึกการแก้ไขข้อมูลการแข่งขันแล้ว');
      onSaved(data as Tournament);
      onClose();
    } catch (err: unknown) {
      console.error('Error updating tournament:', err);
      toast.error('เกิดข้อผิดพลาดในการบันทึกข้อมูล: ' + getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/85 backdrop-blur-md overflow-hidden animate-fade-in"
      onClick={(e) => {
        if (e.target === e.currentTarget && !submitting) onClose();
      }}
    >
      <div className="bg-[#0e1422] border border-white/[0.12] w-full max-w-2xl max-h-[92vh] flex flex-col rounded-2xl shadow-2xl tcg-card overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/[0.08] bg-[#0e1422] flex-shrink-0">
          <h2 className="text-xl font-bold text-white flex items-center gap-2">
            <Shield className="w-5 h-5 text-amber-400" />
            <span>แก้ไขข้อมูลการแข่งขัน</span>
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
              bannerFile={bannerFile}
              bannerPreview={bannerPreview}
              bannerVariant="wide"
              eventDateLabel="วันและเวลาเริ่มแข่งขัน"
              showFallbackBanner
              disabled={submitting}
              minMaxPlayers={currentPlayersCount ? Math.max(2, currentPlayersCount) : 2}
              currentPlayersCount={currentPlayersCount}
              minMaxRounds={tournament.current_round ? Math.max(1, tournament.current_round) : 1}
              currentRound={tournament.current_round}
              onBannerImageReady={(file, blob, objectUrl) => {
                setBannerFile(file);
                setCompressedBlob(blob);
                setBannerPreview(objectUrl);
              }}
              onBannerClear={() => {
                setBannerFile(null);
                setCompressedBlob(null);
                setBannerPreview(null);
              }}
            />

            <div className="flex items-center justify-end gap-3 pt-4 border-t border-white/[0.08]">
              <button
                type="button"
                disabled={submitting}
                onClick={onClose}
                className="px-4 py-2.5 rounded-xl bg-white/[0.05] hover:bg-white/10 text-gray-300 text-sm font-medium transition-colors"
              >
                ยกเลิก
              </button>

              <button
                type="submit"
                disabled={submitting}
                className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-gray-950 text-sm font-black shadow-md transition-all active:scale-95 flex items-center gap-1.5 disabled:opacity-50 disabled:cursor-not-allowed disabled:pointer-events-none cursor-pointer"
              >
                {submitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>กำลังบันทึก...</span>
                  </>
                ) : (
                  <>
                    <Save className="w-4 h-4" />
                    <span>บันทึกการแก้ไข</span>
                  </>
                )}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};
