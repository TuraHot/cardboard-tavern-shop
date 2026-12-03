import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type { Session, User } from "@supabase/supabase-js";
import { supabase } from "../lib/supabase";
import type { Profile } from "../types";
import { SessionTimeoutModal } from "../components/SessionTimeoutModal";

// 1 hour of inactivity before auto-logout (Admin only)
export const IDLE_TIMEOUT_MS = 60 * 60 * 1000;
// Show warning modal 60 seconds before auto-logout
export const WARNING_BEFORE_MS = 60 * 1000;

export const CB_LAST_ACTIVE_KEY = "cb_tavern_last_active";
export const CB_REMEMBER_ME_KEY = "cb_tavern_remember_me";
export const CB_LOGOUT_REASON_KEY = "cb_tavern_logout_reason";
export const CB_SESSION_COOKIE = "cb_tavern_session_active";

export interface AuthContextValue {
  session: Session | null;
  user: User | null;
  profile: Profile | null;
  isAdmin: boolean;
  isSuperAdmin: boolean;
  loading: boolean;
  isPasswordRecovery: boolean;
  isTimeoutWarningOpen: boolean;
  secondsRemaining: number;
  logoutReason: string | null;
  signIn: (email: string, password: string, rememberMe?: boolean) => Promise<void>;
  signUp: (
    email: string,
    password: string,
    username: string,
  ) => Promise<{ needsEmailConfirmation: boolean }>;
  resendConfirmationEmail: (email: string) => Promise<void>;
  sendPasswordResetEmail: (email: string) => Promise<void>;
  updatePassword: (newPassword: string) => Promise<void>;
  updateProfile: (patch: { username: string; phone?: string | null }) => Promise<Profile>;
  refreshProfile: () => Promise<void>;
  signOut: (reason?: string) => Promise<void>;
  extendSession: () => void;
  clearLogoutReason: () => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

const setSessionCookie = () => {
  if (typeof document === "undefined") return;
  document.cookie = `${CB_SESSION_COOKIE}=1; path=/; SameSite=Lax`;
};

const clearSessionCookie = () => {
  if (typeof document === "undefined") return;
  document.cookie = `${CB_SESSION_COOKIE}=; path=/; max-age=0; SameSite=Lax`;
};

const hasSessionCookie = (): boolean => {
  if (typeof document === "undefined") return false;
  return document.cookie
    .split("; ")
    .some((item) => item.startsWith(`${CB_SESSION_COOKIE}=`));
};

const recordActivity = () => {
  if (typeof window === "undefined") return;
  localStorage.setItem(CB_LAST_ACTIVE_KEY, Date.now().toString());
};

const getLastActiveTime = (): number => {
  if (typeof window === "undefined") return Date.now();
  const val = localStorage.getItem(CB_LAST_ACTIVE_KEY);
  if (!val) return Date.now();
  const parsed = parseInt(val, 10);
  return isNaN(parsed) ? Date.now() : parsed;
};

/**
 * Admin role is read from `app_metadata.role` which can only be set server-side
 * (SQL / service role), so regular users cannot promote themselves.
 */
const checkIsSuperAdmin = (user: User | null | undefined): boolean =>
  user?.app_metadata?.role === "superadmin";

const checkIsAdmin = (user: User | null | undefined): boolean => {
  const role = user?.app_metadata?.role;
  return role === "admin" || role === "superadmin";
};

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [isPasswordRecovery, setIsPasswordRecovery] = useState(false);

  const [isTimeoutWarningOpen, setIsTimeoutWarningOpen] = useState(false);
  const [secondsRemaining, setSecondsRemaining] = useState(60);

  const [logoutReason, setLogoutReason] = useState<string | null>(() => {
    if (typeof window === "undefined") return null;
    return sessionStorage.getItem(CB_LOGOUT_REASON_KEY);
  });

  const fetchProfile = useCallback(async (userId: string) => {
    try {
      const { data, error } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", userId)
        .maybeSingle();

      if (!error) {
        setProfile((data as Profile | null) ?? null);
      }
    } catch {
      // Silently ignore if profiles table isn't migrated yet
    }
  }, []);

  const refreshProfile = useCallback(async () => {
    const userId = session?.user?.id;
    if (!userId) {
      setProfile(null);
      return;
    }
    await fetchProfile(userId);
  }, [session?.user?.id, fetchProfile]);

  const clearLogoutReason = useCallback(() => {
    if (typeof window !== "undefined") {
      sessionStorage.removeItem(CB_LOGOUT_REASON_KEY);
    }
    setLogoutReason(null);
  }, []);

