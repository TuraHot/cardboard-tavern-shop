import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { CheckCircle2, AlertTriangle, Info, XCircle, X } from 'lucide-react';

type ToastVariant = 'success' | 'error' | 'warning' | 'info';

interface ToastItem {
  id: number;
  variant: ToastVariant;
  message: string;
}

interface ToastContextValue {
  success: (message: string) => void;
  error: (message: string) => void;
  warning: (message: string) => void;
  info: (message: string) => void;
}

const ToastContext = createContext<ToastContextValue | undefined>(undefined);

const TOAST_STYLES: Record<
  ToastVariant,
  { container: string; icon: React.ReactNode }
> = {
  success: {
    container:
      'bg-emerald-950/95 border-emerald-500/50 text-emerald-100 shadow-[0_10px_30px_rgba(16,185,129,0.2)]',
    icon: <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />,
  },
  error: {
    container:
      'bg-rose-950/95 border-rose-500/50 text-rose-100 shadow-[0_10px_30px_rgba(244,63,94,0.25)]',
    icon: <XCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />,
  },
  warning: {
    container:
      'bg-amber-950/95 border-amber-500/50 text-amber-100 shadow-[0_10px_30px_rgba(245,158,11,0.2)]',
    icon: <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />,
  },
  info: {
    container:
      'bg-slate-900/95 border-cyan-500/40 text-cyan-100 shadow-[0_10px_30px_rgba(6,182,212,0.2)]',
    icon: <Info className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5" />,
  },
};

export const ToastProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const nextIdRef = useRef(1);
  const timersRef = useRef<Map<number, number>>(new Map());

  const dismiss = useCallback((id: number) => {
    const timerId = timersRef.current.get(id);
    if (timerId !== undefined) {
      window.clearTimeout(timerId);
      timersRef.current.delete(id);
    }
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const push = useCallback(
    (variant: ToastVariant, message: string) => {
      const id = nextIdRef.current++;
      setToasts((prev) => [...prev.slice(-3), { id, variant, message }]);
      const timerId = window.setTimeout(() => dismiss(id), 4500);
      timersRef.current.set(id, timerId);
    },
    [dismiss]
  );

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      timers.forEach((timerId) => window.clearTimeout(timerId));
      timers.clear();
    };
  }, []);

  const value = useMemo<ToastContextValue>(
    () => ({
      success: (msg) => push('success', msg),
      error: (msg) => push('error', msg),
      warning: (msg) => push('warning', msg),
      info: (msg) => push('info', msg),
    }),
    [push]
  );

  return (
    <ToastContext.Provider value={value}>
      {children}
      {toasts.length > 0 && (
        <div
          aria-live="polite"
          className="fixed bottom-4 right-4 z-[120] flex flex-col gap-2 max-w-sm w-[calc(100vw-2rem)] pointer-events-none"
        >
          {toasts.map((t) => {
            const style = TOAST_STYLES[t.variant];
            return (
              <div
                key={t.id}
                role="status"
                className={`pointer-events-auto flex items-start gap-2.5 px-4 py-3 rounded-xl border backdrop-blur-md text-xs font-medium leading-relaxed transition-all ${style.container}`}
              >
                {style.icon}
                <span className="flex-1 whitespace-pre-line">{t.message}</span>
                <button
                  type="button"
                  onClick={() => dismiss(t.id)}
                  aria-label="ปิดการแจ้งเตือน"
                  className="text-white/60 hover:text-white p-0.5 rounded transition-colors shrink-0"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            );
          })}
        </div>
      )}
    </ToastContext.Provider>
  );
};

export const useToast = (): ToastContextValue => {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used within a ToastProvider');
  return ctx;
};
