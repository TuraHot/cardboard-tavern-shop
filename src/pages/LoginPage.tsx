import React, { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  Shield,
  Loader2,
  LogIn,
  UserPlus,
  Mail,
  Lock,
  Clock,
  X,
  User,
  MailCheck,
  RefreshCw,
  KeyRound,
  ArrowLeft,
} from "lucide-react";
import { Navbar } from "../components/Navbar";
import { Footer } from "../components/Footer";
import { useAuth, IDLE_TIMEOUT_MS } from "../contexts/AuthContext";
import { useToast } from "../contexts/ToastContext";
import { getErrorMessage } from "../utils/errors";

export const LoginPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const toast = useToast();
  const {
    signIn,
    signUp,
    resendConfirmationEmail,
    sendPasswordResetEmail,
    user,
    isPasswordRecovery,
    logoutReason,
    clearLogoutReason,
  } = useAuth();

  const modeParam = searchParams.get("mode");
  const initialMode: "login" | "register" | "forgot" =
    modeParam === "register"
      ? "register"
      : modeParam === "forgot"
        ? "forgot"
        : "login";
  const [authMode, setAuthMode] = useState<"login" | "register" | "forgot">(
    initialMode,
  );

  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [pendingVerifyEmail, setPendingVerifyEmail] = useState<string | null>(
    null,
  );
  const [pendingResetEmail, setPendingResetEmail] = useState<string | null>(
    null,
  );
  const [unconfirmedEmail, setUnconfirmedEmail] = useState<string | null>(null);
  const [resendingEmail, setResendingEmail] = useState(false);

  // Redirect once signed in (supports both players and admins)
  useEffect(() => {
    if (user) {
      if (isPasswordRecovery) {
        navigate("/reset-password", { replace: true });
        return;
      }
      const redirect = searchParams.get("redirect");
      const safeRedirect =
        redirect && redirect.startsWith("/") && !redirect.startsWith("//")
          ? redirect
          : "/";
      navigate(safeRedirect, { replace: true });
    }
  }, [user, isPasswordRecovery, navigate, searchParams]);

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setError(null);
    setUnconfirmedEmail(null);
    setSubmitting(true);
    try {
      await signIn(email.trim(), password, rememberMe);
    } catch (err: unknown) {
      const msg = getErrorMessage(err, "เข้าสู่ระบบไม่สำเร็จ");
      if (msg === "Invalid login credentials") {
        setError("อีเมลหรือรหัสผ่านไม่ถูกต้อง");
      } else if (msg.toLowerCase().includes("email not confirmed")) {
        setError(
          "กรุณายืนยันอีเมลผ่านลิงก์ที่ส่งไปในกล่องจดหมายก่อนเข้าสู่ระบบ",
        );
        setUnconfirmedEmail(email.trim());
      } else {
        setError(msg);
      }
      setSubmitting(false);
    }
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setError(null);

    const cleanUsername = username.trim();
    if (cleanUsername.length < 2 || cleanUsername.length > 30) {
      setError("กรุณาระบุชื่อผู้เล่น (Username) ความยาว 2–30 ตัวอักษร");
      return;
    }
    if (password.length < 6) {
      setError("รหัสผ่านต้องมีอย่างน้อย 6 ตัวอักษร");
      return;
    }
    if (password !== confirmPassword) {
      setError("รหัสผ่านและยืนยันรหัสผ่านไม่ตรงกัน");
      return;
    }

    setSubmitting(true);
    try {
      const { needsEmailConfirmation } = await signUp(
        email.trim(),
        password,
        cleanUsername,
      );
      if (needsEmailConfirmation) {
        setPendingVerifyEmail(email.trim());
      }
    } catch (err: unknown) {
      const msg = getErrorMessage(err, "สมัครสมาชิกไม่สำเร็จ");
      if (msg.toLowerCase().includes("already registered")) {
        setError("อีเมลนี้ถูกใช้งานแล้ว กรุณาเข้าสู่ระบบ");
      } else {
        setError(msg);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleForgotSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setError(null);

    const cleanEmail = email.trim();
    if (!cleanEmail) {
      setError("กรุณากรอกอีเมลที่ใช้สมัครสมาชิก");
      return;
    }

    setSubmitting(true);
    try {
      await sendPasswordResetEmail(cleanEmail);
      setPendingResetEmail(cleanEmail);
    } catch (err: unknown) {
      setError(
        getErrorMessage(err, "ไม่สามารถส่งลิงก์รีเซ็ตรหัสผ่านได้ กรุณาลองใหม่"),
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleResendResetEmail = async (targetEmail: string) => {
    if (!targetEmail || resendingEmail) return;
    setResendingEmail(true);
    try {
      await sendPasswordResetEmail(targetEmail);
      toast.success(
        "ส่งลิงก์รีเซ็ตรหัสผ่านใหม่แล้ว กรุณาตรวจสอบกล่องจดหมายหรือ Junk/Spam",
      );
    } catch (err: unknown) {
      toast.error("ไม่สามารถส่งอีเมลซ้ำได้: " + getErrorMessage(err));
    } finally {
      setResendingEmail(false);
    }
  };

  const handleResendEmail = async (targetEmail: string) => {
    if (!targetEmail || resendingEmail) return;
    setResendingEmail(true);
    try {
      await resendConfirmationEmail(targetEmail);
      toast.success("ส่งอีเมลยืนยันใหม่แล้ว กรุณาตรวจสอบกล่องจดหมายหรือ Junk/Spam");
    } catch (err: unknown) {
      toast.error("ไม่สามารถส่งอีเมลซ้ำได้: " + getErrorMessage(err));
    } finally {
      setResendingEmail(false);
    }
  };

  if (pendingResetEmail) {
    return (
      <div className="min-h-screen bg-[#07090e] text-gray-100 flex flex-col">
        <Navbar />
        <main className="flex-1 flex items-center justify-center px-4 py-12">
          <div className="w-full max-w-md rounded-3xl bg-[#0e1422] border border-amber-500/25 shadow-[0_25px_60px_-15px_rgba(0,0,0,0.9)] p-7 sm:p-8 text-center space-y-5">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-300 shadow-[0_0_25px_rgba(245,158,11,0.2)]">
              <MailCheck className="w-7 h-7" />
            </div>

            <div>
              <h1 className="text-xl font-black text-white mb-2">
                ส่งลิงก์รีเซ็ตรหัสผ่านแล้ว
              </h1>
              <p className="text-xs sm:text-sm text-gray-300 leading-relaxed">
                เราได้ส่งลิงก์สำหรับตั้งรหัสผ่านใหม่ไปยัง{" "}
                <span className="font-mono font-bold text-amber-300">
                  {pendingResetEmail}
                </span>
                <br />
                กรุณาเปิดอีเมลและคลิกลิงก์เพื่อกำหนดรหัสผ่านใหม่
              </p>
            </div>

            <div className="p-3 rounded-xl bg-white/[0.03] border border-white/[0.06] text-[11px] text-gray-400">
              หากไม่พบอีเมลใน Inbox ลองตรวจสอบในโฟลเดอร์ Spam / Junk
            </div>

            <div className="space-y-2.5 pt-1">
              <button
                type="button"
                disabled={resendingEmail}
                onClick={() => handleResendResetEmail(pendingResetEmail)}
                className="w-full py-2.5 rounded-xl bg-white/[0.06] hover:bg-white/10 border border-white/10 text-gray-200 text-xs font-semibold flex items-center justify-center gap-2 transition-colors disabled:opacity-50 cursor-pointer"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 text-amber-400 ${resendingEmail ? "animate-spin" : ""}`}
                />
                <span>
                  {resendingEmail ? "กำลังส่ง..." : "ส่งลิงก์รีเซ็ตอีกครั้ง"}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setPendingResetEmail(null);
                  setAuthMode("login");
                  setPassword("");
                  setError(null);
                }}
                className="w-full py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-gray-950 font-black text-sm shadow-md transition-all active:scale-95 cursor-pointer"
              >
                กลับไปหน้าเข้าสู่ระบบ
              </button>
            </div>
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  if (pendingVerifyEmail) {
    return (
      <div className="min-h-screen bg-[#07090e] text-gray-100 flex flex-col">
        <Navbar />
        <main className="flex-1 flex items-center justify-center px-4 py-12">
          <div className="w-full max-w-md rounded-3xl bg-[#0e1422] border border-emerald-500/25 shadow-[0_25px_60px_-15px_rgba(0,0,0,0.9)] p-7 sm:p-8 text-center space-y-5">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-300 shadow-[0_0_25px_rgba(16,185,129,0.2)]">
              <MailCheck className="w-7 h-7" />
            </div>

            <div>
              <h1 className="text-xl font-black text-white mb-2">
                กรุณายืนยันอีเมลของคุณ
              </h1>
              <p className="text-xs sm:text-sm text-gray-300 leading-relaxed">
                เราได้ส่งลิงก์ยืนยันตัวตนไปยัง{" "}
                <span className="font-mono font-bold text-amber-300">
                  {pendingVerifyEmail}
                </span>
                <br />
                กรุณาเปิดอีเมลและคลิกลิงก์ยืนยันก่อนกลับมาเข้าสู่ระบบเพื่อสมัครแข่งขัน
              </p>
            </div>

            <div className="p-3 rounded-xl bg-white/[0.03] border border-white/[0.06] text-[11px] text-gray-400">
              หากไม่พบอีเมลใน Inbox ลองตรวจสอบในโฟลเดอร์ Spam / Junk
            </div>

            <div className="space-y-2.5 pt-1">
              <button
                type="button"
                disabled={resendingEmail}
                onClick={() => handleResendEmail(pendingVerifyEmail)}
                className="w-full py-2.5 rounded-xl bg-white/[0.06] hover:bg-white/10 border border-white/10 text-gray-200 text-xs font-semibold flex items-center justify-center gap-2 transition-colors disabled:opacity-50"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 text-amber-400 ${resendingEmail ? "animate-spin" : ""}`}
                />
                <span>
                  {resendingEmail ? "กำลังส่ง..." : "ส่งอีเมลยืนยันอีกครั้ง"}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setPendingVerifyEmail(null);
                  setAuthMode("login");
                  setPassword("");
                  setConfirmPassword("");
                  setError(null);
                }}
                className="w-full py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-gray-950 font-black text-sm shadow-md transition-all active:scale-95"
              >
                ไปหน้าเข้าสู่ระบบ
              </button>
            </div>
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#07090e] text-gray-100 flex flex-col">
      <Navbar />
      <main className="flex-1 flex items-center justify-center px-4 py-12">
        <div className="w-full max-w-md rounded-3xl bg-[#0e1422] border border-white/[0.1] shadow-[0_25px_60px_-15px_rgba(0,0,0,0.9)] p-7 sm:p-8">
          <div className="flex flex-col items-center text-center mb-6">
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-b from-amber-400/20 via-slate-900 to-black border border-amber-500/30 flex items-center justify-center shadow-[0_0_25px_rgba(245,158,11,0.2)] mb-4">
              {authMode === "forgot" ? (
                <KeyRound className="w-7 h-7 text-amber-300" />
              ) : (
                <Shield className="w-7 h-7 text-amber-300" />
              )}
            </div>
            <h1 className="text-2xl font-black text-white tracking-tight">
              {authMode === "login"
                ? "เข้าสู่ระบบ"
                : authMode === "register"
                  ? "สมัครสมาชิก"
                  : "ลืมรหัสผ่าน"}
            </h1>
            <p className="text-xs text-gray-400 mt-1.5">
              {authMode === "login"
                ? "เข้าสู่ระบบเพื่อสมัครแข่งขันและส่งผลการแข่ง Cardboard Tavern"
                : authMode === "register"
                  ? "สร้างบัญชีผู้เล่นใหม่ (ต้องยืนยันอีเมลก่อนเข้าสู่ระบบ)"
                  : "กรอกอีเมลที่ใช้สมัครสมาชิก เพื่อรับลิงก์สำหรับตั้งรหัสผ่านใหม่"}
            </p>
          </div>

          {/* Mode Tabs (hidden in forgot password flow) */}
          {authMode !== "forgot" && (
            <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-[#070a12] border border-white/[0.08] mb-5">
              <button
                type="button"
                disabled={submitting}
                onClick={() => {
                  setAuthMode("login");
                  setError(null);
                }}
                className={`py-2 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
                  authMode === "login"
                    ? "bg-amber-500 text-gray-950 font-black shadow"
                    : "text-gray-400 hover:text-white"
                }`}
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>เข้าสู่ระบบ</span>
              </button>

              <button
                type="button"
                disabled={submitting}
                onClick={() => {
                  setAuthMode("register");
                  setError(null);
                  setUnconfirmedEmail(null);
                }}
                className={`py-2 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
                  authMode === "register"
                    ? "bg-amber-500 text-gray-950 font-black shadow"
                    : "text-gray-400 hover:text-white"
                }`}
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span>สมัครสมาชิก</span>
              </button>
            </div>
          )}

          {logoutReason && (
            <div
              className={`mb-5 p-3.5 rounded-xl border flex items-start gap-3 text-xs leading-relaxed transition-all ${
                logoutReason === "password_changed"
                  ? "bg-emerald-950/40 border-emerald-500/35 text-emerald-200"
                  : logoutReason === "idle_timeout"
                    ? "bg-amber-950/40 border-amber-500/30 text-amber-200"
                    : "bg-slate-900 border-white/15 text-gray-200"
              }`}
            >
              <div className="mt-0.5 shrink-0">
                {logoutReason === "password_changed" ? (
                  <KeyRound className="w-4 h-4 text-emerald-400" />
                ) : logoutReason === "idle_timeout" ? (
                  <Clock className="w-4 h-4 text-amber-400" />
                ) : (
                  <Shield className="w-4 h-4 text-cyan-400" />
                )}
              </div>
              <div className="flex-1">
                {logoutReason === "password_changed" && (
                  <>
                    <p className="font-bold text-emerald-300">
                      เปลี่ยนรหัสผ่านสำเร็จแล้ว
                    </p>
                    <p className="text-[11px] text-emerald-200/80 mt-0.5">
                      ระบบได้ออกจากระบบเพื่อความปลอดภัย กรุณาเข้าสู่ระบบอีกครั้งด้วยรหัสผ่านใหม่
                    </p>
                  </>
                )}
                {logoutReason === "idle_timeout" && (
                  <>
                    <p className="font-bold text-amber-300">
                      ออกจากระบบอัตโนมัติเนื่องจากไม่มีการใช้งาน
                    </p>
                    <p className="text-[11px] text-amber-200/80 mt-0.5">
                      ไม่มีการทำรายการเกิน {Math.round(IDLE_TIMEOUT_MS / 60000)}{" "}
                      นาที กรุณาเข้าสู่ระบบใหม่อีกครั้ง
                    </p>
                  </>
                )}
                {logoutReason === "browser_closed" && (
                  <>
                    <p className="font-bold text-gray-200">
                      เซสชันสิ้นสุดลงเนื่องจากปิดเบราว์เซอร์
                    </p>
                    <p className="text-[11px] text-gray-400 mt-0.5">
                      คุณไม่ได้เลือกจำการเข้าสู่ระบบ ระบบจึงออกจากระบบอัตโนมัติเมื่อปิดหน้าต่าง
                    </p>
                  </>
                )}
                {logoutReason !== "password_changed" &&
                  logoutReason !== "idle_timeout" &&
                  logoutReason !== "browser_closed" && (
                    <p>เซสชันสิ้นสุดลง กรุณาเข้าสู่ระบบใหม่</p>
                  )}
              </div>
              <button
                type="button"
                onClick={clearLogoutReason}
                className="text-gray-400 hover:text-white p-0.5 rounded transition-colors"
                title="ปิดการแจ้งเตือน"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {authMode === "login" ? (
            <form onSubmit={handleLoginSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-gray-200 mb-1.5">
                  อีเมล
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-gray-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="login-email"
                    type="email"
                    required
                    disabled={submitting}
                    autoComplete="email"
                    placeholder="Email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-[#070a12] border border-white/10 text-white text-sm focus:outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500/30 disabled:opacity-60 disabled:cursor-not-allowed transition-all"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-xs font-semibold text-gray-200">
                    รหัสผ่าน
                  </label>
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => {
                      setAuthMode("forgot");
                      setError(null);
                      setUnconfirmedEmail(null);
                    }}
                    className="text-xs font-semibold text-amber-400 hover:text-amber-300 transition-colors cursor-pointer"
                  >
                    ลืมรหัสผ่าน?
                  </button>
                </div>
                <div className="relative">
                  <Lock className="w-4 h-4 text-gray-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="login-password"
                    type="password"
                    required
                    disabled={submitting}
                    autoComplete="current-password"
                    placeholder="Password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-[#070a12] border border-white/10 text-white text-sm focus:outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500/30 disabled:opacity-60 disabled:cursor-not-allowed transition-all"
                  />
                </div>
              </div>

              <div className="pt-1">
                <label className="flex items-center gap-2.5 cursor-pointer select-none group">
                  <input
                    id="login-remember-me"
                    type="checkbox"
                    disabled={submitting}
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="w-4 h-4 rounded bg-[#070a12] border-white/20 text-amber-500 focus:ring-amber-500/30 focus:ring-offset-0 cursor-pointer accent-amber-500 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                  />
                  <span className="text-xs text-gray-300 group-hover:text-white transition-colors">
                    จำการเข้าสู่ระบบบนเครื่องนี้
                  </span>
                </label>
              </div>

              {error && (
                <div className="p-3 rounded-xl bg-rose-950/40 border border-rose-500/30 text-rose-200 text-xs space-y-2">
                  <p>{error}</p>
                  {unconfirmedEmail && (
                    <button
                      type="button"
                      disabled={resendingEmail}
                      onClick={() => handleResendEmail(unconfirmedEmail)}
                      className="underline underline-offset-2 text-amber-300 hover:text-amber-200 font-semibold flex items-center gap-1"
                    >
                      <RefreshCw
                        className={`w-3 h-3 ${resendingEmail ? "animate-spin" : ""}`}
                      />
                      <span>
                        {resendingEmail
                          ? "กำลังส่ง..."
                          : "ส่งอีเมลยืนยันใหม่อีกครั้ง"}
                      </span>
                    </button>
                  )}
                </div>
              )}

              <button
                id="login-submit-btn"
                type="submit"
                disabled={submitting}
                className="w-full py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-gray-950 font-black text-sm shadow-[0_0_20px_rgba(245,158,11,0.25)] flex items-center justify-center gap-2 transition-all active:scale-95 disabled:opacity-60 disabled:cursor-not-allowed disabled:pointer-events-none cursor-pointer"
              >
                {submitting ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <LogIn className="w-4 h-4" />
                )}
                <span>{submitting ? "กำลังเข้าสู่ระบบ..." : "เข้าสู่ระบบ"}</span>
              </button>
            </form>
          ) : authMode === "forgot" ? (
            <form onSubmit={handleForgotSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-gray-200 mb-1.5">
                  อีเมลที่ใช้สมัครสมาชิก <span className="text-amber-400">*</span>
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-gray-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="forgot-email"
                    type="email"
                    required
                    disabled={submitting}
                    autoComplete="email"
                    placeholder="you@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-[#070a12] border border-white/10 text-white text-sm focus:outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500/30 disabled:opacity-60 disabled:cursor-not-allowed transition-all"
                  />
                </div>
              </div>

              {error && (
                <div className="p-3 rounded-xl bg-rose-950/40 border border-rose-500/30 text-rose-200 text-xs">
                  {error}
                </div>
              )}

              <button
                id="forgot-submit-btn"
                type="submit"
                disabled={submitting}
                className="w-full py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-gray-950 font-black text-sm shadow-[0_0_20px_rgba(245,158,11,0.25)] flex items-center justify-center gap-2 transition-all active:scale-95 disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer"
              >
                {submitting ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <KeyRound className="w-4 h-4" />
                )}
                <span>
                  {submitting
                    ? "กำลังส่งลิงก์รีเซ็ต..."
                    : "ส่งลิงก์รีเซ็ตรหัสผ่าน"}
                </span>
              </button>

              <button
                type="button"
                disabled={submitting}
                onClick={() => {
                  setAuthMode("login");
                  setError(null);
                }}
                className="w-full py-2.5 rounded-xl bg-white/[0.05] hover:bg-white/10 border border-white/10 text-gray-300 hover:text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>กลับไปหน้าเข้าสู่ระบบ</span>
              </button>
            </form>
          ) : (
            <form onSubmit={handleRegisterSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-gray-200 mb-1.5">
                  Username{" "}
                  <span className="text-amber-400">*</span>
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-gray-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="register-username"
                    type="text"
                    required
                    minLength={2}
                    maxLength={30}
                    disabled={submitting}
                    placeholder="ชื่อทีใช้แสดงในระบบ (ห้ามเป็นภาษาไทย)"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-[#070a12] border border-white/10 text-white text-sm focus:outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500/30 disabled:opacity-60 transition-all"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-200 mb-1.5">
                  อีเมล <span className="text-amber-400">*</span>
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-gray-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="register-email"
                    type="email"
                    required
                    disabled={submitting}
                    autoComplete="email"
                    placeholder="Email สำหรับยืนยันตัวตน"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-[#070a12] border border-white/10 text-white text-sm focus:outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500/30 disabled:opacity-60 transition-all"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-200 mb-1.5">
                  รหัสผ่าน (อย่างน้อย 6 ตัวอักษร){" "}
                  <span className="text-amber-400">*</span>
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-gray-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="register-password"
                    type="password"
                    required
                    minLength={6}
                    disabled={submitting}
                    autoComplete="new-password"
                    placeholder="Password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-[#070a12] border border-white/10 text-white text-sm focus:outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500/30 disabled:opacity-60 transition-all"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-200 mb-1.5">
                  ยืนยันรหัสผ่าน <span className="text-amber-400">*</span>
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-gray-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="register-confirm-password"
                    type="password"
                    required
                    minLength={6}
                    disabled={submitting}
                    autoComplete="new-password"
                    placeholder="Confirm Password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-[#070a12] border border-white/10 text-white text-sm focus:outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500/30 disabled:opacity-60 transition-all"
                  />
                </div>
              </div>

              {error && (
                <div className="p-3 rounded-xl bg-rose-950/40 border border-rose-500/30 text-rose-200 text-xs">
                  {error}
                </div>
              )}

              <button
                id="register-submit-btn"
                type="submit"
                disabled={submitting}
                className="w-full py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-gray-950 font-black text-sm shadow-[0_0_20px_rgba(16,185,129,0.25)] flex items-center justify-center gap-2 transition-all active:scale-95 disabled:opacity-60 disabled:cursor-not-allowed disabled:pointer-events-none cursor-pointer"
              >
                {submitting ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <UserPlus className="w-4 h-4" />
                )}
                <span>
                  {submitting ? "กำลังสมัครสมาชิก..." : "สมัครสมาชิก"}
                </span>
              </button>
            </form>
          )}
        </div>
      </main>
      <Footer />
    </div>
  );
};
