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
} from "lucide-react";
import { supabase } from "../lib/supabase";
import { useAuth } from "../contexts/AuthContext";
import { useToast } from "../contexts/ToastContext";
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
    updatePassword,
  } = useAuth();
  const toast = useToast();

  const [username, setUsername] = useState("");
  const [phone, setPhone] = useState("");
  const [saving, setSaving] = useState(false);

  const [newPassword, setNewPassword] = useState("");
  const [confirmNewPassword, setConfirmNewPassword] = useState("");
  const [savingPassword, setSavingPassword] = useState(false);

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

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (savingPassword) return;

    if (newPassword.length < 6) {
      toast.warning("รหัสผ่านใหม่ต้องมีอย่างน้อย 6 ตัวอักษร");
      return;
    }
    if (newPassword !== confirmNewPassword) {
      toast.warning("รหัสผ่านใหม่และยืนยันรหัสผ่านไม่ตรงกัน");
      return;
    }

    setSavingPassword(true);
    try {
      await updatePassword(newPassword);
      setNewPassword("");
      setConfirmNewPassword("");
      toast.success("เปลี่ยนรหัสผ่านเรียบร้อยแล้ว");
    } catch (err: unknown) {
      const msg = getErrorMessage(err, "ไม่สามารถเปลี่ยนรหัสผ่านได้");
      if (msg.toLowerCase().includes("different from the old password")) {
        toast.warning("รหัสผ่านใหม่ต้องไม่ซ้ำกับรหัสผ่านเดิม");
      } else {
        toast.error("ไม่สามารถเปลี่ยนรหัสผ่านได้: " + msg);
      }
    } finally {
      setSavingPassword(false);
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

        <div className="rounded-3xl bg-[#0e1422] border border-white/[0.1] p-6 sm:p-7 shadow-xl">
          <div className="flex items-center gap-2.5 mb-4">
            <KeyRound className="w-5 h-5 text-amber-400" />
            <div>
              <h2 className="text-lg font-bold text-white">เปลี่ยนรหัสผ่าน</h2>
              <p className="text-xs text-gray-400">
                ตั้งรหัสผ่านใหม่สำหรับบัญชีของคุณ (อย่างน้อย 6 ตัวอักษร)
              </p>
            </div>
          </div>

          <form onSubmit={handlePasswordSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-gray-300 mb-1.5">
                  รหัสผ่านใหม่ <span className="text-amber-400">*</span>
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-gray-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="password"
                    required
                    minLength={6}
                    autoComplete="new-password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="อย่างน้อย 6 ตัวอักษร"
                    className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-[#070a12] border border-white/10 text-white text-sm focus:outline-none focus:border-amber-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-300 mb-1.5">
                  ยืนยันรหัสผ่านใหม่ <span className="text-amber-400">*</span>
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-gray-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="password"
                    required
                    minLength={6}
                    autoComplete="new-password"
                    value={confirmNewPassword}
                    onChange={(e) => setConfirmNewPassword(e.target.value)}
                    placeholder="กรอกรหัสผ่านใหม่อีกครั้ง"
                    className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-[#070a12] border border-white/10 text-white text-sm focus:outline-none focus:border-amber-500"
                  />
                </div>
              </div>
            </div>

            <div className="flex justify-end pt-1">
              <button
                type="submit"
                disabled={savingPassword}
                className="px-5 py-2.5 rounded-xl bg-white/[0.08] hover:bg-white/15 border border-white/15 text-white font-bold text-xs sm:text-sm flex items-center gap-2 transition-all active:scale-95 disabled:opacity-50 cursor-pointer"
              >
                {savingPassword ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <KeyRound className="w-4 h-4 text-amber-400" />
                )}
                <span>
                  {savingPassword ? "กำลังเปลี่ยนรหัสผ่าน..." : "บันทึกรหัสผ่านใหม่"}
                </span>
              </button>
            </div>
          </form>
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
    </div>
  );
};
