import React, { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import {
  Home,
  LogIn,
  LogOut,
  Loader2,
  Database,
  User,
  Shield,
  ChevronDown,
} from "lucide-react";
import { useAuth } from "../contexts/AuthContext";
import { SHOP_LOGO_URL } from "../utils/tournaments";

interface NavbarProps {
  tournamentName?: string;
}

export const Navbar: React.FC<NavbarProps> = ({ tournamentName }) => {
  const location = useLocation();
  const { user, profile, isAdmin, isSuperAdmin, signOut } = useAuth();
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setIsMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!isMenuOpen) return;

    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setIsMenuOpen(false);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setIsMenuOpen(false);
    };

    document.addEventListener("mousedown", handleClickOutside);
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isMenuOpen]);

  const handleLogout = async () => {
    if (isLoggingOut) return;
    setIsLoggingOut(true);
    try {
      await signOut();
      setIsMenuOpen(false);
    } finally {
      setIsLoggingOut(false);
    }
  };

  const isCurrent = (path: string) => location.pathname === path;

  const displayName = isSuperAdmin
    ? "Super Admin"
    : isAdmin
      ? "Admin"
      : profile?.username || user?.email?.split("@")[0] || "โปรไฟล์";

  const roleLabel = isSuperAdmin
    ? "Super Admin"
    : isAdmin
      ? "Admin"
      : "สมาชิก";

  return (
    <header className="sticky top-0 z-40 w-full border-b border-white/[0.08] bg-[#06080d]/80 backdrop-blur-xl">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
        {/* Brand */}
        <Link to="/" className="flex items-center gap-3 group">
          <div className="relative w-10 h-10 rounded-xl bg-gradient-to-b from-amber-400/20 via-slate-900 to-black border border-amber-500/30 flex items-center justify-center shadow-[0_0_15px_rgba(245,158,11,0.15)] group-hover:border-amber-400/60 transition-all overflow-hidden">
            <img
              src={SHOP_LOGO_URL}
              alt="Cardboard Tavern"
              className="w-full h-full object-cover"
            />
          </div>
          <div className="flex flex-col">
            <div className="flex items-center gap-2">
              <span className="font-extrabold text-sm sm:text-base tracking-wider gold-gradient-text uppercase">
                Cardboard Tavern
              </span>
              <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-500/10 text-amber-300 border border-amber-500/20 font-mono">
                TCG
              </span>
            </div>
            <span className="text-[11px] text-gray-400 font-medium tracking-tight truncate max-w-[200px] sm:max-w-[320px]">
              {tournamentName
                ? `🏆 ${tournamentName}`
                : "Cardfight!! Vanguard Tournament System"}
            </span>
          </div>
        </Link>

        {/* Navigation */}
        <nav className="flex items-center gap-1.5 sm:gap-2">
          <Link
            to="/"
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs sm:text-sm font-medium transition-all ${
              isCurrent("/")
                ? "bg-white/10 text-white border border-white/15 shadow-inner"
                : "text-gray-400 hover:text-white hover:bg-white/5"
            }`}
          >
            <Home className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">หน้าแรก</span>
          </Link>

          {isSuperAdmin && (
            <Link
              to="/super-admin"
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs sm:text-sm font-medium transition-all ${
                isCurrent("/super-admin")
                  ? "bg-white/10 text-amber-300 border border-amber-500/30 shadow-inner"
                  : "text-gray-400 hover:text-amber-200 hover:bg-white/5"
              }`}
            >
              <Database className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Super Admin</span>
            </Link>
          )}

          {user ? (
            <div ref={menuRef} className="relative">
              <button
                type="button"
                onClick={() => setIsMenuOpen((prev) => !prev)}
                aria-expanded={isMenuOpen}
                aria-haspopup="menu"
                aria-label="เปิดเมนูบัญชีผู้ใช้"
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs sm:text-sm font-medium border transition-all cursor-pointer ${
                  isMenuOpen || isCurrent("/profile")
                    ? "bg-white/10 text-amber-200 border-amber-500/30 shadow-inner"
                    : "bg-white/[0.04] text-gray-200 border-white/10 hover:bg-white/[0.08] hover:text-white"
                }`}
              >
                {isAdmin ? (
                  <Shield className="w-3.5 h-3.5 text-amber-400" />
                ) : (
                  <User className="w-3.5 h-3.5 text-amber-400" />
                )}
                <span className="hidden sm:inline max-w-[120px] truncate">
                  {displayName}
                </span>
                <ChevronDown
                  className={`w-3.5 h-3.5 text-gray-400 transition-transform duration-150 ${
                    isMenuOpen ? "rotate-180 text-amber-300" : ""
                  }`}
                />
              </button>

              {isMenuOpen && (
                <div
                  role="menu"
                  className="absolute right-0 mt-2 w-60 rounded-2xl bg-[#0e1422] border border-white/10 shadow-[0_20px_50px_rgba(0,0,0,0.85)] overflow-hidden z-50"
                >
                  {/* Account Info */}
                  <div className="px-4 py-3 border-b border-white/[0.08] bg-[#0a0f1a]">
                    <div className="font-bold text-sm text-white truncate">
                      {displayName}
                    </div>
                    <div className="text-[11px] text-amber-300/90 font-medium">
                      {roleLabel}
                    </div>
                    {user.email && (
                      <div className="text-[11px] text-gray-400 font-mono truncate mt-0.5">
                        {user.email}
                      </div>
                    )}
                  </div>

                  {/* Menu Items */}
                  {(!isAdmin || isSuperAdmin) && (
                    <div className="p-1.5 space-y-0.5">
                      {!isAdmin && (
                        <Link
                          role="menuitem"
                          to="/profile"
                          onClick={() => setIsMenuOpen(false)}
                          className={`flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs sm:text-sm font-medium transition-colors ${
                            isCurrent("/profile")
                              ? "bg-amber-500/15 text-amber-200"
                              : "text-gray-200 hover:bg-white/[0.06] hover:text-white"
                          }`}
                        >
                          <User className="w-4 h-4 text-amber-400" />
                          <span>โปรไฟล์ของฉัน</span>
                        </Link>
                      )}

                      {isSuperAdmin && (
                        <Link
                          role="menuitem"
                          to="/super-admin"
                          onClick={() => setIsMenuOpen(false)}
                          className={`flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs sm:text-sm font-medium transition-colors ${
                            isCurrent("/super-admin")
                              ? "bg-amber-500/15 text-amber-200"
                              : "text-gray-200 hover:bg-white/[0.06] hover:text-amber-200"
                          }`}
                        >
                          <Database className="w-4 h-4 text-amber-400" />
                          <span>Super Admin</span>
                        </Link>
                      )}
                    </div>
                  )}

                  {/* Logout */}
                  <div className="p-1.5 border-t border-white/[0.08]">
                    <button
                      id="navbar-logout-btn"
                      role="menuitem"
                      type="button"
                      disabled={isLoggingOut}
                      onClick={handleLogout}
                      className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs sm:text-sm font-semibold text-rose-300 hover:bg-rose-950/60 hover:text-rose-200 transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                    >
                      {isLoggingOut ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <LogOut className="w-4 h-4" />
                      )}
                      <span>
                        {isLoggingOut ? "กำลังออกจากระบบ..." : "ออกจากระบบ"}
                      </span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            !isCurrent("/login") && (
              <Link
                id="navbar-login-link"
                to="/login"
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs sm:text-sm font-medium text-gray-400 hover:text-amber-200 hover:bg-white/5 transition-all"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">เข้าสู่ระบบ</span>
              </Link>
            )
          )}
        </nav>
      </div>
    </header>
  );
};
