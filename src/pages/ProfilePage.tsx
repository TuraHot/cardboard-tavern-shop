import React, { useEffect, useState } from "react";
import { Link, Navigate } from "react-router-dom";
import {
  User,
  Phone,
  Save,
  Loader2,
  Trophy,
  Clock,
  CheckCircle2,
  ExternalLink,
  KeyRound,
  Lock,
  MailCheck,
  X,
} from "lucide-react";
import { supabase } from "../lib/supabase";
import { useAuth } from "../contexts/AuthContext";
import { useToast } from "../contexts/ToastContext";
import { useEscapeKey } from "../hooks/useEscapeKey";
import { getErrorMessage } from "../utils/errors";
import { formatEventDate } from "../utils/tournaments";
import {
  calculateStandings,
  getOfficialMatchesForStandings,
} from "../utils/tiebreaker";
import { ensureNationsLoaded } from "../utils/nations";
import { ensureBossesLoaded } from "../utils/bosses";
import { Navbar } from "../components/Navbar";
import { Footer } from "../components/Footer";
import { PageLoader } from "../components/PageLoader";
import { NationBadge } from "../components/NationBadge";
import type { Match, Player, Tournament } from "../types";

interface PlayerHistoryRow extends Player {
  tournaments: Pick<
    Tournament,
    "id" | "name" | "format" | "status" | "current_round" | "event_date" | "created_at"
  > | null;
}

interface PlayerRankSummary {
  rank: number;
  totalPlayers: number;
}

