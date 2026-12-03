import React, { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  KeyRound,
  Lock,
  Loader2,
  CheckCircle2,
  AlertTriangle,
  ArrowLeft,
} from "lucide-react";
import { Navbar } from "../components/Navbar";
import { Footer } from "../components/Footer";
import { PageLoader } from "../components/PageLoader";
import { useAuth } from "../contexts/AuthContext";
import { useToast } from "../contexts/ToastContext";
import { getErrorMessage } from "../utils/errors";

function getUrlRecoveryError(): string | null {
  if (typeof window === "undefined") return null;

  const searchParams = new URLSearchParams(window.location.search);
  const hashParams = new URLSearchParams(
    window.location.hash.replace(/^#/, ""),
  );

  const errorCode =
    searchParams.get("error_code") || hashParams.get("error_code");
  const errorDesc =
    searchParams.get("error_description") ||
    hashParams.get("error_description");
  const errorParam = searchParams.get("error") || hashParams.get("error");

  if (!errorCode && !errorDesc && !errorParam) return null;

  if (errorCode === "otp_expired") {
    return "ลิงก์รีเซ็ตรหัสผ่านหมดอายุแล้ว กรุณาขอลิงก์ใหม่อีกครั้ง";
  }

  return (
    errorDesc?.replace(/\+/g, " ") ||
    "ลิงก์รีเซ็ตรหัสผ่านไม่ถูกต้องหรือหมดอายุแล้ว กรุณาขอลิงก์ใหม่อีกครั้ง"
  );
}

export const ResetPasswordPage: React.FC = () => {
  const { session, loading, updatePassword, signOut } = useAuth();
  const toast = useToast();

  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [completed, setCompleted] = useState(false);

  const urlError = useMemo(() => getUrlRecoveryError(), []);

  if (loading) {
    return <PageLoader message="กำลังตรวจสอบลิงก์รีเซ็ตรหัสผ่าน..." />;
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setError(null);

    if (newPassword.length < 6) {
      setError("รหัสผ่านใหม่ต้องมีอย่างน้อย 6 ตัวอักษร");
      return;
    }
    if (newPassword !== confirmPassword) {
      setError("รหัสผ่านใหม่และยืนยันรหัสผ่านไม่ตรงกัน");
      return;
    }

    setSubmitting(true);
    try {
      await updatePassword(newPassword);
      toast.success("ตั้งรหัสผ่านใหม่เรียบร้อยแล้ว");
      setCompleted(true);
      await signOut();
    } catch (err: unknown) {
      const msg = getErrorMessage(err, "ไม่สามารถตั้งรหัสผ่านใหม่ได้");
      if (msg.toLowerCase().includes("different from the old password")) {
        setError("รหัสผ่านใหม่ต้องไม่ซ้ำกับรหัสผ่านเดิม");
      } else {
        setError(msg);
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#07090e] text-gray-100 flex flex-col">
      <Navbar />

      <main className="flex-1 flex items-center justify-center px-4 py-12">
        <div className="w-full max-w-md rounded-3xl bg-[#0e1422] border border-white/[0.1] shadow-[0_25px_60px_-15px_rgba(0,0,0,0.9)] p-7 sm:p-8">
          {completed ? (
            <div className="text-center space-y-5">
              <div className="w-14 h-14 mx-auto rounded-2xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-300 shadow-[0_0_25px_rgba(16,185,129,0.2)]">
                <CheckCircle2 className="w-7 h-7" />
              </div>

              <div>
                <h1 className="text-xl font-black text-white mb-2">
                  ตั้งรหัสผ่านใหม่เรียบร้อยแล้ว
                </h1>
                <p className="text-xs sm:text-sm text-gray-300 leading-relaxed">
                  คุณสามารถเข้าสู่ระบบด้วยรหัสผ่านใหม่ได้ทันที
                </p>
              </div>

              <Link
                to="/login"
                className="w-full py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-gray-950 font-black text-sm shadow-md inline-flex items-center justify-center transition-all active:scale-95"
              >
                ไปหน้าเข้าสู่ระบบ
              </Link>
            </div>
          ) : urlError || !session ? (
            <div className="text-center space-y-5">
              <div className="w-14 h-14 mx-auto rounded-2xl bg-rose-500/15 border border-rose-500/30 flex items-center justify-center text-rose-300">
                <AlertTriangle className="w-7 h-7" />
              </div>

              <div>
                <h1 className="text-xl font-black text-white mb-2">
                  ลิงก์รีเซ็ตรหัสผ่านไม่สามารถใช้งานได้
                </h1>
                <p className="text-xs sm:text-sm text-gray-300 leading-relaxed">
                  {urlError ||
                    "ลิงก์อาจหมดอายุ ถูกใช้งานไปแล้ว หรือเปิดหน้านี้โดยไม่ได้กดจากลิงก์ในอีเมล"}
                </p>
              </div>

              <div className="space-y-2.5">
                <Link
                  to="/login?mode=forgot"
                  className="w-full py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-gray-950 font-black text-sm shadow-md inline-flex items-center justify-center transition-all active:scale-95"
                >
                  ขอลิงก์รีเซ็ตรหัสผ่านใหม่
                </Link>
                <Link
                  to="/login"
                  className="w-full py-2.5 rounded-xl bg-white/[0.06] hover:bg-white/10 border border-white/10 text-gray-200 text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>กลับไปหน้าเข้าสู่ระบบ</span>
                </Link>
              </div>
            </div>
          ) : (
            <>
              <div className="flex flex-col items-center text-center mb-6">
                <div className="w-14 h-14 rounded-2xl bg-gradient-to-b from-amber-400/20 via-slate-900 to-black border border-amber-500/30 flex items-center justify-center shadow-[0_0_25px_rgba(245,158,11,0.2)] mb-4">
                  <KeyRound className="w-7 h-7 text-amber-300" />
                </div>
                <h1 className="text-2xl font-black text-white tracking-tight">
                  ตั้งรหัสผ่านใหม่
                </h1>
                <p className="text-xs text-gray-400 mt-1.5">
                  กำหนดรหัสผ่านใหม่สำหรับบัญชี{" "}
                  <span className="font-mono text-amber-300">
                    {session.user.email}
                  </span>
                </p>
              </div>

              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-gray-200 mb-1.5">
                    รหัสผ่านใหม่ <span className="text-amber-400">*</span>
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-gray-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="password"
                      required
                      minLength={6}
                      disabled={submitting}
                      autoComplete="new-password"
                      placeholder="อย่างน้อย 6 ตัวอักษร"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-[#070a12] border border-white/10 text-white text-sm focus:outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500/30 disabled:opacity-60 transition-all"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-200 mb-1.5">
                    ยืนยันรหัสผ่านใหม่ <span className="text-amber-400">*</span>
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-gray-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="password"
                      required
                      minLength={6}
                      disabled={submitting}
                      autoComplete="new-password"
                      placeholder="กรอกรหัสผ่านใหม่อีกครั้ง"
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
                    {submitting ? "กำลังบันทึก..." : "บันทึกรหัสผ่านใหม่"}
                  </span>
                </button>
              </form>
            </>
          )}
        </div>
      </main>

      <Footer />
    </div>
  );
};
