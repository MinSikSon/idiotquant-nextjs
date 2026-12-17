"use client";

import { useState, useCallback, memo } from "react";
import { useTranslations } from "next-intl";
import { Check, AlertCircle, X } from "lucide-react";
import { cn } from "@/lib/utils";


export type ToastType = "success" | "error" | "info" | "warning";

export interface ToastItem {
  id: string;
  type: ToastType;
  message: string;
  duration: number;
}

const DEFAULT_DURATION = 4500;

export function useToast() {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const removeToast = useCallback((id: string) => {
    setToasts(prev => prev.filter(t => t.id !== id));
  }, []);

  const addToast = useCallback((type: ToastType, message: string, duration = DEFAULT_DURATION) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    setToasts(prev => prev.some(t => t.type === type && t.message === message) ? prev : [...prev, { id, type, message, duration }]);
  }, []);

  return { toasts, addToast, removeToast };
}

const ICONS: Record<ToastType, React.ReactNode> = {
  success: <Check size={13} />,
  error: <AlertCircle size={13} />,
  info: <AlertCircle size={13} />,
  warning: <AlertCircle size={13} />,
};

const TONES: Record<ToastType, string> = {
  success: "bg-emerald-50/95 dark:bg-emerald-950/60 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-brand-ink",
  error: "bg-red-50/95 dark:bg-red-950/60 border-red-200 dark:border-red-800 text-red-800 dark:text-red-300",
  info: "bg-brand-light/95 dark:bg-brand-muted/60 border-brand-light-hover dark:border-brand/40 text-brand-ink dark:text-brand-ink",
  warning: "bg-amber-50/95 dark:bg-amber-950/60 border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-300",
};

export const ToastNotification = memo(({ toast, onRemove }: { toast: ToastItem; onRemove: (id: string) => void }) => {
  const t = useTranslations("common");
  return (
  <div
    className="expire"
    style={{ "--expire-ms": `${toast.duration}ms` } as React.CSSProperties}
    onAnimationEnd={event => { if (event.animationName === "expire") onRemove(toast.id); }}
  >
    <div className={cn(
      "flex items-center gap-3 px-4 py-3 rounded-xl border shadow-lg backdrop-blur-md",
      "animate-in slide-in-from-right-4 fade-in duration-300 pointer-events-auto max-w-sm",
      TONES[toast.type]
    )}>
      <span className="shrink-0">{ICONS[toast.type]}</span>
      <span className="text-xs font-bold flex-1 leading-snug">{toast.message}</span>
      <button
        onClick={() => onRemove(toast.id)}
        aria-label={t("closeNotice")}
        className="p-0.5 rounded hover:bg-black/10 dark:hover:bg-white/10 transition-colors shrink-0"
      >
        <X size={11} />
      </button>
    </div>
  </div>
  );
});
ToastNotification.displayName = "ToastNotification";

export function ToastContainer({ toasts, onRemove }: { toasts: ToastItem[]; onRemove: (id: string) => void }) {
  return (
    <div className="fixed top-4 right-4 z-[100] max-w-sm w-full space-y-2 pointer-events-none px-4 sm:px-0">
      {toasts.map(t => (
        <ToastNotification key={t.id} toast={t} onRemove={onRemove} />
      ))}
    </div>
  );
}