  const signOut = useCallback(async (reason?: string) => {
    const validReason = typeof reason === "string" ? reason : undefined;
    if (typeof window !== "undefined") {
      if (validReason) {
        sessionStorage.setItem(CB_LOGOUT_REASON_KEY, validReason);
        setLogoutReason(validReason);
      } else {
        sessionStorage.removeItem(CB_LOGOUT_REASON_KEY);
        setLogoutReason(null);
      }
      localStorage.removeItem(CB_LAST_ACTIVE_KEY);
      clearSessionCookie();
    }
    setIsTimeoutWarningOpen(false);
    setProfile(null);

    try {
      await supabase.auth.signOut();
    } catch (err) {
      console.error("Sign out error", err);
    }
  }, []);

  const signIn = useCallback(
    async (email: string, password: string, rememberMe = true) => {
      const { error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });
      if (error) throw error;

      if (typeof window !== "undefined") {
        localStorage.setItem(CB_REMEMBER_ME_KEY, rememberMe ? "true" : "false");
        if (!rememberMe) {
          setSessionCookie();
        } else {
          clearSessionCookie();
        }
        recordActivity();
        sessionStorage.removeItem(CB_LOGOUT_REASON_KEY);
      }
      setLogoutReason(null);
      setIsTimeoutWarningOpen(false);
    },
    [],
  );

  const signUp = useCallback(
    async (email: string, password: string, username: string) => {
      const cleanUsername = username.trim();
      const emailRedirectTo =
        typeof window !== "undefined" ? `${window.location.origin}/login` : undefined;

      const { data, error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          data: { username: cleanUsername },
          emailRedirectTo,
        },
      });
      if (error) throw error;

      if (
        data.user &&
        Array.isArray(data.user.identities) &&
        data.user.identities.length === 0
      ) {
        throw new Error(
          "อีเมลนี้ถูกใช้งานแล้ว กรุณาเข้าสู่ระบบหรือตรวจสอบกล่องจดหมาย",
        );
      }

      return { needsEmailConfirmation: !data.session };
    },
    [],
  );

  const resendConfirmationEmail = useCallback(async (email: string) => {
    const emailRedirectTo =
      typeof window !== "undefined" ? `${window.location.origin}/login` : undefined;
    const { error } = await supabase.auth.resend({
      type: "signup",
      email: email.trim(),
      options: { emailRedirectTo },
    });
    if (error) throw error;
  }, []);

  const sendPasswordResetEmail = useCallback(async (email: string) => {
    const redirectTo =
      typeof window !== "undefined"
        ? `${window.location.origin}/reset-password`
        : undefined;
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo,
    });
    if (error) throw error;
  }, []);

  const updatePassword = useCallback(async (newPassword: string) => {
    const { error } = await supabase.auth.updateUser({
      password: newPassword,
    });
    if (error) throw error;
    setIsPasswordRecovery(false);
  }, []);

  const updateProfile = useCallback(
    async (patch: {
      username: string;
      phone?: string | null;
    }): Promise<Profile> => {
      const userId = session?.user?.id;
      if (!userId) throw new Error("กรุณาเข้าสู่ระบบ");

      const cleanUsername = patch.username.trim();
      if (!cleanUsername) throw new Error("กรุณาระบุชื่อผู้เล่น (Username)");

      const { data, error } = await supabase
        .from("profiles")
        .upsert(
          {
            id: userId,
            username: cleanUsername,
            phone: patch.phone?.trim() || null,
            updated_at: new Date().toISOString(),
          },
          { onConflict: "id" },
        )
        .select()
        .single();

      if (error) throw error;
      const saved = data as Profile;
      setProfile(saved);
      return saved;
    },
    [session?.user?.id],
  );

  const extendSession = useCallback(() => {
    recordActivity();
    setIsTimeoutWarningOpen(false);
    setSecondsRemaining(Math.ceil(WARNING_BEFORE_MS / 1000));
  }, []);

  // Listen to Supabase auth state change
  useEffect(() => {
    const { data: listener } = supabase.auth.onAuthStateChange(
      (event, newSession) => {
        setSession(newSession);
        setLoading(false);

        if (event === "PASSWORD_RECOVERY") {
          setIsPasswordRecovery(true);
          recordActivity();
        } else if (event === "SIGNED_OUT" || !newSession) {
          setIsPasswordRecovery(false);
        }

        if (newSession?.user) {
          const existingLastActive = localStorage.getItem(CB_LAST_ACTIVE_KEY);
          if (!existingLastActive) {
            recordActivity();
          }
          void fetchProfile(newSession.user.id);
        } else {
          setProfile(null);
        }
      },
    );
    return () => listener.subscription.unsubscribe();
  }, [fetchProfile]);

  // Initial check on mount: Browser close & Inactivity validation (Admin accounts only)
  useEffect(() => {
    if (loading) return;
    if (!session?.user || !checkIsAdmin(session.user)) return;
    if (
      isPasswordRecovery ||
      (typeof window !== "undefined" &&
        window.location.pathname === "/reset-password")
    ) {
      return;
    }

    const rememberMe = localStorage.getItem(CB_REMEMBER_ME_KEY);
    if (rememberMe === "false" && !hasSessionCookie()) {
      signOut("browser_closed");
      return;
    }

    const lastActive = getLastActiveTime();
    if (Date.now() - lastActive >= IDLE_TIMEOUT_MS) {
      signOut("idle_timeout");
    }
  }, [loading, session, signOut, isPasswordRecovery]);

  const isWarningOpenRef = useRef(isTimeoutWarningOpen);
  useEffect(() => {
    isWarningOpenRef.current = isTimeoutWarningOpen;
  }, [isTimeoutWarningOpen]);

  // Activity tracking and Inactivity timer (runs only when an Admin is logged in)
  useEffect(() => {
    if (!session?.user || !checkIsAdmin(session.user)) {
      setIsTimeoutWarningOpen(false);
      return;
    }

    let lastRecorded = 0;
    const handleUserActivity = () => {
      if (isWarningOpenRef.current) return;

      const now = Date.now();
      if (now - lastRecorded > 5000) {
        lastRecorded = now;
        recordActivity();
      }
    };

    const activityEvents = [
      "pointerdown",
      "mousemove",
      "keydown",
      "touchstart",
      "scroll",
      "wheel",
    ];

    activityEvents.forEach((ev) =>
      window.addEventListener(ev, handleUserActivity, { passive: true }),
    );

    const handleStorageChange = (e: StorageEvent) => {
      if (e.key === CB_LAST_ACTIVE_KEY) {
        setIsTimeoutWarningOpen(false);
      } else if (e.key === CB_LOGOUT_REASON_KEY && e.newValue) {
        setLogoutReason(e.newValue);
      }
    };
    window.addEventListener("storage", handleStorageChange);

    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === "visible") {
        const last = getLastActiveTime();
        const elapsed = Date.now() - last;
        if (elapsed >= IDLE_TIMEOUT_MS) {
          signOut("idle_timeout");
        } else if (elapsed >= IDLE_TIMEOUT_MS - WARNING_BEFORE_MS) {
          const remainingSec = Math.max(
            1,
            Math.ceil((IDLE_TIMEOUT_MS - elapsed) / 1000),
          );
          setSecondsRemaining(remainingSec);
          setIsTimeoutWarningOpen(true);
        }
      }
    };
    document.addEventListener("visibilitychange", handleVisibilityOrFocus);
    window.addEventListener("focus", handleVisibilityOrFocus);

    const timerInterval = setInterval(() => {
      const last = getLastActiveTime();
      const elapsed = Date.now() - last;
      const remainingMs = IDLE_TIMEOUT_MS - elapsed;

      if (remainingMs <= 0) {
        signOut("idle_timeout");
      } else if (remainingMs <= WARNING_BEFORE_MS) {
        setIsTimeoutWarningOpen(true);
        setSecondsRemaining(Math.max(1, Math.ceil(remainingMs / 1000)));
      } else {
        setIsTimeoutWarningOpen(false);
      }
    }, 1000);

    return () => {
      activityEvents.forEach((ev) =>
        window.removeEventListener(ev, handleUserActivity),
      );
      window.removeEventListener("storage", handleStorageChange);
      document.removeEventListener("visibilitychange", handleVisibilityOrFocus);
      window.removeEventListener("focus", handleVisibilityOrFocus);
      clearInterval(timerInterval);
    };
  }, [session, signOut]);

  const value = useMemo<AuthContextValue>(() => {
    const user = session?.user ?? null;
    return {
      session,
      user,
      profile,
      isAdmin: checkIsAdmin(user),
      isSuperAdmin: checkIsSuperAdmin(user),
      loading,
      isPasswordRecovery,
      isTimeoutWarningOpen,
      secondsRemaining,
      logoutReason,
      signIn,
      signUp,
      resendConfirmationEmail,
      sendPasswordResetEmail,
      updatePassword,
      updateProfile,
      refreshProfile,
      signOut,
      extendSession,
      clearLogoutReason,
    };
  }, [
    session,
    profile,
    loading,
    isPasswordRecovery,
    isTimeoutWarningOpen,
    secondsRemaining,
    logoutReason,
    signIn,
    signUp,
    resendConfirmationEmail,
    sendPasswordResetEmail,
    updatePassword,
    updateProfile,
    refreshProfile,
    signOut,
    extendSession,
    clearLogoutReason,
  ]);

  const adminLoggedIn = Boolean(session?.user && checkIsAdmin(session.user));

  return (
    <AuthContext.Provider value={value}>
      {children}
      {adminLoggedIn && (
        <SessionTimeoutModal
          isOpen={isTimeoutWarningOpen}
          secondsRemaining={secondsRemaining}
          onExtend={extendSession}
          onSignOut={() => signOut("manual")}
        />
      )}
    </AuthContext.Provider>
  );
};

export const useAuth = (): AuthContextValue => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within an AuthProvider");
  return ctx;
};