export const ProfilePage: React.FC = () => {
  const {
    user,
    profile,
    isAdmin,
    loading: authLoading,
    updateProfile,
    sendPasswordResetEmail,
  } = useAuth();
  const toast = useToast();

  const [username, setUsername] = useState("");
  const [phone, setPhone] = useState("");
  const [saving, setSaving] = useState(false);

  const [isResetModalOpen, setIsResetModalOpen] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [resetError, setResetError] = useState<string | null>(null);
  const [sendingReset, setSendingReset] = useState(false);
  const [resetEmailSent, setResetEmailSent] = useState(false);

  useEscapeKey(isResetModalOpen && !sendingReset, () =>
    setIsResetModalOpen(false),
  );

  const [history, setHistory] = useState<PlayerHistoryRow[]>([]);
  const [ranksByPlayerId, setRanksByPlayerId] = useState<
    Record<string, PlayerRankSummary>
  >({});
  const [loadingHistory, setLoadingHistory] = useState(true);

  useEffect(() => {
    if (profile) {
      setUsername(profile.username || "");
      setPhone(profile.phone || "");
    } else if (user) {
      const metaName =
        (user.user_metadata?.username as string | undefined) || "";
      setUsername(metaName || user.email?.split("@")[0] || "");
    }
  }, [profile, user]);

  useEffect(() => {
    if (!user || isAdmin) return;
    let active = true;

    const loadHistory = async () => {
      setLoadingHistory(true);
      try {
        const [historyRes] = await Promise.all([
          supabase
            .from("players")
            .select(
              "*, tournaments(id, name, format, status, current_round, event_date, created_at)",
            )
            .eq("user_id", user.id)
            .order("created_at", { ascending: false }),
          ensureNationsLoaded(),
          ensureBossesLoaded(),
        ]);

        if (historyRes.error || !active) return;
        const rows = (historyRes.data || []) as PlayerHistoryRow[];
        setHistory(rows);

        const rankedTournamentIds = Array.from(
          new Set(
            rows
              .filter(
                (r) =>
                  (r.registration_status ?? "approved") === "approved" &&
                  r.tournaments &&
                  (r.tournaments.status === "ongoing" ||
                    r.tournaments.status === "completed"),
              )
              .map((r) => r.tournament_id),
          ),
        );

        if (rankedTournamentIds.length === 0) {
          if (active) setRanksByPlayerId({});
          return;
        }

        const [allPlayersRes, allMatchesRes] = await Promise.all([
          supabase
            .from("players")
            .select("*")
            .in("tournament_id", rankedTournamentIds),
          supabase
            .from("matches")
            .select("*")
            .in("tournament_id", rankedTournamentIds),
        ]);

        if (!active || allPlayersRes.error || allMatchesRes.error) return;

        const playersByTournament = new Map<string, Player[]>();
        for (const p of (allPlayersRes.data || []) as Player[]) {
          if ((p.registration_status ?? "approved") !== "approved") continue;
          const list = playersByTournament.get(p.tournament_id) || [];
          list.push(p);
          playersByTournament.set(p.tournament_id, list);
        }

        const matchesByTournament = new Map<string, Match[]>();
        for (const m of (allMatchesRes.data || []) as Match[]) {
          const list = matchesByTournament.get(m.tournament_id) || [];
          list.push(m);
          matchesByTournament.set(m.tournament_id, list);
        }

        const computedRanks: Record<string, PlayerRankSummary> = {};
        for (const row of rows) {
          const tourney = row.tournaments;
          if (
            !tourney ||
            (row.registration_status ?? "approved") !== "approved" ||
            (tourney.status !== "ongoing" && tourney.status !== "completed")
          ) {
            continue;
          }

          const tPlayers = playersByTournament.get(row.tournament_id) || [];
          const tMatches = matchesByTournament.get(row.tournament_id) || [];
          if (tPlayers.length === 0) continue;

          const officialMatches = getOfficialMatchesForStandings(
            tourney,
            tMatches,
          );
          if (tourney.status === "ongoing" && officialMatches.length === 0) {
            continue;
          }

          const standings = calculateStandings(tPlayers, officialMatches);
          const myStanding = standings.find((s) => s.player.id === row.id);
          if (myStanding) {
            computedRanks[row.id] = {
              rank: myStanding.rank,
              totalPlayers: standings.length,
            };
          }
        }

        if (active) {
          setRanksByPlayerId(computedRanks);
        }
      } catch (err) {
        console.error("Failed to fetch player history:", err);
      } finally {
        if (active) setLoadingHistory(false);
      }
    };

    loadHistory();
    return () => {
      active = false;
    };
  }, [user, isAdmin]);

  if (authLoading) {
    return <PageLoader message="กำลังโหลดโปรไฟล์..." />;
  }

  if (!user) {
    return <Navigate to="/login?redirect=/profile" replace />;
  }

  if (isAdmin) {
    return <Navigate to="/" replace />;
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;

    const cleanUsername = username.trim();
    if (cleanUsername.length < 2 || cleanUsername.length > 30) {
      toast.warning("ชื่อผู้เล่น (Username) ต้องมีความยาว 2–30 ตัวอักษร");
      return;
    }

    setSaving(true);
    try {
      await updateProfile({
        username: cleanUsername,
        phone: phone.trim() || null,
      });
      toast.success("บันทึกข้อมูลโปรไฟล์เรียบร้อยแล้ว");
    } catch (err: unknown) {
      toast.error("ไม่สามารถบันทึกโปรไฟล์ได้: " + getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const openResetPasswordModal = () => {
    setCurrentPassword("");
    setResetError(null);
    setResetEmailSent(false);
    setIsResetModalOpen(true);
  };

  const handleRequestPasswordReset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (sendingReset || !user.email) return;
    setResetError(null);

    if (!currentPassword) {
      setResetError("กรุณากรอกรหัสผ่านเดิมเพื่อยืนยันตัวตน");
      return;
    }

    setSendingReset(true);
    try {
      const { error: verifyErr } = await supabase.auth.signInWithPassword({
        email: user.email,
        password: currentPassword,
      });

      if (verifyErr) {
        if (verifyErr.message === "Invalid login credentials") {
          setResetError("รหัสผ่านเดิมไม่ถูกต้อง กรุณาลองใหม่อีกครั้ง");
        } else {
          setResetError(getErrorMessage(verifyErr, "ไม่สามารถยืนยันรหัสผ่านเดิมได้"));
        }
        return;
      }

      await sendPasswordResetEmail(user.email);
      setCurrentPassword("");
      setResetEmailSent(true);
      toast.success("ส่งลิงก์รีเซ็ตรหัสผ่านไปยังอีเมลของคุณแล้ว");
    } catch (err: unknown) {
      setResetError(
        getErrorMessage(err, "ไม่สามารถส่งอีเมลรีเซ็ตรหัสผ่านได้ กรุณาลองใหม่"),
      );
    } finally {
      setSendingReset(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#07090e] text-gray-100 flex flex-col">
      <Navbar />

      <main className="max-w-4xl mx-auto px-4 sm:px-6 py-8 flex-1 w-full space-y-6">
        <div className="rounded-3xl bg-[#0e1422] border border-white/[0.1] p-6 sm:p-7 shadow-xl sleeve-frame">
          <div className="flex items-center gap-3 mb-5">
            <div className="w-11 h-11 rounded-2xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-300">
              <User className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-xl font-black text-white">โปรไฟล์ผู้เล่น</h1>
              <p className="text-xs text-gray-400 font-mono">{user.email}</p>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-gray-300 mb-1.5">
                  ชื่อผู้เล่น{" "}
                  <span className="text-amber-400">*</span>
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-gray-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    required
                    minLength={2}
                    maxLength={30}
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="ชื่อที่ใช้เป็นค่าเริ่มต้นตอนสมัครแข่ง"
                    className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-[#070a12] border border-white/10 text-white text-sm focus:outline-none focus:border-amber-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-300 mb-1.5">
                  เบอร์โทรศัพท์{" "}
                  <span className="text-gray-500 font-normal">(ไม่บังคับ)</span>
                </label>
                <div className="relative">
                  <Phone className="w-4 h-4 text-gray-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="08x-xxx-xxxx"
                    className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-[#070a12] border border-white/10 text-white text-sm focus:outline-none focus:border-amber-500"
                  />
                </div>
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-gray-950 font-black text-xs sm:text-sm flex items-center gap-2 shadow-md transition-all active:scale-95 disabled:opacity-50"
              >
                {saving ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Save className="w-4 h-4" />
                )}
                <span>{saving ? "กำลังบันทึก..." : "บันทึกโปรไฟล์"}</span>
              </button>
            </div>
          </form>
        </div>

        <div className="rounded-3xl bg-[#0e1422] border border-white/[0.1] p-6 sm:p-7 shadow-xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-300 shrink-0">
              <KeyRound className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-bold text-white">
                ความปลอดภัยและรหัสผ่าน
              </h2>
              <p className="text-xs text-gray-400">
                ยืนยันรหัสผ่านเดิมเพื่อรับลิงก์รีเซ็ตรหัสผ่านใหม่ทางอีเมล
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={openResetPasswordModal}
            className="px-4 py-2.5 rounded-xl bg-white/[0.08] hover:bg-white/15 border border-white/15 text-white font-bold text-xs sm:text-sm inline-flex items-center justify-center gap-2 transition-all active:scale-95 shrink-0 cursor-pointer"
          >
            <KeyRound className="w-4 h-4 text-amber-400" />
            <span>เปลี่ยนรหัสผ่าน</span>
          </button>
        </div>

        <div className="rounded-3xl bg-[#0e1422] border border-white/[0.1] p-6 sm:p-7 shadow-xl">
          <div className="flex items-center gap-2.5 mb-4">
            <Trophy className="w-5 h-5 text-amber-400" />
            <h2 className="text-lg font-bold text-white">
              ประวัติการสมัครและการแข่งขันของฉัน
            </h2>
          </div>

          {loadingHistory ? (
            <div className="py-10 text-center text-xs text-gray-400">
              กำลังโหลดประวัติการแข่งขัน...
            </div>
          ) : history.length === 0 ? (
            <div className="py-10 text-center text-xs text-gray-500 border border-white/[0.06] rounded-2xl bg-[#070a12]/60">
              ยังไม่มีประวัติการสมัครแข่งขัน
              <div className="mt-3">
                <Link
                  to="/"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-500/15 text-amber-300 border border-amber-500/30 hover:bg-amber-500/25 font-semibold transition-colors"
                >
                  ดูรายการแข่งขันทั้งหมด
                </Link>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              {history.map((item) => {
                const isPending = item.registration_status === "pending";
                const tourney = item.tournaments;
                const rankInfo = ranksByPlayerId[item.id];
                const rankBadgeClass =
                  rankInfo?.rank === 1
                    ? "bg-amber-500/20 text-amber-300 border-amber-400/40"
                    : rankInfo?.rank === 2
                      ? "bg-slate-400/20 text-slate-200 border-slate-400/40"
                      : rankInfo?.rank === 3
                        ? "bg-orange-500/20 text-orange-300 border-orange-400/40"
                        : "bg-emerald-500/15 text-emerald-300 border-emerald-500/30";

                return (
                  <Link
                    key={item.id}
                    to={`/tournament/${item.tournament_id}`}
                    className="block p-4 rounded-2xl bg-[#070a12]/80 border border-white/[0.08] hover:border-amber-500/40 transition-all"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="space-y-1.5 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-bold text-sm text-white truncate">
                            {tourney?.name || "รายการแข่งขัน"}
                          </span>
                          {tourney?.format && (
                            <span className="text-[10px] px-2 py-0.5 rounded bg-amber-500/10 text-amber-300 border border-amber-500/20 font-mono">
                              {tourney.format}
                            </span>
                          )}
                          {isPending ? (
                            <span className="inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-300 border border-amber-500/30 font-semibold">
                              <Clock className="w-3 h-3" />
                              รออนุมัติจากแอดมิน
                            </span>
                          ) : rankInfo ? (
                            <span
                              className={`inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full border font-bold ${rankBadgeClass}`}
                            >
                              <Trophy className="w-3 h-3" />
                              อันดับที่ {rankInfo.rank}
                              {tourney?.status === "ongoing" && " (กำลังแข่ง)"}
                            </span>
                          ) : tourney?.status === "ongoing" ? (
                            <span className="inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full bg-sky-500/15 text-sky-300 border border-sky-500/30 font-semibold">
                              <Clock className="w-3 h-3" />
                              กำลังแข่งขัน
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 font-semibold">
                              <CheckCircle2 className="w-3 h-3" />
                              อนุมัติแล้ว · รอเริ่มการแข่งขัน
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-3 flex-wrap text-xs text-gray-400">
                          <span>ชื่อแข่ง: {item.name}</span>
                          {tourney && (
                            <span>
                              📅{" "}
                              {formatEventDate(
                                tourney.event_date || tourney.created_at,
                              )}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-3 shrink-0">
                        <NationBadge
                          nation={item.nation}
                          deckBoss={item.deck_boss}
                          format={tourney?.format}
                          size="sm"
                        />
                        <ExternalLink className="w-4 h-4 text-gray-500" />
                      </div>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </div>
      </main>

      <Footer />

      {/* Modal: ยืนยันรหัสผ่านเดิมเพื่อส่งอีเมลรีเซ็ตรหัสผ่าน */}
      {isResetModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
          onClick={() => !sendingReset && setIsResetModalOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="ยืนยันรหัสผ่านเดิมเพื่อรีเซ็ตรหัสผ่าน"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-3xl bg-[#0e1422] border border-white/15 shadow-[0_25px_60px_-15px_rgba(0,0,0,0.95)] overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-white/[0.08] bg-[#0a0f1a] flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-300">
                  <KeyRound className="w-4 h-4" />
                </div>
                <h3 className="text-sm sm:text-base font-bold text-white">
                  เปลี่ยนรหัสผ่าน
                </h3>
              </div>
              <button
                type="button"
                disabled={sendingReset}
                onClick={() => setIsResetModalOpen(false)}
                aria-label="ปิดหน้าต่าง"
                className="p-1.5 rounded-lg text-gray-400 hover:text-white hover:bg-white/10 transition-colors disabled:opacity-50 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 sm:p-6">
              {resetEmailSent ? (
                <div className="text-center space-y-4">
                  <div className="w-12 h-12 mx-auto rounded-2xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-300">
                    <MailCheck className="w-6 h-6" />
                  </div>
                  <div className="space-y-1.5">
                    <h4 className="text-base font-bold text-white">
                      ส่งลิงก์รีเซ็ตรหัสผ่านแล้ว
                    </h4>
                    <p className="text-xs sm:text-sm text-gray-300 leading-relaxed">
                      ระบบได้ส่งลิงก์สำหรับตั้งรหัสผ่านใหม่ไปยัง{" "}
                      <span className="font-mono font-bold text-amber-300">
                        {user.email}
                      </span>{" "}
                      เรียบร้อยแล้ว
                    </p>
                    <p className="text-[11px] text-gray-400">
                      กรุณาเปิดอีเมล (หรือตรวจสอบโฟลเดอร์ Spam / Junk) และคลิกลิงก์เพื่อตั้งรหัสผ่านใหม่ เมื่อเปลี่ยนสำเร็จระบบจะให้ออกจากระบบเพื่อเข้าสู่ระบบด้วยรหัสผ่านใหม่
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsResetModalOpen(false)}
                    className="w-full py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-gray-950 font-black text-sm transition-all cursor-pointer"
                  >
                    เข้าใจแล้ว
                  </button>
                </div>
              ) : (
                <form onSubmit={handleRequestPasswordReset} className="space-y-4">
                  <p className="text-xs sm:text-sm text-gray-300 leading-relaxed">
                    กรุณากรอกรหัสผ่านเดิมของคุณเพื่อยืนยันตัวตน ระบบจะส่งลิงก์รีเซ็ตรหัสผ่านไปยังอีเมล{" "}
                    <span className="font-mono text-amber-300">{user.email}</span>
                  </p>

                  <div>
                    <label className="block text-xs font-semibold text-gray-200 mb-1.5">
                      รหัสผ่านเดิม <span className="text-amber-400">*</span>
                    </label>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-gray-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="password"
                        required
                        autoFocus
                        disabled={sendingReset}
                        autoComplete="current-password"
                        value={currentPassword}
                        onChange={(e) => setCurrentPassword(e.target.value)}
                        placeholder="กรอกรหัสผ่านปัจจุบันของคุณ"
                        className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-[#070a12] border border-white/10 text-white text-sm focus:outline-none focus:border-amber-500 disabled:opacity-60"
                      />
                    </div>
                  </div>

                  {resetError && (
                    <div className="p-3 rounded-xl bg-rose-950/40 border border-rose-500/30 text-rose-200 text-xs">
                      {resetError}
                    </div>
                  )}

                  <div className="flex items-center justify-end gap-2 pt-1">
                    <button
                      type="button"
                      disabled={sendingReset}
                      onClick={() => setIsResetModalOpen(false)}
                      className="px-4 py-2 rounded-xl bg-white/[0.06] hover:bg-white/10 text-gray-300 text-xs sm:text-sm font-semibold transition-colors disabled:opacity-50 cursor-pointer"
                    >
                      ยกเลิก
                    </button>
                    <button
                      type="submit"
                      disabled={sendingReset}
                      className="px-4 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-gray-950 font-black text-xs sm:text-sm flex items-center gap-1.5 shadow-md transition-all disabled:opacity-50 cursor-pointer"
                    >
                      {sendingReset ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <KeyRound className="w-4 h-4" />
                      )}
                      <span>
                        {sendingReset
                          ? "กำลังตรวจสอบ..."
                          : "ยืนยันและส่งอีเมลรีเซ็ต"}
                      </span>
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
