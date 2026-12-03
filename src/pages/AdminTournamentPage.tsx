import React, { useState, useEffect, useCallback } from "react";
import { useParams, Link, useNavigate } from "react-router-dom";
import { supabase } from "../lib/supabase";
import {
  Match,
  VanguardNation,
  NationRow,
  BossRow,
  Player,
} from "../types";
import { ensureNationsLoaded } from "../utils/nations";
import { ensureBossesLoaded } from "../utils/bosses";
import { generateSwissPairings } from "../utils/pairing";
import {
  applyAutoConfirmToMatches,
  isMatchBlockingNextRound,
  isMatchDisputed,
  isMatchPendingConfirmation,
} from "../utils/matchConfirmation";
import { DEFAULT_BANNER_URL, deleteTournament } from "../utils/tournaments";
import { getErrorMessage } from "../utils/errors";
import { useToast } from "../contexts/ToastContext";
import { useTournamentLive } from "../hooks/useTournamentLive";
import { useRoundFilter } from "../hooks/useRoundFilter";
import { Navbar } from "../components/Navbar";
import { PageLoader } from "../components/PageLoader";
import { CountdownTimer } from "../components/CountdownTimer";
import { StandingsTable } from "../components/StandingsTable";
import { ReportMatchModal } from "../components/ReportMatchModal";
import { LuckyDrawModal } from "../components/LuckyDrawModal";
import { MetaAnalytics } from "../components/MetaAnalytics";
import { NationBadge } from "../components/NationBadge";
import { BossManagerModal } from "../components/BossManagerModal";
import { EditTournamentModal } from "../components/EditTournamentModal";
import { ConfirmModal } from "../components/ConfirmModal";
import { ShareTournamentModal } from "../components/ShareTournamentModal";
import { PlayerFormModal } from "../components/PlayerFormModal";
import { TournamentStatusBadge } from "../components/TournamentStatusBadge";
import { StandingsStatusBanner } from "../components/StandingsStatusBanner";
import { AdminRoundTab } from "../components/admin/AdminRoundTab";
import { AdminPlayersTab } from "../components/admin/AdminPlayersTab";
import { exportPairingsPdf, exportStandingsPdf } from "../utils/pdfExport";
import { Footer } from "../components/Footer";
import { sounds } from "../utils/audio";
import {
  Users,
  Swords,
  Trophy,
  Sparkles,
  Trash2,
  UserX,
  UserCheck,
  AlertTriangle,
  AlertCircle,
  BarChart3,
  Edit2,
  RotateCcw,
  Share2,
} from "lucide-react";

interface PendingPastRoundEdit {
  match: Match;
  winnerId: string | null;
  isDoubleLoss: boolean;
  p1Name: string;
  p2Name?: string;
  winnerName?: string;
}

