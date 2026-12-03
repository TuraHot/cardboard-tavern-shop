import React, { useState, useEffect } from "react";
import { useParams, Link } from "react-router-dom";
import { supabase } from "../lib/supabase";
import { VanguardNation, NationRow, BossRow } from "../types";
import { useAuth } from "../contexts/AuthContext";
import { useToast } from "../contexts/ToastContext";
import { getErrorMessage } from "../utils/errors";
import { ensureNationsLoaded } from "../utils/nations";
import { ensureBossesLoaded } from "../utils/bosses";
import { useTournamentLive } from "../hooks/useTournamentLive";
import { useRoundFilter } from "../hooks/useRoundFilter";
import { Navbar } from "../components/Navbar";
import { CountdownTimer } from "../components/CountdownTimer";
import { PairingsList } from "../components/PairingsList";
import { StandingsTable } from "../components/StandingsTable";
import { MetaAnalytics } from "../components/MetaAnalytics";
import { Footer } from "../components/Footer";
import { ShareTournamentModal } from "../components/ShareTournamentModal";
import { PlayerFormModal } from "../components/PlayerFormModal";
import { ConfirmModal } from "../components/ConfirmModal";
import { PlayerMatchActionCard } from "../components/PlayerMatchActionCard";
import { NationBadge } from "../components/NationBadge";
import { PageLoader } from "../components/PageLoader";
import { TournamentStatusBadge } from "../components/TournamentStatusBadge";
import { StandingsStatusBanner } from "../components/StandingsStatusBanner";
import { DEFAULT_BANNER_URL } from "../utils/tournaments";
import {
  Swords,
  Trophy,
  AlertCircle,
  BarChart3,
  Share2,
  UserPlus,
  LogIn,
  Clock,
  CheckCircle2,
  Edit2,
  UserMinus,
} from "lucide-react";

