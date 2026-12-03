import React, { useState } from "react";
import { X, Plus, Trash2, Shield, Loader2 } from "lucide-react";
import { supabase } from "../lib/supabase";
import { NationRow, BossRow } from "../types";
import { ConfirmModal } from "./ConfirmModal";
import { useToast } from "../contexts/ToastContext";
import { getErrorMessage } from "../utils/errors";
import { useEscapeKey } from "../hooks/useEscapeKey";

interface BossManagerModalProps {
  isOpen: boolean;
  onClose: () => void;
  nations: NationRow[];
  bosses: BossRow[];
  onRefresh: () => void;
}

export const BossManagerModal: React.FC<BossManagerModalProps> = ({
  isOpen,
  onClose,
  nations,
  bosses,
  onRefresh,
}) => {
  const toast = useToast();
  const [selectedNationId, setSelectedNationId] = useState<string>(
    nations[0]?.id || ""
  );
  const [nameEn, setNameEn] = useState("");
  const [nameTh, setNameTh] = useState("");
  const [loading, setLoading] = useState(false);
  const [bossToDelete, setBossToDelete] = useState<BossRow | null>(null);
  const [isDeletingBoss, setIsDeletingBoss] = useState(false);

  useEscapeKey(isOpen && !loading && !bossToDelete, onClose);

  if (!isOpen) return null;

  const currentNationId = selectedNationId || nations[0]?.id || "";
  const filteredBosses = bosses.filter((b) => b.nation_id === currentNationId);

  const handleAddBoss = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentNationId || !nameEn.trim() || loading) return;
    setLoading(true);

    const { error } = await supabase.from("bosses").insert([
      {
        nation_id: currentNationId,
        name_en: nameEn.trim(),
        name_th: nameTh.trim() || null,
      },
    ]);

    setLoading(false);
    if (!error) {
      setNameEn("");
      setNameTh("");
      toast.success("เพิ่มแวนการ์ดหลักเรียบร้อยแล้ว");
      onRefresh();
    } else {
      toast.error("เกิดข้อผิดพลาดในการเพิ่มแวนการ์ดหลัก: " + error.message);
    }
  };

  const handleConfirmDeleteBoss = async () => {
    if (!bossToDelete || isDeletingBoss) return;
    try {
      setIsDeletingBoss(true);
      const { error } = await supabase
        .from("bosses")
        .delete()
        .eq("id", bossToDelete.id);
      if (error) throw error;
      setBossToDelete(null);
      toast.success("ลบแวนการ์ดหลักเรียบร้อยแล้ว");
      onRefresh();
    } catch (err: unknown) {
      toast.error("ไม่สามารถลบแวนการ์ดหลักได้: " + getErrorMessage(err));
    } finally {
      setIsDeletingBoss(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-fade-in"
      onClick={(e) => {
        if (e.target === e.currentTarget && !loading && !bossToDelete) onClose();
      }}
    >
      <div className="bg-gray-900 border border-white/10 rounded-2xl max-w-lg w-full p-6 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-amber-500/10 border border-amber-500/20 rounded-xl text-amber-400">
              <Shield className="w-5 h-5" />
            </div>
            <h3 className="text-base font-bold text-white">
              จัดการฐานข้อมูลแวนการ์ดหลัก
            </h3>
          </div>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-white p-1 rounded-lg"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form เพิ่มแวนการ์ดหลักใหม่ */}
        <form onSubmit={handleAddBoss} className="space-y-3 mb-5">
          <div>
            <label className="block text-xs text-gray-300 mb-1">
              เลือกเนชั่น
            </label>
            <select
              value={currentNationId}
              onChange={(e) => setSelectedNationId(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-[#070a12] border border-white/10 text-white text-xs focus:outline-none focus:border-amber-500"
            >
              {nations.map((n) => (
                <option key={n.id} value={n.id} className="bg-gray-900">
                  {n.name_en} ({n.name_th})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <input
              type="text"
              required
              placeholder="ชื่อแวนการ์ดหลัก (EN) เช่น Nirvana"
              value={nameEn}
              onChange={(e) => setNameEn(e.target.value)}
              className="px-3 py-2 rounded-xl bg-[#070a12] border border-white/10 text-white text-xs focus:outline-none focus:border-amber-500"
            />
            <input
              type="text"
              placeholder="ชื่อเรียกไทย เช่น เนอร์วานา (ไม่บังคับ)"
              value={nameTh}
              onChange={(e) => setNameTh(e.target.value)}
              className="px-3 py-2 rounded-xl bg-[#070a12] border border-white/10 text-white text-xs focus:outline-none focus:border-amber-500"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full flex items-center justify-center gap-1.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-gray-950 font-black text-xs transition-all disabled:opacity-50 disabled:cursor-not-allowed disabled:pointer-events-none cursor-pointer"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>กำลังเพิ่มแวนการ์ดหลัก...</span>
              </>
            ) : (
              <>
                <Plus className="w-4 h-4" />
                <span>เพิ่มแวนการ์ดหลักเข้าเนชั่นนี้</span>
              </>
            )}
          </button>
        </form>

        {/* รายชื่อแวนการ์ดหลักในเนชั่นที่เลือก */}
        <div className="border-t border-white/10 pt-3">
          <p className="text-xs text-gray-400 mb-2">
            รายชื่อแวนการ์ดหลักในเนชั่นนี้ ({filteredBosses.length} เด็ค)
          </p>
          <div className="max-h-48 overflow-y-auto space-y-1.5 pr-1">
            {filteredBosses.length === 0 ? (
              <p className="text-xs text-gray-500 text-center py-4">
                ยังไม่มีข้อมูลแวนการ์ดหลักในเนชั่นนี้ กดเพิ่มด้านบนได้เลย
              </p>
            ) : (
              filteredBosses.map((boss) => (
                <div
                  key={boss.id}
                  className="flex items-center justify-between px-3 py-2 rounded-xl bg-white/[0.03] border border-white/[0.05] text-xs"
                >
                  <div>
                    <span className="font-bold text-white">{boss.name_en}</span>
                    {boss.name_th && (
                      <span className="text-gray-400 ml-1.5">
                        ({boss.name_th})
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => setBossToDelete(boss)}
                    className="p-1.5 rounded-lg text-rose-400 hover:text-rose-300 hover:bg-rose-500/10 transition-colors"
                    title="ลบแวนการ์ดหลัก"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Modal ยืนยันลบแวนการ์ดหลัก */}
      <ConfirmModal
        isOpen={!!bossToDelete}
        onClose={() => !isDeletingBoss && setBossToDelete(null)}
        onConfirm={handleConfirmDeleteBoss}
        isLoading={isDeletingBoss}
        variant="danger"
        title="ยืนยันการลบแวนการ์ดหลัก"
        confirmText="ยืนยันลบ"
        cancelText="ยกเลิก"
        icon={<Trash2 className="w-5 h-5 text-rose-400" />}
        warningText="แวนการ์ดหลักนี้จะถูกนำออกจากรายการตัวเลือกของเนชั่น แต่ผู้เล่นที่เคยบันทึกชื่อนี้ไว้แล้วจะไม่ได้รับผลกระทบ"
        description="คุณแน่ใจหรือไม่ว่าต้องการลบแวนการ์ดหลักนี้ออกจากฐานข้อมูล?"
      >
        {bossToDelete && (
          <div className="p-3.5 rounded-xl bg-black/50 border border-white/[0.08] flex items-center justify-between shadow-inner">
            <span className="font-bold text-sm text-white">
              {bossToDelete.name_en}
            </span>
            {bossToDelete.name_th && (
              <span className="text-xs text-amber-300 font-mono">
                ({bossToDelete.name_th})
              </span>
            )}
          </div>
        )}
      </ConfirmModal>
    </div>
  );
};
