import React, { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "../lib/supabase";
import { Tournament } from "../types";
import { Navbar } from "../components/Navbar";
import { Footer } from "../components/Footer";
import { DuplicateTournamentModal } from "../components/DuplicateTournamentModal";
import { TournamentCard } from "../components/TournamentCard";
import { CreateTournamentModal } from "../components/CreateTournamentModal";
import { ConfirmModal } from "../components/ConfirmModal";
import {
  Plus,
  Swords,
  Trash2,
  X,
  Search,
} from "lucide-react";
import { useAuth } from "../contexts/AuthContext";
import { useToast } from "../contexts/ToastContext";
import { getErrorMessage } from "../utils/errors";
import {
  TOURNAMENT_FORMAT_VALUES,
  deleteTournament,
  formatEventDate,
} from "../utils/tournaments";

export const HomePage: React.FC = () => {
  const navigate = useNavigate();
  const { isAdmin } = useAuth();
  const toast = useToast();
  const [tournaments, setTournaments] = useState<Tournament[]>([]);
  const [playerCounts, setPlayerCounts] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [tournamentToDelete, setTournamentToDelete] =
    useState<Tournament | null>(null);
  const [isDeletingTournament, setIsDeletingTournament] = useState(false);
  const [tournamentToDuplicate, setTournamentToDuplicate] =
    useState<Tournament | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<
    "all" | "active" | "completed"
  >("all");
  const [formatFilter, setFormatFilter] = useState<string>("all");
  const [rlsError, setRlsError] = useState<string | null>(null);

  type TournamentWithCount = Tournament & {
    players?: Array<{ count: number }>;
  };

  // Fetch tournaments & aggregated approved player counts
  const fetchTournaments = useCallback(async () => {
    try {
      const { data, error } = await supabase
        .from("tournaments")
        .select("*, players(count)")
        .eq("players.registration_status", "approved")
        .order("created_at", { ascending: false });

      if (error) throw error;

      const rows = (data || []) as TournamentWithCount[];
      const counts: Record<string, number> = {};
      const cleanedTournaments: Tournament[] = rows.map(
        ({ players: playerCountRows, ...rest }) => {
          counts[rest.id] = playerCountRows?.[0]?.count ?? 0;
          return rest;
        },
      );

      setTournaments(cleanedTournaments);
      setPlayerCounts(counts);
    } catch (err) {
      console.error("Failed to fetch tournaments:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  const handleDeleteTournament = async () => {
    if (!tournamentToDelete || isDeletingTournament) return;
    try {
      setIsDeletingTournament(true);
      await deleteTournament(
        tournamentToDelete.id,
        tournamentToDelete.banner_url,
      );

      setTournaments((prev) =>
        prev.filter((t) => t.id !== tournamentToDelete.id),
      );
      setTournamentToDelete(null);
    } catch (err: unknown) {
      console.error("Error deleting tournament:", err);
      toast.error("เกิดข้อผิดพลาดในการลบการแข่งขัน: " + getErrorMessage(err));
    } finally {
      setIsDeletingTournament(false);
    }
  };

  useEffect(() => {
    fetchTournaments();

    // Debounce realtime bursts (e.g. many players inserted at once)
    let timer: ReturnType<typeof setTimeout> | undefined;
    const refresh = () => {
      clearTimeout(timer);
      timer = setTimeout(fetchTournaments, 300);
    };

    const channel = supabase
      .channel("public:tournaments")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "tournaments" },
        refresh,
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "players" },
        refresh,
      )
      .subscribe();

    return () => {
      clearTimeout(timer);
      supabase.removeChannel(channel);
    };
  }, [fetchTournaments]);

  const filteredTournaments = tournaments.filter((t) => {
    if (statusFilter === "active" && t.status === "completed") return false;
    if (statusFilter === "completed" && t.status !== "completed") return false;
    if (formatFilter !== "all" && t.format !== formatFilter) return false;

    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase().trim();
    return (
      t.name.toLowerCase().includes(q) ||
      t.format.toLowerCase().includes(q) ||
      (t.location && t.location.toLowerCase().includes(q)) ||
      (t.store_name && t.store_name.toLowerCase().includes(q))
    );
  });

  return (
    <div className="min-h-screen bg-[#07090e] text-gray-100 flex flex-col">
      <Navbar />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 flex-1 w-full">
        {/* RLS Warning Banner */}
        {rlsError && (
          <div className="mb-8 p-6 rounded-2xl bg-amber-950/40 border border-amber-500/40 shadow-xl text-amber-200">
            <h3 className="text-base font-bold text-white mb-1">
              ⚠️ ต้องเปิดสิทธิ์ (RLS Policy) ใน Supabase ก่อนเริ่มใช้งาน
            </h3>
            <p className="text-xs text-amber-200/90 mb-1">
              กรุณาตรวจสอบว่าบัญชี Admin มี{" "}
              <code>app_metadata.role = &apos;admin&apos;</code> และรันสคริปต์{" "}
              <code>supabase/002_rls_and_storage.sql</code> ใน Supabase SQL Editor แล้ว
            </p>
          </div>
        )}

        {/* Top Header / Actions Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
          <div>
            <div className="flex items-center gap-2 mb-1.5">
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-300 border border-amber-500/20 font-bold uppercase tracking-widest">
                Cardboard Tavern Tournament
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight flex items-center gap-2">
              <Swords className="w-6 h-6 text-amber-400" />
              <span>รายการการแข่งขันการ์ดเกม</span>
            </h1>
          </div>

          {isAdmin && (
            <div className="flex items-center gap-3">
              <button
                id="create-tournament-btn"
                onClick={() => setIsModalOpen(true)}
                className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-gray-950 font-black text-xs sm:text-sm shadow-[0_0_20px_rgba(245,158,11,0.25)] flex items-center gap-2 transition-all active:scale-95"
              >
                <Plus className="w-4 h-4 stroke-[3]" />
                <span>สร้างการแข่งขันใหม่</span>
              </button>
            </div>
          )}
        </div>

        {/* Search & Filter Toolbar */}
        {!loading && tournaments.length > 0 && (
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 mb-8 bg-[#0c121e]/80 border border-white/[0.08] p-3 rounded-2xl shadow-lg backdrop-blur-md">
            {/* Filter Dropdowns */}
            <div>การแข่งขันทั้งหมด {tournaments.length} รายการ</div>
            <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 flex-1">
              <select
                aria-label="กรองตามสถานะการแข่งขัน"
                value={statusFilter}
                onChange={(e) =>
                  setStatusFilter(
                    e.target.value as "all" | "active" | "completed",
                  )
                }
                className="w-full sm:w-auto px-3.5 py-2 rounded-xl bg-[#070a12] border border-white/10 text-white text-xs font-semibold focus:outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500/30 cursor-pointer"
              >
                <option value="all" className="bg-[#0e1422] text-white">
                  การแข่งขันทั้งหมด
                </option>
                <option value="active" className="bg-[#0e1422] text-white">
                  เปิดรับสมัคร & กำลังแข่งขัน
                </option>
                <option value="completed" className="bg-[#0e1422] text-white">
                  จบการแข่งขันแล้ว
                </option>
              </select>

              <select
                aria-label="กรองตาม Format การแข่งขัน"
                value={formatFilter}
                onChange={(e) => setFormatFilter(e.target.value)}
                className="w-full sm:w-auto px-3.5 py-2 rounded-xl bg-[#070a12] border border-white/10 text-white text-xs font-semibold focus:outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500/30 cursor-pointer"
              >
                <option value="all" className="bg-[#0e1422] text-white">
                  Format
                </option>
                {TOURNAMENT_FORMAT_VALUES.map((fmt) => {
                  return (
                    <option
                      key={fmt}
                      value={fmt}
                      className="bg-[#0e1422] text-white"
                    >
                      {fmt}
                    </option>
                  );
                })}
              </select>
            </div>

            {/* Search Input */}
            <div className="relative w-full md:w-72 shrink-0">
              <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="ค้นหาชื่อการแข่งขัน, สถานที่..."
                className="w-full pl-9 pr-8 py-2 rounded-xl bg-[#070a12] border border-white/10 text-white text-xs placeholder:text-gray-500 focus:outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500/30"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-white"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
        )}

        {/* Tournament Cards Grid (Faithful Bushiroad / TCG Event Card Layout) */}
        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="h-[460px] rounded-2xl bg-white/[0.02] border border-white/[0.06] animate-pulse"
              />
            ))}
          </div>
        ) : tournaments.length === 0 ? (
          <div className="p-16 text-center rounded-3xl bg-[#0c111c]/60 border border-white/[0.06] max-w-lg mx-auto">
            <Swords className="w-12 h-12 text-gray-600 mx-auto mb-3 opacity-50" />
            <h3 className="text-base font-bold text-gray-300">
              ยังไม่มีการแข่งขันในขณะนี้
            </h3>
            {isAdmin && (
              <>
                <p className="text-gray-500 text-xs mt-1 mb-6 font-light">
                  คลิกปุ่ม "สร้างการแข่งขันใหม่" เพื่อเปิดทัวร์นาเมนต์แรกของร้าน
                </p>
                <button
                  onClick={() => setIsModalOpen(true)}
                  className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 text-gray-950 font-black text-xs"
                >
                  สร้างการแข่งขัน
                </button>
              </>
            )}
          </div>
        ) : filteredTournaments.length === 0 ? (
          <div className="p-16 text-center rounded-3xl bg-[#0c111c]/60 border border-white/[0.06] max-w-lg mx-auto">
            <Search className="w-12 h-12 text-gray-500 mx-auto mb-3 opacity-40" />
            <h3 className="text-base font-bold text-gray-300 mb-1">
              ไม่พบการแข่งขันที่ตรงกับเงื่อนไข
            </h3>
            <p className="text-gray-400 text-xs mb-5">
              ลองปรับเปลี่ยนคำค้นหา หรือเลือกตัวกรองสถานะ / Format อื่น
            </p>
            <button
              type="button"
              onClick={() => {
                setSearchQuery("");
                setStatusFilter("all");
                setFormatFilter("all");
              }}
              className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-semibold transition-colors"
            >
              ล้างตัวกรองทั้งหมด
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-5 justify-items-center sm:justify-items-stretch">
            {filteredTournaments.map((tourney, index) => (
              <TournamentCard
                key={tourney.id}
                tournament={tourney}
                index={index}
                currentPlayers={playerCounts[tourney.id] || 0}
                isAdmin={isAdmin}
                formattedDate={formatEventDate(
                  tourney.event_date || tourney.created_at,
                )}
                onSelect={() =>
                  navigate(
                    isAdmin
                      ? `/admin/tournament/${tourney.id}`
                      : `/tournament/${tourney.id}`,
                  )
                }
                onDuplicate={() => setTournamentToDuplicate(tourney)}
                onDelete={() => setTournamentToDelete(tourney)}
              />
            ))}
          </div>
        )}
      </main>

      {isAdmin && (
        <CreateTournamentModal
          isOpen={isModalOpen}
          onClose={() => setIsModalOpen(false)}
          onCreated={(created) => navigate(`/admin/tournament/${created.id}`)}
          onRlsError={(msg) => setRlsError(msg)}
        />
      )}

      {/* Modal ยืนยันลบการแข่งขัน (สำหรับ Admin) */}
      <ConfirmModal
        isOpen={isAdmin && Boolean(tournamentToDelete)}
        onClose={() => !isDeletingTournament && setTournamentToDelete(null)}
        onConfirm={handleDeleteTournament}
        isLoading={isDeletingTournament}
        variant="danger"
        title="ยืนยันการลบการแข่งขัน?"
        confirmText="ยืนยันลบการแข่งขัน"
        cancelText="ยกเลิก"
        icon={<Trash2 className="w-6 h-6 text-rose-400" />}
        warningText="⚠️ ข้อมูลผู้เข้าแข่งขัน รอบการแข่ง และผลการแข่งขันทั้งหมดจะถูกลบถาวรและไม่สามารถกู้คืนได้"
        description={
          tournamentToDelete ? (
            <>
              คุณแน่ใจหรือไม่ว่าต้องการลบการแข่งขัน{" "}
              <span className="font-bold text-rose-300">
                "{tournamentToDelete.name}"
              </span>
              ?
            </>
          ) : undefined
        }
      />
      {/* Modal คัดลอกการแข่งขัน (สำหรับ Admin) */}
      {isAdmin && (
        <DuplicateTournamentModal
          isOpen={Boolean(tournamentToDuplicate)}
          onClose={() => setTournamentToDuplicate(null)}
          tournament={tournamentToDuplicate}
          onSuccess={(newTournament) => {
            fetchTournaments();
            navigate(`/admin/tournament/${newTournament.id}`);
          }}
        />
      )}

      <Footer />
    </div>
  );
};