export const PlayerTournamentPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const { user, profile } = useAuth();
  const toast = useToast();

  const {
    tournament,
    allPlayers,
    players,
    matches,
    loading,
    refetch,
    currentRoundMatches,
    isCurrentRoundFullyCompleted,
    standings,
  } = useTournamentLive(id, "tournament");

  const [nations, setNations] = useState<NationRow[]>([]);
  const [bosses, setBosses] = useState<BossRow[]>([]);
  const [regModalMode, setRegModalMode] = useState<"add" | "edit" | null>(null);
  const [regName, setRegName] = useState("");
  const [regNation, setRegNation] = useState<VanguardNation | "">("");
  const [regDeckBoss, setRegDeckBoss] = useState("");
  const [isSubmittingReg, setIsSubmittingReg] = useState(false);
  const [isWithdrawModalOpen, setIsWithdrawModalOpen] = useState(false);
  const [isWithdrawing, setIsWithdrawing] = useState(false);

  useEffect(() => {
    let active = true;
    Promise.all([ensureNationsLoaded(), ensureBossesLoaded()]).then(
      ([loadedNations, loadedBosses]) => {
        if (!active) return;
        setNations(loadedNations);
        setBosses(loadedBosses);
      },
    );
    return () => {
      active = false;
    };
  }, []);

  // Active Tab
  const [activeTab, setActiveTab] = useState<"pairings" | "standings" | "meta">(
    "pairings",
  );
  const {
    selectedRoundFilter,
    setSelectedRoundFilter,
    availableRounds,
    displayedMatches,
  } = useRoundFilter(tournament?.current_round, matches);
  const [isShareModalOpen, setIsShareModalOpen] = useState(false);

  if (loading) {
    return <PageLoader message="กำลังเชื่อมต่อข้อมูลการแข่งขัน..." />;
  }

  if (!tournament) {
    return (
      <div className="min-h-screen bg-[#06080d] flex flex-col items-center justify-center p-4 text-center">
        <AlertCircle className="w-10 h-10 text-amber-500 mb-3 opacity-60" />
        <h2 className="text-xl font-bold text-white mb-2">
          ไม่พบข้อมูลการแข่งขัน
        </h2>
        <Link
          to="/"
          className="px-5 py-2.5 rounded-xl bg-white/10 text-white text-xs font-semibold hover:bg-white/20"
        >
          กลับสู่หน้าหลัก
        </Link>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#06080d] text-gray-100 flex flex-col">
      <Navbar tournamentName={tournament.name} />

      <main className="max-w-5xl mx-auto px-4 sm:px-6 w-full pt-6 pb-12 flex-1">
        {/* Tournament Banner Card */}
        <div
          style={{
            backgroundImage: `url('${tournament?.banner_url || DEFAULT_BANNER_URL}')`,
          }}
          className="p-6 rounded-3xl bg-gray-950/75 bg-blend-overlay bg-cover bg-center bg-no-repeat border border-white/[0.08] shadow-[0_15px_35px_rgba(0,0,0,0.8)] mb-6 sleeve-frame"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 mb-2.5">
                <span className="text-[11px] px-2.5 py-0.5 rounded-md bg-amber-500/10 text-amber-300 border border-amber-500/20 font-mono font-semibold">
                  {tournament.format}
                </span>

                <TournamentStatusBadge tournament={tournament} showCapacity />
              </div>

              <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
                {tournament.name}
              </h1>
              <div className="text-gray-300 font-semibold text-[16px]">
                {tournament.description?.split(/\\n|\n/).map((line, index) => (
                  <p key={index}>{line}</p>
                ))}
              </div>
            </div>

            <div className="flex flex-col sm:items-end gap-3 flex-shrink-0">
              {tournament.status === "ongoing" && (
                <CountdownTimer
                  timerEndsAt={tournament.timer_ends_at}
                  timerPausedRemainingSeconds={
                    tournament.timer_paused_remaining_seconds
                  }
                  roundDurationMinutes={tournament.round_duration_minutes}
                  size="md"
                />
              )}

              <button
                type="button"
                onClick={() => setIsShareModalOpen(true)}
                className="px-4 py-2 rounded-xl bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/30 text-amber-300 hover:text-amber-200 text-xs sm:text-sm font-semibold flex items-center gap-2 transition-all active:scale-95 shadow-sm self-start sm:self-auto"
                title="แชร์การแข่งขันนี้"
              >
                <Share2 className="w-4 h-4 text-amber-400" />
                <span>แชร์การแข่งขัน</span>
              </button>
            </div>
          </div>
        </div>

        {/* Self-Registration Card (when registering) */}
        {tournament.status === "registering" && (() => {
          const myPlayer = user
            ? allPlayers.find((p) => p.user_id === user.id)
            : undefined;
          const isPendingReg = myPlayer?.registration_status === "pending";
          const isApprovedReg =
            Boolean(myPlayer) &&
            (myPlayer?.registration_status ?? "approved") === "approved";
          const maxPlayers = tournament.max_players || 20;
          const isAtCapacity = players.length >= maxPlayers;

          const openRegisterModal = () => {
            setRegName(
              profile?.username || user?.email?.split("@")[0] || "",
            );
            setRegNation("");
            setRegDeckBoss("");
            setRegModalMode("add");
          };

          const openEditModal = () => {
            if (!myPlayer || myPlayer.registration_status !== "pending") return;
            setRegName(myPlayer.name);
            setRegNation(myPlayer.nation);
            setRegDeckBoss(myPlayer.deck_boss || "");
            setRegModalMode("edit");
          };

          return (
            <div className="mb-6 rounded-2xl border border-white/[0.08] bg-[#0c121e]/90 p-4 sm:p-5 shadow-xl">
              <div className="flex items-center justify-between gap-2 flex-wrap mb-3">
                <div className="flex items-center gap-2">
                  <UserPlus className="w-4 h-4 text-amber-400" />
                  <h2 className="text-sm sm:text-base font-bold text-white">
                    ลงทะเบียนเข้าร่วมการแข่งขัน
                  </h2>
                </div>
                <span className="text-xs px-2.5 py-0.5 rounded-full bg-white/[0.06] border border-white/10 text-gray-300 font-mono">
                  อนุมัติแล้ว {players.length}/{maxPlayers} คน
                </span>
              </div>

              {!user ? (
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-xl bg-black/35 border border-white/[0.06]">
                  <p className="text-xs sm:text-sm text-gray-300">
                    กรุณาเข้าสู่ระบบหรือสมัครสมาชิก (ยืนยันอีเมลแล้ว)
                    เพื่อลงทะเบียนเข้าแข่งขันและรายงานผลด้วยตนเอง
                  </p>
                  <Link
                    to="/login"
                    className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-gray-950 font-black text-xs sm:text-sm inline-flex items-center justify-center gap-1.5 shrink-0 transition-all"
                  >
                    <LogIn className="w-4 h-4" />
                    <span>เข้าสู่ระบบ / สมัครสมาชิก</span>
                  </Link>
                </div>
              ) : isPendingReg && myPlayer ? (
                <div className="p-3.5 rounded-xl bg-amber-950/30 border border-amber-500/35 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-2 text-amber-300 font-bold text-xs sm:text-sm">
                      <Clock className="w-4 h-4 shrink-0" />
                      <span>คำขอสมัครของคุณอยู่ระหว่างรอแอดมินอนุมัติ</span>
                    </div>
                    <div className="flex items-center gap-2.5 flex-wrap text-xs text-gray-200">
                      <span className="font-bold text-white">{myPlayer.name}</span>
                      <NationBadge
                        nation={myPlayer.nation}
                        deckBoss={myPlayer.deck_boss}
                        format={tournament.format}
                        size="sm"
                      />
                    </div>
                  </div>
                  <div className="flex items-center gap-2 self-end sm:self-auto">
                    <button
                      type="button"
                      onClick={openEditModal}
                      className="px-3 py-1.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] text-gray-200 border border-white/10 text-xs font-bold inline-flex items-center gap-1 transition-all"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                      <span>แก้ไข</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsWithdrawModalOpen(true)}
                      className="px-3 py-1.5 rounded-lg bg-rose-950/60 hover:bg-rose-900/70 text-rose-200 border border-rose-500/30 text-xs font-bold inline-flex items-center gap-1 transition-all"
                    >
                      <UserMinus className="w-3.5 h-3.5" />
                      <span>ถอนตัว</span>
                    </button>
                  </div>
                </div>
              ) : isApprovedReg && myPlayer ? (
                <div className="p-3.5 rounded-xl bg-emerald-950/30 border border-emerald-500/35 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-2 text-emerald-300 font-bold text-xs sm:text-sm">
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                      <span>แอดมินอนุมัติการสมัครของคุณแล้ว</span>
                      <span className="font-mono text-xs px-2 py-0.5 rounded bg-emerald-500/20 border border-emerald-500/30 text-emerald-200">
                        🍀 #{myPlayer.lucky_draw_number ?? "-"}
                      </span>
                    </div>
                    <div className="flex items-center gap-2.5 flex-wrap text-xs text-gray-200">
                      <span className="font-bold text-white">{myPlayer.name}</span>
                      <NationBadge
                        nation={myPlayer.nation}
                        deckBoss={myPlayer.deck_boss}
                        format={tournament.format}
                        size="sm"
                      />
                    </div>
                    <p className="text-[11px] text-emerald-200/75">
                      หากต้องการแก้ไขชื่อ ประเทศ หรือแวนการ์ดหลัก กรุณาแจ้งแอดมิน
                    </p>
                  </div>
                  <div className="flex items-center gap-2 self-end sm:self-auto">
                    <button
                      type="button"
                      onClick={() => setIsWithdrawModalOpen(true)}
                      className="px-3 py-1.5 rounded-lg bg-rose-950/60 hover:bg-rose-900/70 text-rose-200 border border-rose-500/30 text-xs font-bold inline-flex items-center gap-1 transition-all"
                    >
                      <UserMinus className="w-3.5 h-3.5" />
                      <span>ถอนตัว</span>
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-xl bg-black/35 border border-white/[0.06]">
                  <p className="text-xs sm:text-sm text-gray-300">
                    {isAtCapacity
                      ? `ขณะนี้จำนวนผู้เล่นเต็มโควตาแล้ว (${players.length}/${maxPlayers} คน)`
                      : "กรอกชื่อที่ใช้แข่ง (ดึงจากชื่อผู้ใช้ให้อัตโนมัติ) พร้อมเลือกประเทศและแวนการ์ดหลักที่ใช้ในงานนี้"}
                  </p>
                  <button
                    type="button"
                    disabled={isAtCapacity}
                    onClick={openRegisterModal}
                    className={`px-4 py-2 rounded-xl font-black text-xs sm:text-sm inline-flex items-center justify-center gap-1.5 shrink-0 transition-all ${
                      isAtCapacity
                        ? "bg-white/[0.05] text-gray-500 border border-white/10 cursor-not-allowed"
                        : "bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-gray-950 shadow-[0_0_15px_rgba(245,158,11,0.25)]"
                    }`}
                  >
                    <UserPlus className="w-4 h-4" />
                    <span>{isAtCapacity ? "ผู้เล่นเต็มแล้ว" : "สมัครเข้าแข่งขัน"}</span>
                  </button>
                </div>
              )}
            </div>
          );
        })()}

        {/* Player Match Action Card (when ongoing & matched in current round) */}
        {tournament.status === "ongoing" && user && (() => {
          const myPlayer = allPlayers.find(
            (p) =>
              p.user_id === user.id &&
              (p.registration_status ?? "approved") === "approved" &&
              !p.is_dropped,
          );
          if (!myPlayer) return null;

          const myCurrentMatch = currentRoundMatches.find(
            (m) => m.player1_id === myPlayer.id || m.player2_id === myPlayer.id,
          );
          if (!myCurrentMatch) return null;

          const opponentId =
            myCurrentMatch.player1_id === myPlayer.id
              ? myCurrentMatch.player2_id
              : myCurrentMatch.player1_id;
          const opponent = opponentId
            ? players.find((p) => p.id === opponentId)
            : undefined;

          const handleReportMatch = async (matchId: string, isDoubleLoss: boolean) => {
            try {
              const { error } = await supabase.rpc("report_match_result", {
                p_match_id: matchId,
                p_is_double_loss: isDoubleLoss,
              });
              if (error) throw error;
              toast.success("ส่งผลการแข่งขันแล้ว รอคู่แข่งกดยืนยันผล");
              await refetch();
            } catch (err: unknown) {
              toast.error("ไม่สามารถส่งผลการแข่งขันได้: " + getErrorMessage(err));
            }
          };

          const handleConfirmMatch = async (matchId: string) => {
            try {
              const { error } = await supabase.rpc("confirm_match_result", {
                p_match_id: matchId,
              });
              if (error) throw error;
              toast.success("ยืนยันผลการแข่งขันเรียบร้อยแล้ว");
              await refetch();
            } catch (err: unknown) {
              toast.error("ไม่สามารถยืนยันผลการแข่งขันได้: " + getErrorMessage(err));
            }
          };

          const handleDisputeMatch = async (matchId: string) => {
            try {
              const { error } = await supabase.rpc("dispute_match_result", {
                p_match_id: matchId,
              });
              if (error) throw error;
              toast.warning("แจ้งแย้งผลการแข่งขันแล้ว กรุณารอแอดมินตรวจสอบ");
              await refetch();
            } catch (err: unknown) {
              toast.error("ไม่สามารถแจ้งแย้งได้: " + getErrorMessage(err));
            }
          };

          return (
            <PlayerMatchActionCard
              match={myCurrentMatch}
              myPlayer={myPlayer}
              opponent={opponent}
              currentUserId={user.id}
              format={tournament.format}
              onReport={handleReportMatch}
              onConfirm={handleConfirmMatch}
              onDispute={handleDisputeMatch}
            />
          );
        })()}

        {/* Tab Navigation */}
        <div className="flex items-center gap-2 mb-6 border-b border-white/[0.06] pb-3 overflow-x-auto">
          <button
            onClick={() => setActiveTab("pairings")}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all whitespace-nowrap ${
              activeTab === "pairings"
                ? "bg-amber-500 text-gray-950 shadow-[0_0_15px_rgba(245,158,11,0.25)] font-black"
                : "bg-white/[0.03] hover:bg-white/[0.06] text-gray-400 hover:text-white border border-white/[0.04]"
            }`}
          >
            <Swords className="w-4 h-4" />
            <span>ตารางการแข่งขัน</span>
            {currentRoundMatches.length > 0 && (
              <span
                className={`text-[11px] px-2 py-0.5 rounded-full font-mono ${
                  activeTab === "pairings"
                    ? "bg-gray-950/30 text-gray-950"
                    : "bg-white/10 text-gray-300"
                }`}
              >
                {currentRoundMatches.length}
              </span>
            )}
          </button>

          <button
            onClick={() => setActiveTab("standings")}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all whitespace-nowrap ${
              activeTab === "standings"
                ? "bg-amber-500 text-gray-950 shadow-[0_0_15px_rgba(245,158,11,0.25)] font-black"
                : "bg-white/[0.03] hover:bg-white/[0.06] text-gray-400 hover:text-white border border-white/[0.04]"
            }`}
          >
            <Trophy className="w-4 h-4" />
            <span>ตารางคะแนน</span>
            <span
              className={`text-[11px] px-2 py-0.5 rounded-full font-mono ${
                activeTab === "standings"
                  ? "bg-gray-950/30 text-gray-950"
                  : "bg-white/10 text-gray-300"
              }`}
            >
              {players.length}
            </span>
          </button>

          {tournament.status === "completed" && (
            <button
              onClick={() => setActiveTab("meta")}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all whitespace-nowrap ${
                activeTab === "meta"
                  ? "bg-amber-500 text-gray-950 shadow-[0_0_15px_rgba(245,158,11,0.25)] font-black"
                  : "bg-white/[0.03] hover:bg-white/[0.06] text-gray-400 hover:text-white border border-white/[0.04]"
              }`}
            >
              <BarChart3 className="w-4 h-4" />
              <span>วิเคราะห์ Meta</span>
            </button>
          )}
        </div>

        {/* Tab 1: Pairings View */}
        {activeTab === "pairings" && (
          <div>
            {tournament.status === "registering" ? (
              <div className="p-16 text-center rounded-3xl bg-[#0c121e]/80 border border-white/[0.06]">
                <Swords className="w-12 h-12 text-amber-400 mx-auto mb-3 opacity-60" />
                <h3 className="text-lg font-bold text-white mb-2">
                  ยังไม่เริ่มการแข่งขันรอบที่ 1
                </h3>
                <p className="text-gray-400 text-xs max-w-md mx-auto mb-6">
                  ขณะนี้อยู่ในช่วงเปิดรับสมัคร
                </p>
              </div>
            ) : (
              <div>
                <div className="flex items-center justify-between flex-wrap gap-3 mb-4">
                  <h2 className="text-base font-bold text-white flex items-center gap-2">
                    <span>ตารางรอบที่ {selectedRoundFilter}</span>
                  </h2>

                  {tournament.current_round > 0 && (
                    <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
                      {availableRounds.map((r) => (
                        <button
                          key={r}
                          type="button"
                          onClick={() => setSelectedRoundFilter(r)}
                          className={`px-3.5 py-1.5 rounded-xl text-xs transition-all whitespace-nowrap ${
                            selectedRoundFilter === r
                              ? "bg-amber-500 text-slate-950 font-bold shadow-sm"
                              : "bg-slate-800/80 text-slate-300 hover:bg-slate-700 border border-slate-700 font-semibold"
                          }`}
                        >
                          รอบที่ {r}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <PairingsList
                  matches={displayedMatches}
                  players={players}
                  canReport={false}
                />
              </div>
            )}
          </div>
        )}

        {/* Tab 2: Standings View */}
        {activeTab === "standings" && (
          <div className="space-y-4">
            <StandingsStatusBanner
              status={tournament.status}
              currentRound={tournament.current_round}
              isCurrentRoundFullyCompleted={isCurrentRoundFullyCompleted}
            />
            <StandingsTable
              standings={standings}
              showNationAndBoss={tournament.status === "completed"}
              format={tournament.format}
            />
          </div>
        )}

        {activeTab === "meta" && (
          <div>
            <MetaAnalytics players={players} format={tournament.format} />
          </div>
        )}
      </main>

      <Footer />

      {tournament && (
        <ShareTournamentModal
          isOpen={isShareModalOpen}
          onClose={() => setIsShareModalOpen(false)}
          tournament={tournament}
          isAdmin={false}
        />
      )}

      {tournament && (() => {
        const currentNationObj = regNation
          ? nations.find((n) => n.name_en.toLowerCase() === regNation.toLowerCase())
          : null;
        const currentNationBosses = currentNationObj
          ? bosses.filter((b) => b.nation_id === currentNationObj.id)
          : [];

        const handleSubmitRegistration = async (e: React.FormEvent) => {
          e.preventDefault();
          if (!regName.trim()) {
            toast.warning("กรุณาระบุชื่อผู้เล่น");
            return;
          }
          if (!regNation) {
            toast.warning("กรุณาเลือกประเทศ (Nation)");
            return;
          }
          if (currentNationBosses.length > 0 && !regDeckBoss.trim()) {
            toast.warning("กรุณาเลือกแวนการ์ดหลัก (Deck Boss)");
            return;
          }
          if (isSubmittingReg) return;

          try {
            setIsSubmittingReg(true);
            const matchedNation = nations.find(
              (n) => n.name_en.toLowerCase() === regNation.toLowerCase(),
            );
            const matchedBoss = bosses.find(
              (b) =>
                regDeckBoss.trim() &&
                b.name_en.toLowerCase() === regDeckBoss.trim().toLowerCase(),
            );

            if (regModalMode === "add") {
              const { error } = await supabase.rpc("register_for_tournament", {
                p_tournament_id: tournament.id,
                p_name: regName.trim(),
                p_nation: regNation,
                p_deck_boss: regDeckBoss.trim() || null,
                p_nation_id: matchedNation?.id || null,
                p_boss_id: matchedBoss?.id || null,
              });
              if (error) throw error;
              toast.success("ส่งคำขอสมัครแข่งขันแล้ว กรุณารอแอดมินอนุมัติ");
            } else if (regModalMode === "edit") {
              const { error } = await supabase.rpc("update_my_registration", {
                p_tournament_id: tournament.id,
                p_name: regName.trim(),
                p_nation: regNation,
                p_deck_boss: regDeckBoss.trim() || null,
                p_nation_id: matchedNation?.id || null,
                p_boss_id: matchedBoss?.id || null,
              });
              if (error) throw error;
              toast.success("อัปเดตข้อมูลการสมัครเรียบร้อยแล้ว");
            }

            setRegModalMode(null);
            await refetch();
          } catch (err: unknown) {
            toast.error("ไม่สามารถบันทึกการสมัครได้: " + getErrorMessage(err));
          } finally {
            setIsSubmittingReg(false);
          }
        };

        const handleWithdrawRegistration = async () => {
          if (isWithdrawing) return;
          try {
            setIsWithdrawing(true);
            const { error } = await supabase.rpc("withdraw_from_tournament", {
              p_tournament_id: tournament.id,
            });
            if (error) throw error;
            toast.info("ถอนตัวจากการแข่งขันเรียบร้อยแล้ว");
            setIsWithdrawModalOpen(false);
            await refetch();
          } catch (err: unknown) {
            toast.error("ไม่สามารถถอนตัวได้: " + getErrorMessage(err));
          } finally {
            setIsWithdrawing(false);
          }
        };

        return (
          <>
            <PlayerFormModal
              mode={regModalMode}
              onClose={() => !isSubmittingReg && setRegModalMode(null)}
              onSubmit={handleSubmitRegistration}
              name={regName}
              onNameChange={setRegName}
              nation={regNation}
              onNationChange={setRegNation}
              deckBoss={regDeckBoss}
              onDeckBossChange={setRegDeckBoss}
              nations={nations}
              currentNationBosses={currentNationBosses}
              submitting={isSubmittingReg}
            />

            <ConfirmModal
              isOpen={isWithdrawModalOpen}
              onClose={() => !isWithdrawing && setIsWithdrawModalOpen(false)}
              onConfirm={handleWithdrawRegistration}
              isLoading={isWithdrawing}
              variant="danger"
              title="ยืนยันการถอนตัวจากการแข่งขัน?"
              confirmText="ยืนยันถอนตัว"
              cancelText="ยกเลิก"
              warningText="หากถอนตัวแล้ว รายชื่อของคุณจะถูกลบออกจากทัวร์นาเมนต์นี้ (สามารถกดสมัครใหม่ได้หากยังเปิดรับสมัครและมีที่ว่าง)"
              description="คุณแน่ใจหรือไม่ว่าต้องการถอนตัวจากการแข่งขันนี้?"
            />
          </>
        );
      })()}
    </div>
  );
};
