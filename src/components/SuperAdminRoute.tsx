import React from "react";
import { Navigate, Link, useLocation } from "react-router-dom";
import { ShieldAlert, ArrowLeft } from "lucide-react";
import { useAuth } from "../contexts/AuthContext";
import { PageLoader } from "./PageLoader";

/**
 * Guards Super Admin routes using server-managed `app_metadata.role === 'superadmin'`.
 */
export const SuperAdminRoute: React.FC<{ children: React.ReactElement }> = ({
  children,
}) => {
  const { user, isSuperAdmin, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return <PageLoader bgClass="bg-[#04060a]" />;
  }

  if (!user) {
    return (
      <Navigate
        to={`/login?redirect=${encodeURIComponent(location.pathname)}`}
        replace
      />
    );
  }

  if (!isSuperAdmin) {
    return (
      <div className="min-h-screen bg-[#05070c] text-gray-100 flex items-center justify-center p-4">
        <div className="w-full max-w-md bg-[#0b0f19] border border-rose-500/30 rounded-3xl p-6 sm:p-8 shadow-2xl text-center space-y-4">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-rose-500/10 border border-rose-500/30 flex items-center justify-center text-rose-400">
            <ShieldAlert className="w-7 h-7" />
          </div>
          <h1 className="text-xl font-black text-white">ไม่มีสิทธิ์เข้าถึงหน้านี้</h1>
          <p className="text-xs text-gray-400 leading-relaxed">
            บัญชี <span className="text-amber-300 font-mono">{user.email}</span>{" "}
            ไม่ได้รับสิทธิ์ระดับ <span className="font-mono text-gray-200">superadmin</span>
          </p>
          <Link
            to="/"
            className="w-full py-2.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.1] text-gray-200 border border-white/10 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>กลับสู่หน้าหลัก</span>
          </Link>
        </div>
      </div>
    );
  }

  return children;
};