export const AdminTournamentPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const toast = useToast();

  const {
    tournament,
    setTournament,
    players,
    pendingPlayers,
    matches,
    loading,
    refetch: fetchData,
    currentRoundMatches,
    isCurrentRoundFullyCompleted,
    standings,
  } = useTournamentLive(id, "admin");

  // Tabs
  const [activeTab, setActiveTab] = useState<
    "round" | "players" | "standings" | "meta"
  >("round");
  const {
    selectedRoundFilter,
    setSelectedRoundFilter,
    availableRounds,
    displayedMatches,
  } = useRoundFilter(tournament?.current_round, matches);

  // Modals
  const [isLuckyDrawOpen, setIsLuckyDrawOpen] = useState(false);
  const [isAddPlayerOpen, setIsAddPlayerOpen] = useState(false);
  const [isEditPlayerOpen, setIsEditPlayerOpen] = useState(false);
  const [isBossManagerOpen, setIsBossManagerOpen] = useState(false);
  const [editingPlayer, setEditingPlayer] = useState<Player | null>(null);
  const [selectedMatch, setSelectedMatch] = useState<Match | null>(null);
  const [isReportOpen, setIsReportOpen] = useState(false);
  const [isEndModalOpen, setIsEndModalOpen] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [isDeletingTournament, setIsDeletingTournament] = useState(false);
  const [isEditTournamentOpen, setIsEditTournamentOpen] = useState(false);
  const [isShareModalOpen, setIsShareModalOpen] = useState(false);
  const [isResetRound1ModalOpen, setIsResetRound1ModalOpen] = useState(false);
  const [isResettingRound1, setIsResettingRound1] = useState(false);

  // Past round edit confirmation modal states
  const [pendingPastRoundEdit, setPendingPastRoundEdit] =
    useState<PendingPastRoundEdit | null>(null);
  const [isExecutingPastRoundEdit, setIsExecutingPastRoundEdit] =
    useState(false);

  // Delete & Drop player confirmation modal states
  const [playerToDelete, setPlayerToDelete] = useState<Player | null>(null);
  const [isDeletingPlayer, setIsDeletingPlayer] = useState(false);
  const [playerToToggleDrop, setPlayerToToggleDrop] = useState<Player | null>(
    null,
  );
  const [isTogglingDrop, setIsTogglingDrop] = useState(false);

  // Nations & Bosses state
  const [nations, setNations] = useState<NationRow[]>([]);
  const [bosses, setBosses] = useState<BossRow[]>([]);

  // Add/Edit Player form state
  const [formName, setFormName] = useState("");
  const [formNation, setFormNation] = useState<VanguardNation | "">("");
  const [formDeckBoss, setFormDeckBoss] = useState("");
  const [submittingPlayer, setSubmittingPlayer] = useState(false);
  const [processingPlayerId, setProcessingPlayerId] = useState<string | null>(
    null,
  );
  const [isGeneratingRound, setIsGeneratingRound] = useState(false);
  const [isEndingTournament, setIsEndingTournament] = useState(false);

  // Fetch nations and bosses using shared cached loaders
  const fetchBossesAndNations = useCallback(async (force = false) => {
    const [loadedNations, loadedBosses] = await Promise.all([
      ensureNationsLoaded(force),
      ensureBossesLoaded(force),
    ]);
    setNations(loadedNations);
    setBosses(loadedBosses);
  }, []);

  useEffect(() => {
    fetchBossesAndNations();

    let timer: ReturnType<typeof setTimeout> | undefined;
    const refreshMetadata = () => {
      clearTimeout(timer);
      timer = setTimeout(() => fetchBossesAndNations(true), 300);
    };

    const metaChannel = supabase
      .channel(`admin-meta:${id}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "bosses" }, refreshMetadata)
      .on("postgres_changes", { event: "*", schema: "public", table: "nations" }, refreshMetadata)
      .subscribe();

    return () => {
      clearTimeout(timer);
      supabase.removeChannel(metaChannel);
    };
  }, [id, fetchBossesAndNations]);

  const disputedMatches = currentRoundMatches.filter(isMatchDisputed);
  const pendingConfirmationCount = currentRoundMatches.filter(
    isMatchPendingConfirmation,
  ).length;
  const hasBlockingPendingMatchesInCurrentRound = currentRoundMatches.some(
    isMatchBlockingNextRound,
  );

  const handleApprovePlayer = async (player: Player) => {
    if (processingPlayerId) return;
    try {
      setProcessingPlayerId(player.id);
      const { error } = await supabase.rpc("approve_player_registration", {
        p_player_id: player.id,
      });
      if (error) throw error;
      toast.success(`อนุมัติผู้เล่น "${player.name}" เรียบร้อยแล้ว`);
      await fetchData();
    } catch (err: unknown) {
      toast.error("ไม่สามารถอนุมัติผู้เล่นได้: " + getErrorMessage(err));
    } finally {
      setProcessingPlayerId(null);
    }
  };

  const handleRejectPlayer = async (player: Player) => {
    if (processingPlayerId) return;
    try {
      setProcessingPlayerId(player.id);
      const { error } = await supabase.rpc("reject_player_registration", {
        p_player_id: player.id,
      });
      if (error) throw error;
      toast.info(`ปฏิเสธคำขอของ "${player.name}" แล้ว`);
      await fetchData();
    } catch (err: unknown) {
      toast.error("ไม่สามารถปฏิเสธคำขอได้: " + getErrorMessage(err));
    } finally {
      setProcessingPlayerId(null);
    }
  };

  const handleGenerateNextRound = async () => {
    if (!tournament || isGeneratingRound) return;
    const nextRoundNum = tournament.current_round + 1;

    if (nextRoundNum > tournament.max_rounds) {
      toast.warning(`ทัวร์นาเมนต์นี้กำหนดไว้สูงสุด ${tournament.max_rounds} รอบแล้ว`);
      return;
    }

    if (tournament.current_round > 0 && hasBlockingPendingMatchesInCurrentRound) {
      toast.warning(
        `ยังมีโต๊ะที่ยังไม่ได้บันทึกผล หรือมีผลขัดแย้งรอตรวจสอบในรอบที่ ${tournament.current_round} กรุณาดำเนินการให้ครบทุกโต๊ะก่อนจับคู่รอบถัดไป`,
      );
      return;
    }

    const activePlayers = players.filter((p) => !p.is_dropped);
    if (activePlayers.length < 2) {
      toast.warning(
        "ต้องมีผู้เล่นที่ยังอยู่ในการแข่งขันอย่างน้อย 2 คนจึงจะเริ่มรอบได้",
      );
      return;
    }

    try {
      setIsGeneratingRound(true);

      if (tournament.current_round > 0 && pendingConfirmationCount > 0) {
        const { error: autoConfirmErr } = await supabase.rpc(
          "auto_confirm_pending_matches",
          { p_tournament_id: tournament.id },
        );
        if (autoConfirmErr) throw autoConfirmErr;
      }

      const effectiveMatches =
        tournament.current_round > 0 && pendingConfirmationCount > 0
          ? applyAutoConfirmToMatches(matches, tournament.current_round)
          : matches;

      const pairingResult = generateSwissPairings(
        tournament.id,
        nextRoundNum,
        players,
        effectiveMatches,
      );

      // Atomic server-side transaction: insert matches, update BYE, set ongoing + 5m prep timer
      const { error: rpcErr } = await supabase.rpc("start_next_round", {
        p_tournament_id: tournament.id,
        p_round_number: nextRoundNum,
        p_matches: pairingResult.matches,
        p_bye_player_id: pairingResult.byePlayerId,
        p_prep_seconds: 5 * 60,
      });

      if (rpcErr) throw rpcErr;

      setSelectedRoundFilter(nextRoundNum);
      await fetchData();
    } catch (err: unknown) {
      console.error("Failed to generate next round:", err);
      toast.error("ไม่สามารถจับคู่รอบถัดไปได้: " + getErrorMessage(err));
    } finally {
      setIsGeneratingRound(false);
    }
  };

  // 1. ผูกฟังก์ชันนี้เข้ากับปุ่ม "จบการแข่งขัน" เดิมบนหน้าเว็บ
  const handleRequestEndTournament = () => {
    if (!tournament) return;
    setIsEndModalOpen(true); // เปิด Modal ขึ้นมาถาม
  };

  // 2. ฟังก์ชันนี้จะทำงานเมื่อกดปุ่ม "ยืนยัน" ข้างใน Modal
  const confirmEndTournament = async () => {
    if (!tournament || isEndingTournament) return;
    try {
      setIsEndingTournament(true);

      if (tournament.current_round > 0 && pendingConfirmationCount > 0) {
        const { error: autoConfirmErr } = await supabase.rpc(
          "auto_confirm_pending_matches",
          { p_tournament_id: tournament.id },
        );
        if (autoConfirmErr) throw autoConfirmErr;
      }

      const { error } = await supabase
        .from("tournaments")
        .update({
          status: "completed",
          timer_ends_at: null,
          timer_paused_remaining_seconds: null,
        })
        .eq("id", tournament.id);

      if (error) throw error;
      await fetchData();
      setIsEndModalOpen(false);
    } catch (err: unknown) {
      console.error("Failed to end tournament:", err);
      toast.error("ไม่สามารถจบการแข่งขันได้: " + getErrorMessage(err));
    } finally {
      setIsEndingTournament(false);
    }
  };

  // ข้ามเวลาเตรียมตัว และเริ่มจับเวลาการแข่งขันทันที (ใช้เวลาจาก Server)
  const handleSkipPrep = async () => {
    if (!tournament) return;
    sounds.alarm();
    const { error } = await supabase.rpc("start_tournament_timer", {
      p_tournament_id: tournament.id,
      p_seconds: tournament.round_duration_minutes * 60,
      p_is_prep: false,
    });
    if (error) {
      toast.error("ไม่สามารถเริ่มจับเวลาได้: " + error.message);
      return;
    }
    await fetchData();
  };

  // เริ่มเวลาเตรียมตัว 5 นาที (ใช้เวลาจาก Server)
  const handleStartPrep = async () => {
    if (!tournament) return;
    sounds.tick();
    const { error } = await supabase.rpc("start_tournament_timer", {
      p_tournament_id: tournament.id,
      p_seconds: 5 * 60,
      p_is_prep: true,
    });
    if (error) {
      toast.error("ไม่สามารถเริ่มเวลาเตรียมตัวได้: " + error.message);
      return;
    }
    await fetchData();
  };

  const handleStartTimer = async () => {
    if (!tournament) return;
    const isPrep =
      tournament.timer_paused_remaining_seconds !== null &&
      tournament.timer_paused_remaining_seconds < 0;

    const remainingSec = isPrep
      ? Math.abs(tournament.timer_paused_remaining_seconds!)
      : tournament.timer_paused_remaining_seconds !== null
        ? tournament.timer_paused_remaining_seconds
        : tournament.round_duration_minutes * 60;

    const { error } = await supabase.rpc("start_tournament_timer", {
      p_tournament_id: tournament.id,
      p_seconds: remainingSec,
      p_is_prep: isPrep,
    });
    if (error) {
      toast.error("ไม่สามารถเริ่มจับเวลาได้: " + error.message);
      return;
    }
    await fetchData();
  };

  const handlePauseTimer = async () => {
    if (!tournament || !tournament.timer_ends_at) return;
    const { error } = await supabase.rpc("pause_tournament_timer", {
      p_tournament_id: tournament.id,
    });
    if (error) {
      toast.error("ไม่สามารถพักเวลาได้: " + error.message);
      return;
    }
    await fetchData();
  };

  const handleResetTimer = async () => {
    if (!tournament) return;
    const { error } = await supabase.rpc("reset_tournament_timer", {
      p_tournament_id: tournament.id,
    });
    if (error) {
      toast.error("ไม่สามารถรีเซ็ตเวลาได้: " + error.message);
      return;
    }
    await fetchData();
  };

  const handleAddPlayer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!id || !tournament || !formName.trim() || submittingPlayer) return;

    const maxCap = tournament.max_players || 20;
    if (players.length >= maxCap) {
      toast.warning(
        `ไม่สามารถเพิ่มผู้เล่นได้: จำนวนผู้เล่นถึงขีดจำกัดสูงสุดแล้ว (${maxCap} คน)`,
      );
      return;
    }

    try {
      setSubmittingPlayer(true);

      // DB trigger `check_max_players_limit` enforces capacity and assigns unique lucky_draw_number atomically
      const nextLuckyNumber =
        (players.length > 0
          ? Math.max(...players.map((p) => p.lucky_draw_number || 0))
          : 0) + 1;

      const matchedNation = formNation
        ? nations.find(
            (n) => n.name_en.toLowerCase() === formNation.toLowerCase(),
          )
        : null;
      const matchedBoss = bosses.find(
        (b) =>
          formDeckBoss.trim() &&
          b.name_en.toLowerCase() === formDeckBoss.trim().toLowerCase(),
      );

      const { error } = await supabase.from("players").insert({
        tournament_id: id,
        name: formName.trim(),
        nation: formNation || "",
        deck_boss: formDeckBoss.trim() || null,
        nation_id: matchedNation?.id || null,
        boss_id: matchedBoss?.id || null,
        lucky_draw_number: nextLuckyNumber,
        is_dropped: false,
        has_received_bye: false,
      });

      if (error) throw error;
      setFormName("");
      setFormDeckBoss("");
      setFormNation("");
      setIsAddPlayerOpen(false);
      await fetchData();
    } catch (err: unknown) {
      toast.error("ไม่สามารถเพิ่มผู้เล่นได้: " + getErrorMessage(err));
    } finally {
      setSubmittingPlayer(false);
    }
  };

  const handleUpdatePlayer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingPlayer || !formName.trim() || submittingPlayer) return;

    try {
      setSubmittingPlayer(true);
      const matchedNation = formNation
        ? nations.find(
            (n) => n.name_en.toLowerCase() === formNation.toLowerCase(),
          )
        : null;
      const matchedBoss = bosses.find(
        (b) =>
          formDeckBoss.trim() &&
          b.name_en.toLowerCase() === formDeckBoss.trim().toLowerCase(),
      );

      const { error } = await supabase
        .from("players")
        .update({
          name: formName.trim(),
          nation: formNation || "",
          deck_boss: formDeckBoss.trim() || null,
          nation_id: matchedNation?.id || null,
          boss_id: matchedBoss?.id || null,
        })
        .eq("id", editingPlayer.id);

      if (error) throw error;
      setIsEditPlayerOpen(false);
      setEditingPlayer(null);
      await fetchData();
    } catch (err: unknown) {
      toast.error("ไม่สามารถแก้ไขผู้เล่นได้: " + getErrorMessage(err));
    } finally {
      setSubmittingPlayer(false);
    }
  };

  const handleConfirmToggleDropPlayer = async () => {
    if (!playerToToggleDrop || !tournament) return;
    try {
      setIsTogglingDrop(true);

      // If dropping an active player who is currently playing in a pending match,
      // auto-award the win to their opponent so the round is not blocked.
      const isDropping = !playerToToggleDrop.is_dropped;
      if (isDropping && tournament.status === "ongoing") {
        const pendingMatch = currentRoundMatches.find(
          (m) =>
            m.status === "pending" &&
            (m.player1_id === playerToToggleDrop.id ||
              m.player2_id === playerToToggleDrop.id),
        );

        if (pendingMatch) {
          const opponentId =
            pendingMatch.player1_id === playerToToggleDrop.id
              ? pendingMatch.player2_id
              : pendingMatch.player1_id;

          if (opponentId) {
            const { error: matchUpdateErr } = await supabase
              .from("matches")
              .update({
                winner_id: opponentId,
                is_double_loss: false,
                status: "completed",
              })
              .eq("id", pendingMatch.id);
            if (matchUpdateErr) throw matchUpdateErr;
          }
        }
      }

      const { error } = await supabase
        .from("players")
        .update({ is_dropped: isDropping })
        .eq("id", playerToToggleDrop.id);

      if (error) throw error;
      setPlayerToToggleDrop(null);
      await fetchData();
    } catch (err: unknown) {
      toast.error("ไม่สามารถเปลี่ยนสถานะผู้เล่นได้: " + getErrorMessage(err));
    } finally {
      setIsTogglingDrop(false);
    }
  };

  const handleConfirmDeletePlayer = async () => {
    if (!playerToDelete || !tournament) return;
    if (tournament.status !== "registering") {
      toast.warning(
        "ไม่สามารถลบผู้เล่นระหว่างหรือหลังการแข่งขันได้ เพื่อไม่ให้ประวัติการแข่งเสียหาย กรุณาใช้การ 'ดรอป' ผู้เล่นแทน",
      );
      setPlayerToDelete(null);
      return;
    }

    const hasMatches = matches.some(
      (m) =>
        m.player1_id === playerToDelete.id ||
        m.player2_id === playerToDelete.id,
    );
    if (hasMatches) {
      toast.warning(
        "ผู้เล่นคนนี้มีประวัติการแข่งขันในระบบแล้ว ไม่สามารถลบได้ เพื่อไม่ให้สถิติของคู่แข่งเสียหาย กรุณาใช้การ 'ดรอป' แทน",
      );
      setPlayerToDelete(null);
      return;
    }

    try {
      setIsDeletingPlayer(true);
      const { error } = await supabase
        .from("players")
        .delete()
        .eq("id", playerToDelete.id);

      if (error) throw error;
      setPlayerToDelete(null);
      await fetchData();
    } catch (err: unknown) {
      toast.error("ไม่สามารถลบผู้เล่นได้: " + getErrorMessage(err));
    } finally {
      setIsDeletingPlayer(false);
    }
  };

  const handleDeleteTournament = async () => {
    if (!tournament) return;
    try {
      setIsDeletingTournament(true);
      await deleteTournament(tournament.id, tournament.banner_url);
      navigate("/", { replace: true });
    } catch (err: unknown) {
      console.error("Error deleting tournament:", err);
      toast.error("เกิดข้อผิดพลาดในการลบการแข่งขัน: " + getErrorMessage(err));
      setIsDeletingTournament(false);
    }
  };

  const handleSaveMatchResult = async (
    winnerId: string | null,
    isDoubleLoss: boolean,
  ) => {
    if (!selectedMatch || !tournament || tournament.status === "completed") return;

    const isCurrentActiveRound =
      tournament.status === "ongoing" &&
      selectedMatch.round_number === tournament.current_round;

    // 1. Current active round: normal in-place update
    if (isCurrentActiveRound) {
      const { error } = await supabase
        .from("matches")
        .update({
          winner_id: winnerId,
          is_double_loss: isDoubleLoss,
          status: "completed",
          confirmation_status: "confirmed",
          reported_winner_id: winnerId,
          reported_is_double_loss: isDoubleLoss,
        })
        .eq("id", selectedMatch.id);

      if (error) throw error;
      await fetchData();
      return;
    }

    // 2. Past round (or completed tournament)
    // Check if result actually changed
    const isSameWinner = selectedMatch.winner_id === winnerId;
    const isSameDoubleLoss =
      Boolean(selectedMatch.is_double_loss) === Boolean(isDoubleLoss);
    const isCompleted = selectedMatch.status === "completed";

    if (isCompleted && isSameWinner && isSameDoubleLoss) {
      // Nothing changed, keep everything intact without prompting or re-pairing
      return;
    }

    const p1 = players.find((p) => p.id === selectedMatch.player1_id);
    const p2 = selectedMatch.player2_id
      ? players.find((p) => p.id === selectedMatch.player2_id)
      : undefined;
    const winnerObj = winnerId ? players.find((p) => p.id === winnerId) : undefined;

    setPendingPastRoundEdit({
      match: selectedMatch,
      winnerId,
      isDoubleLoss,
      p1Name: p1?.name || "ไม่พบชื่อ",
      p2Name: p2?.name,
      winnerName: winnerObj?.name,
    });
  };

  const handleConfirmPastRoundEditAndRepair = async () => {
    if (!pendingPastRoundEdit || !tournament || tournament.status === "completed") return;
    const { match: editedMatch, winnerId, isDoubleLoss } = pendingPastRoundEdit;

    try {
      setIsExecutingPastRoundEdit(true);

      const { data: editedRound, error: rpcErr } = await supabase.rpc(
        "edit_past_round_and_rollback",
        {
          p_tournament_id: tournament.id,
          p_match_id: editedMatch.id,
          p_winner_id: winnerId,
          p_is_double_loss: isDoubleLoss,
        },
      );

      if (rpcErr) throw rpcErr;

      setSelectedRoundFilter(editedRound ?? editedMatch.round_number);
      setPendingPastRoundEdit(null);
      await fetchData();
    } catch (err: unknown) {
      console.error("Failed to edit past round match:", err);
      toast.error("เกิดข้อผิดพลาดในการแก้ไขผลการแข่งขัน: " + getErrorMessage(err));
    } finally {
      setIsExecutingPastRoundEdit(false);
    }
  };

  const handleConfirmResetRound1 = async () => {
    if (!tournament || tournament.status === "completed") return;
    try {
      setIsResettingRound1(true);

      const { error: rpcErr } = await supabase.rpc("reset_round_one", {
        p_tournament_id: tournament.id,
      });

      if (rpcErr) throw rpcErr;

      setSelectedRoundFilter(1);
      setSelectedMatch(null);
      setIsReportOpen(false);
      setPendingPastRoundEdit(null);
      setIsResetRound1ModalOpen(false);

      await fetchData();
    } catch (err: unknown) {
      console.error("Failed to reset round 1 to registration:", err);
      toast.error(
        "เกิดข้อผิดพลาดในการย้อนกลับไปสถานะรับสมัคร: " + getErrorMessage(err),
      );
    } finally {
      setIsResettingRound1(false);
    }
  };

  if (loading) {
    return <PageLoader message="กำลังโหลดข้อมูลแดชบอร์ด..." />;
  }

  if (!tournament) {
    return (
      <div className="min-h-screen bg-[#06080d] text-gray-100 flex flex-col">
        <Navbar />
        <main className="flex-1 flex flex-col items-center justify-center p-6 text-center">
          <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-amber-400 mb-4 shadow-lg">
            <AlertCircle className="w-10 h-10" />
          </div>
          <h2 className="text-xl sm:text-2xl font-bold text-white mb-2">
            ไม่พบข้อมูลการแข่งขัน
          </h2>
          <p className="text-gray-400 text-sm max-w-md mb-6">
            รหัสการแข่งขันใน URL อาจไม่ถูกต้อง
            หรือการแข่งขันนี้อาจถูกลบออกจากระบบแล้ว
          </p>
          <Link
            to="/"
            className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-gray-950 font-black text-sm shadow-[0_0_20px_rgba(245,158,11,0.25)] transition-all"
          >
            กลับสู่หน้าหลัก
          </Link>
        </main>
        <Footer />
      </div>
    );
  }

  const pendingMatchForDrop =
    playerToToggleDrop &&
    !playerToToggleDrop.is_dropped &&
    tournament.status === "ongoing"
      ? currentRoundMatches.find(
          (m) =>
            m.status === "pending" &&
            (m.player1_id === playerToToggleDrop.id ||
              m.player2_id === playerToToggleDrop.id),
        )
      : undefined;

  const p1 = selectedMatch
    ? players.find((p) => p.id === selectedMatch.player1_id)
    : undefined;
  const p2 =
    selectedMatch && selectedMatch.player2_id
      ? players.find((p) => p.id === selectedMatch.player2_id)
      : undefined;

  const currentNationObj = formNation
    ? nations.find((n) => n.name_en.toLowerCase() === formNation.toLowerCase())
    : null;

  const currentNationBosses = currentNationObj
    ? bosses.filter((b) => b.nation_id === currentNationObj.id)
    : [];

  return (
    <div className="min-h-screen bg-[#06080d] text-gray-100 flex flex-col">
      <Navbar tournamentName={tournament.name} />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 w-full pt-6 pb-12 flex-1">
        {/* Admin Header Bar */}
        <div
          style={{
            backgroundImage: `url('${tournament?.banner_url || DEFAULT_BANNER_URL}')`,
          }}
          className="p-6 rounded-3xl bg-gray-950/75 bg-blend-overlay bg-cover bg-center bg-no-repeat border border-white/[0.08] shadow-[0_15px_35px_rgba(0,0,0,0.8)] mb-6 sleeve-frame"
        >
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div>
              <div className="flex items-center gap-2 mb-2 flex-wrap">
                <span className="text-[11px] px-2.5 py-0.5 rounded-md bg-amber-500/10 text-amber-300 border border-amber-500/30 font-bold uppercase tracking-wider">
                  Admin Management
                </span>
                <span className="text-[11px] px-2.5 py-0.5 rounded-md bg-white/[0.05] text-gray-300 border border-white/10 font-mono font-medium">
                  Vanguard {tournament.format}
                </span>
                <TournamentStatusBadge tournament={tournament} />
              </div>
              <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
                {tournament.name}
              </h1>
            </div>

            {/* Quick Actions & Timer */}
            <div className="flex flex-col items-start lg:items-end gap-3 flex-shrink-0">
              <CountdownTimer
                timerEndsAt={tournament.timer_ends_at}
                timerPausedRemainingSeconds={
                  tournament.timer_paused_remaining_seconds
                }
                roundDurationMinutes={tournament.round_duration_minutes}
                showControls={true}
                onStart={handleStartTimer}
                onPause={handlePauseTimer}
                onReset={handleResetTimer}
                onSkipPrep={handleSkipPrep}
                onStartPrep={handleStartPrep}
                onPrepTimeEnd={handleSkipPrep}
              />

              <div className="flex flex-wrap items-center gap-2.5 justify-start lg:justify-end">
                <button
                  onClick={() => setIsLuckyDrawOpen(true)}
                  className="px-4 py-2 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-500 hover:from-emerald-500 hover:to-teal-400 text-white font-black text-xs sm:text-sm flex items-center gap-2 shadow-[0_0_15px_rgba(52,211,153,0.25)] transition-all active:scale-95"
                >
                  <Sparkles className="w-4 h-4 text-emerald-200" />
                  <span>🍀 สุ่ม Lucky Draw</span>
                </button>

                {/* <Link
                  to={`/tournament/${tournament.id}/tv`}
                  target="_blank"
                  className="px-4 py-2 rounded-xl bg-white/[0.05] hover:bg-white/10 border border-white/10 text-cyan-200 text-xs sm:text-sm font-semibold flex items-center gap-1.5 transition-colors"
                >
                  <Tv className="w-4 h-4 text-cyan-400" />
                  <span>เปิดจอ TV</span>
                </Link> */}

                <button
                  type="button"
                  onClick={() => setIsShareModalOpen(true)}
                  className="px-4 py-2 rounded-xl bg-sky-500/10 hover:bg-sky-500/20 border border-sky-500/30 text-sky-300 hover:text-sky-200 text-xs sm:text-sm font-semibold flex items-center gap-1.5 transition-all active:scale-95 shadow-sm"
                  title="แชร์การแข่งขันนี้"
                >
                  <Share2 className="w-4 h-4 text-sky-400" />
                  <span>แชร์การแข่งขัน</span>
                </button>

                <button
                  type="button"
                  onClick={() => setIsEditTournamentOpen(true)}
                  className="px-4 py-2 rounded-xl bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/30 text-amber-300 hover:text-amber-200 text-xs sm:text-sm font-semibold flex items-center gap-1.5 transition-all active:scale-95 shadow-sm"
                  title="แก้ไขข้อมูลการแข่งขันนี้"
                >
                  <Edit2 className="w-4 h-4 text-amber-400" />
                  <span>แก้ไขข้อมูล</span>
                </button>

                <button
                  type="button"
                  onClick={() => setIsDeleteModalOpen(true)}
                  className="px-4 py-2 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/30 text-rose-300 hover:text-rose-100 text-xs sm:text-sm font-semibold flex items-center gap-1.5 transition-all active:scale-95 shadow-sm"
                  title="ลบการแข่งขันนี้"
                >
                  <Trash2 className="w-4 h-4 text-rose-400" />
                  <span>ลบการแข่งขัน</span>
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Tab Navigation */}
        <div className="flex items-center gap-2 mb-6 border-b border-white/[0.06] pb-3 overflow-x-auto">
          <button
            onClick={() => setActiveTab("round")}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all whitespace-nowrap ${
              activeTab === "round"
                ? "bg-amber-500 text-gray-950 shadow-[0_0_15px_rgba(245,158,11,0.25)] font-black"
                : "bg-white/[0.03] hover:bg-white/[0.06] text-gray-400 hover:text-white border border-white/[0.04]"
            }`}
          >
            <Swords className="w-4 h-4" />
            <span>จัดการรอบแข่งขัน</span>
          </button>

          <button
            onClick={() => setActiveTab("players")}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all whitespace-nowrap ${
              activeTab === "players"
                ? "bg-amber-500 text-gray-950 shadow-[0_0_15px_rgba(245,158,11,0.25)] font-black"
                : "bg-white/[0.03] hover:bg-white/[0.06] text-gray-400 hover:text-white border border-white/[0.04]"
            }`}
          >
            <Users className="w-4 h-4" />
            <span>จัดการผู้เล่น</span>
            <span className="text-[11px] px-2 py-0.5 rounded-full bg-black/30 font-mono">
              {players.length}
            </span>
            {pendingPlayers.length > 0 && (
              <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-amber-400 text-gray-950 font-black font-mono">
                +{pendingPlayers.length}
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
          </button>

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
        </div>

        {/* Tab 1: Rounds & Pairings Control */}
        {activeTab === "round" && (
          <AdminRoundTab
            tournament={tournament}
            players={players}
            displayedMatches={displayedMatches}
            availableRounds={availableRounds}
            selectedRoundFilter={selectedRoundFilter}
            onSelectRound={setSelectedRoundFilter}
            hasBlockingPendingMatchesInCurrentRound={
              hasBlockingPendingMatchesInCurrentRound
            }
            pendingConfirmationCount={pendingConfirmationCount}
            disputedMatches={disputedMatches}
            isGeneratingRound={isGeneratingRound}
            onGenerateNextRound={handleGenerateNextRound}
            onRequestEndTournament={handleRequestEndTournament}
            onRequestResetRound1={() => setIsResetRound1ModalOpen(true)}
            onSelectMatch={(m) => {
              if (tournament.status !== "ongoing") return;
              setSelectedMatch(m);
              setIsReportOpen(true);
            }}
            onExportPdf={() =>
              exportPairingsPdf({
                tournament,
                roundNumber: selectedRoundFilter,
                matches,
                players,
              })
            }
          />
        )}

        {/* Tab 2: Player Management */}
        {activeTab === "players" && (
          <AdminPlayersTab
            tournament={tournament}
            players={players}
            pendingPlayers={pendingPlayers}
            processingPlayerId={processingPlayerId}
            bossesCount={bosses.length}
            onOpenBossManager={() => setIsBossManagerOpen(true)}
            onOpenAddPlayer={() => {
              if (players.length >= (tournament.max_players || 20)) {
                toast.warning(
                  `ผู้เล่นเต็มขีดจำกัดสูงสุดแล้ว (${tournament.max_players || 20} คน)`,
                );
                return;
              }
              setFormName("");
              setFormDeckBoss("");
              setFormNation("");
              setIsAddPlayerOpen(true);
            }}
            onOpenEditPlayer={(p) => {
              setEditingPlayer(p);
              setFormName(p.name);
              setFormNation(p.nation);
              setFormDeckBoss(p.deck_boss || "");
              setIsEditPlayerOpen(true);
            }}
            onApprovePlayer={handleApprovePlayer}
            onRejectPlayer={handleRejectPlayer}
            onRequestToggleDrop={setPlayerToToggleDrop}
            onRequestDeletePlayer={setPlayerToDelete}
            onRequestResetRound1={() => setIsResetRound1ModalOpen(true)}
          />
        )}

        {/* Tab 3: Standings */}
        {activeTab === "standings" && (
          <div>
            <StandingsStatusBanner
              status={tournament.status}
              currentRound={tournament.current_round}
              isCurrentRoundFullyCompleted={isCurrentRoundFullyCompleted}
              detailed
              className="mb-4"
            />
            <StandingsTable
              standings={standings}
              format={tournament?.format}
              onExportPdf={
                tournament.status === "completed"
                  ? () =>
                      exportStandingsPdf({
                        tournament,
                        standings,
                      })
                  : undefined
              }
            />
          </div>
        )}

        {/* Tab 4: Meta Analytics */}
        {activeTab === "meta" && (
          <div>
            <MetaAnalytics players={players} format={tournament?.format} />
          </div>
        )}
      </main>

      <Footer />

      {/* Modal: Add / Edit Player */}
      <PlayerFormModal
        mode={isAddPlayerOpen ? "add" : isEditPlayerOpen ? "edit" : null}
        onClose={() => {
          setIsAddPlayerOpen(false);
          setIsEditPlayerOpen(false);
          setEditingPlayer(null);
        }}
        onSubmit={isAddPlayerOpen ? handleAddPlayer : handleUpdatePlayer}
        name={formName}
        onNameChange={setFormName}
        nation={formNation}
        onNationChange={setFormNation}
        deckBoss={formDeckBoss}
        onDeckBossChange={setFormDeckBoss}
        nations={nations}
        currentNationBosses={currentNationBosses}
        submitting={submittingPlayer}
      />

      {/* Lucky Draw Modal */}
      <LuckyDrawModal
        isOpen={isLuckyDrawOpen}
        onClose={() => setIsLuckyDrawOpen(false)}
        players={players}
        tournamentId={tournament.id}
        format={tournament?.format}
      />

      {/* Override Match Result Modal */}
      <ReportMatchModal
        isOpen={isReportOpen && tournament.status === "ongoing"}
        onClose={() => setIsReportOpen(false)}
        match={selectedMatch}
        player1={p1}
        player2={p2}
        onSaveResult={handleSaveMatchResult}
        isAdmin={true}
        format={tournament?.format}
        isPastRound={Boolean(
          selectedMatch && selectedMatch.round_number < tournament.current_round,
        )}
        currentRound={tournament.current_round}
      />

      {/* Modal ยืนยันแก้ไขผลการแข่งย้อนหลังและจับคู่ใหม่ */}
      <ConfirmModal
        isOpen={Boolean(pendingPastRoundEdit)}
        onClose={() =>
          !isExecutingPastRoundEdit && setPendingPastRoundEdit(null)
        }
        onConfirm={handleConfirmPastRoundEditAndRepair}
        isLoading={isExecutingPastRoundEdit}
        variant="warning"
        title={`ยืนยันแก้ไขผลการแข่งขันรอบที่ ${pendingPastRoundEdit?.match.round_number}`}
        confirmText="ยืนยันแก้ไขผล"
        cancelText="ยกเลิก (คงผลเดิม)"
        warningText={`เมื่อยืนยัน ระบบจะบันทึกผลการแข่งขันใหม่ ลบผลการจับคู่ตั้งแต่รอบที่ ${(pendingPastRoundEdit?.match.round_number ?? 0) + 1} ออกทั้งหมด และย้อนกลับมาที่รอบที่ ${pendingPastRoundEdit?.match.round_number} เพื่อให้คุณสามารถตรวจสอบหรือแก้ไขผลคู่อื่นๆ ได้จนครบ แล้วค่อยกดปุ่มเริ่มรอบถัดไปด้านบน`}
        description="คุณแน่ใจหรือไม่ว่าต้องการแก้ไขผลการแข่งขันย้อนหลังนี้?"
      >
        {pendingPastRoundEdit && (
          <div className="p-3.5 rounded-xl bg-black/50 border border-white/[0.08] text-xs space-y-2">
            <div className="text-gray-400">
              โต๊ะที่ {pendingPastRoundEdit.match.table_number} · รอบที่{" "}
              {pendingPastRoundEdit.match.round_number}
            </div>
            <div className="text-white font-bold">
              ผลการแข่งขันใหม่:{" "}
              <span className="text-emerald-400">
                {pendingPastRoundEdit.isDoubleLoss
                  ? "แพ้คู่ (Double Loss)"
                  : `${pendingPastRoundEdit.winnerName || "ผู้ชนะ"} ชนะ`}
              </span>
            </div>
          </div>
        )}
      </ConfirmModal>
      {/* Modal ยืนยันจบการแข่งขัน */}
      <ConfirmModal
        isOpen={isEndModalOpen}
        onClose={() => !isEndingTournament && setIsEndModalOpen(false)}
        onConfirm={confirmEndTournament}
        isLoading={isEndingTournament}
        variant="warning"
        title="ยืนยันจบการแข่งขัน?"
        confirmText="ยืนยันจบการแข่งขัน"
        cancelText="ยกเลิก"
        icon={<Trophy className="w-6 h-6 text-amber-400" />}
        description="เมื่อจบการแข่งขันแล้ว ระบบจะสรุปอันดับตารางคะแนนขั้นสุดท้าย โดยจะไม่สามารถเปิดจับคู่รอบใหม่หรือแก้ไขผลการแข่งขันได้อีก"
      >
        {hasBlockingPendingMatchesInCurrentRound && (
          <div className="mb-4 p-3.5 rounded-xl bg-rose-950/50 border border-rose-500/40 text-rose-200 text-xs flex items-start gap-2.5 shadow-inner">
            <AlertTriangle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
            <div>
              <div className="font-bold text-rose-300 text-xs">
                ยังมีโต๊ะที่ยังไม่ได้บันทึกผล หรือมีผลขัดแย้งในรอบที่{" "}
                {tournament.current_round}
              </div>
              <div className="text-gray-300 mt-1 leading-relaxed">
                หากยืนยันจบการแข่งขันตอนนี้
                โต๊ะที่ค้างอยู่จะไม่ได้รับคะแนนในรอบนี้
                กรุณาตรวจสอบให้แน่ใจก่อนกดยืนยัน
              </div>
            </div>
          </div>
        )}
        {pendingConfirmationCount > 0 && (
          <div className="mb-4 p-3.5 rounded-xl bg-cyan-950/40 border border-cyan-500/30 text-cyan-200 text-xs flex items-start gap-2.5 shadow-inner">
            <AlertCircle className="w-5 h-5 text-cyan-400 shrink-0 mt-0.5" />
            <div>
              <div className="font-bold text-cyan-300 text-xs">
                มี {pendingConfirmationCount} โต๊ะที่รอฝั่งแพ้กดยืนยันผล
              </div>
              <div className="text-gray-300 mt-1 leading-relaxed">
                เมื่อยืนยันจบการแข่งขัน ระบบจะยืนยันผลตามที่ผู้ชนะแจ้งให้อัตโนมัติก่อนสรุปคะแนน
              </div>
            </div>
          </div>
        )}
      </ConfirmModal>

      {/* Modal: ยืนยันลบผู้เล่น */}
      <ConfirmModal
        isOpen={!!playerToDelete}
        onClose={() => !isDeletingPlayer && setPlayerToDelete(null)}
        onConfirm={handleConfirmDeletePlayer}
        isLoading={isDeletingPlayer}
        variant="danger"
        title="ยืนยันการลบผู้เข้าแข่งขัน"
        confirmText="ยืนยันลบผู้เล่น"
        cancelText="ยกเลิก"
        icon={<Trash2 className="w-5 h-5 text-rose-400" />}
        warningText="ข้อมูลการเข้าร่วมและสถิติของผู้เล่นนี้จะถูกลบออกจากทัวร์นาเมนต์ถาวร ไม่สามารถกู้คืนได้"
        description="คุณแน่ใจหรือไม่ว่าต้องการลบผู้เล่นคนนี้ออกจากการแข่งขัน?"
      >
        {playerToDelete && (
          <div className="p-3.5 rounded-xl bg-black/50 border border-white/[0.08] flex items-center justify-between gap-3 shadow-inner">
            <div className="flex items-center gap-2.5">
              <span className="font-mono text-xs px-2.5 py-1 rounded-md bg-emerald-950/60 text-emerald-300 border border-emerald-500/30 font-bold">
                🍀 #{playerToDelete.lucky_draw_number ?? "-"}
              </span>
              <span className="font-bold text-base text-white tracking-tight">
                {playerToDelete.name}
              </span>
            </div>
            <NationBadge
              nation={playerToDelete.nation}
              deckBoss={playerToDelete.deck_boss}
              format={tournament?.format}
              size="sm"
            />
          </div>
        )}
      </ConfirmModal>

      {/* Modal: ยืนยันดรอป / นำผู้เล่นกลับเข้าแข่ง */}
      <ConfirmModal
        isOpen={!!playerToToggleDrop}
        onClose={() => !isTogglingDrop && setPlayerToToggleDrop(null)}
        onConfirm={handleConfirmToggleDropPlayer}
        isLoading={isTogglingDrop}
        variant={playerToToggleDrop?.is_dropped ? "success" : "warning"}
        title={
          playerToToggleDrop?.is_dropped
            ? "ยืนยันนำผู้เล่นกลับเข้าแข่ง"
            : "ยืนยันการดรอปผู้เล่น (ออกจากการแข่ง)"
        }
        confirmText={
          playerToToggleDrop?.is_dropped
            ? "นำกลับเข้าแข่ง"
            : "ยืนยันดรอปผู้เล่น"
        }
        cancelText="ยกเลิก"
        icon={
          playerToToggleDrop?.is_dropped ? (
            <UserCheck className="w-5 h-5 text-emerald-400" />
          ) : (
            <UserX className="w-5 h-5 text-amber-400" />
          )
        }
        warningText={
          playerToToggleDrop?.is_dropped
            ? "ผู้เล่นจะถูกนำมาร่วมจับคู่แข่งขันในรอบถัดไปตามปกติ"
            : pendingMatchForDrop
              ? `⚠️ ผู้เล่นมีแมตช์ที่กำลังแข่งขันในรอบปัจจุบัน (โต๊ะที่ ${pendingMatchForDrop.table_number}) ระบบจะปรับให้คู่แข่งชนะโดยอัตโนมัติ เพื่อไม่ให้ค้างผลการแข่งขันในรอบนี้`
              : "ผู้เล่นจะไม่ถูกนำมาร่วมจับคู่แข่งขันในรอบถัดไป แต่คะแนนในรอบที่ผ่านมาจะยังคงถูกบันทึกไว้"
        }
        description={
          <span>
            คุณแน่ใจหรือไม่ว่าต้องการ
            {playerToToggleDrop?.is_dropped
              ? "นำผู้เล่นกลับเข้าสู่การแข่งขัน"
              : "ตั้งค่าให้ผู้เล่นออกจากการแข่งขัน"}
            ?
          </span>
        }
      >
        {playerToToggleDrop && (
          <div className="p-3.5 rounded-xl bg-black/50 border border-white/[0.08] flex items-center justify-between gap-3 shadow-inner">
            <div className="flex items-center gap-2.5">
              <span className="font-mono text-xs px-2.5 py-1 rounded-md bg-emerald-950/60 text-emerald-300 border border-emerald-500/30 font-bold">
                🍀 #{playerToToggleDrop.lucky_draw_number ?? "-"}
              </span>
              <span className="font-bold text-base text-white tracking-tight">
                {playerToToggleDrop.name}
              </span>
            </div>
            <NationBadge
              nation={playerToToggleDrop.nation}
              deckBoss={playerToToggleDrop.deck_boss}
              format={tournament?.format}
              size="sm"
            />
          </div>
        )}
      </ConfirmModal>

      {/* Modal: ยืนยันย้อนกลับไปสถานะรับสมัคร (ยกเลิก Pairing รอบ 1) */}
      <ConfirmModal
        isOpen={isResetRound1ModalOpen}
        onClose={() => !isResettingRound1 && setIsResetRound1ModalOpen(false)}
        onConfirm={handleConfirmResetRound1}
        isLoading={isResettingRound1}
        variant="danger"
        title="ยกเลิกการจับคู่รอบที่ 1 และย้อนกลับไปรับสมัคร?"
        confirmText="ยืนยันย้อนกลับและลบ Pairing"
        cancelText="ยกเลิก"
        icon={<RotateCcw className="w-5 h-5 text-rose-400" />}
        warningText="การจับคู่รอบที่ 1 รวมถึงผลการแข่งขันทั้งหมดในรอบนี้จะถูกลบออกถาวร และสถานะการแข่งขันจะกลับไปเป็น 'เปิดรับสมัคร' เพื่อให้สามารถเพิ่ม ลบ หรือแก้ไขรายชื่อผู้เข้าแข่งขันได้ใหม่"
        description="คุณแน่ใจหรือไม่ว่าต้องการยกเลิกการจับคู่รอบที่ 1 เพื่อกลับไปสู่ขั้นตอนการรับสมัครผู้เข้าแข่งขัน?"
      >
        <div className="p-3.5 rounded-xl bg-black/50 border border-white/[0.08] text-xs text-gray-300 space-y-2.5 shadow-inner">
          <div className="flex items-center justify-between">
            <span className="text-gray-400">คู่แข่งขันรอบที่ 1 ที่จะถูกลบ:</span>
            <span className="font-bold text-white font-mono text-sm">
              {matches.filter((m) => m.round_number === 1).length} คู่
            </span>
          </div>
          {matches.some(
            (m) =>
              m.round_number === 1 &&
              m.status === "completed" &&
              !m.is_bye,
          ) && (
            <div className="text-rose-300 bg-rose-950/40 p-2.5 rounded-lg border border-rose-500/30 flex items-center gap-2 font-medium">
              <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
              <span>
                มีการบันทึกผลไปแล้ว{" "}
                {
                  matches.filter(
                    (m) =>
                      m.round_number === 1 &&
                      m.status === "completed" &&
                      !m.is_bye,
                  ).length
                }{" "}
                โต๊ะ ข้อมูลผลการแข่งขันจะถูกลบออกทั้งหมด
              </span>
            </div>
          )}
        </div>
      </ConfirmModal>

      {/* Modal ยืนยันลบการแข่งขัน */}
      <ConfirmModal
        isOpen={isDeleteModalOpen}
        onClose={() => !isDeletingTournament && setIsDeleteModalOpen(false)}
        onConfirm={handleDeleteTournament}
        isLoading={isDeletingTournament}
        variant="danger"
        title="ยืนยันการลบการแข่งขัน?"
        confirmText="ยืนยันลบการแข่งขัน"
        cancelText="ยกเลิก"
        icon={<Trash2 className="w-6 h-6 text-rose-400" />}
        warningText="⚠️ ข้อมูลผู้เข้าแข่งขัน รอบการแข่ง และผลการแข่งขันทั้งหมดจะถูกลบถาวรและไม่สามารถกู้คืนได้"
        description={
          <>
            คุณแน่ใจหรือไม่ว่าต้องการลบการแข่งขัน{" "}
            <span className="font-bold text-rose-300">
              "{tournament.name}"
            </span>
            ?
          </>
        }
      />
      {/* Modal จัดการฐานข้อมูลแวนการ์ดหลัก */}
      <BossManagerModal
        isOpen={isBossManagerOpen}
        onClose={() => setIsBossManagerOpen(false)}
        nations={nations}
        bosses={bosses}
        onRefresh={() => fetchBossesAndNations(true)}
      />
      {/* Modal แก้ไขข้อมูลการแข่งขัน */}
      <EditTournamentModal
        isOpen={isEditTournamentOpen}
        onClose={() => setIsEditTournamentOpen(false)}
        tournament={tournament}
        currentPlayersCount={players.length}
        onSaved={(updated) => {
          setTournament(updated);
        }}
      />
      {/* Modal แชร์การแข่งขัน */}
      {tournament && (
        <ShareTournamentModal
          isOpen={isShareModalOpen}
          onClose={() => setIsShareModalOpen(false)}
          tournament={tournament}
          isAdmin={true}
        />
      )}
    </div>
  );
};
