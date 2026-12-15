"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";

export interface ActionFeedbackMessages {
  processing?: string;
  successTitle?: string;
  successDetail?: string;
}

interface ToastState {
  id: number;
  variant: "success" | "error";
  title: string;
  detail?: string;
}

interface ActionFeedbackContextValue {
  startProcessing: (label?: string) => void;
  clearProcessing: () => void;
  showSuccess: (title: string, detail?: string) => void;
  showError: (title: string, detail?: string) => void;
}

const ActionFeedbackContext = createContext<ActionFeedbackContextValue | null>(
  null
);

const TOAST_DURATION_MS = 2800;

export function ActionFeedbackProvider({ children }: { children: ReactNode }) {
  const [processingLabel, setProcessingLabel] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const toastIdRef = useRef(0);

  const clearToastTimer = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => clearToastTimer();
  }, [clearToastTimer]);

  const startProcessing = useCallback((label = "Processing...") => {
    setProcessingLabel(label);
  }, []);

  const clearProcessing = useCallback(() => {
    setProcessingLabel(null);
  }, []);

  const triggerToast = useCallback(
    (variant: "success" | "error", title: string, detail?: string) => {
      clearToastTimer();
      setProcessingLabel(null);
      const id = ++toastIdRef.current;
      setToast({ id, variant, title, detail });
      timerRef.current = setTimeout(() => {
        setToast((current) => (current?.id === id ? null : current));
      }, TOAST_DURATION_MS);
    },
    [clearToastTimer]
  );

  const showSuccess = useCallback(
    (title: string, detail?: string) => {
      triggerToast("success", title, detail);
    },
    [triggerToast]
  );

  const showError = useCallback(
    (title: string, detail?: string) => {
      triggerToast("error", title, detail);
    },
    [triggerToast]
  );

  return (
    <ActionFeedbackContext.Provider
      value={{
        startProcessing,
        clearProcessing,
        showSuccess,
        showError,
      }}
    >
      {children}

      {/* Processing Popup Overlay */}
      {processingLabel && (
        <div
          role="status"
          aria-live="polite"
          aria-label={processingLabel}
          className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-[3px] animate-[fadeIn_140ms_ease-out]"
        >
          <div className="w-full max-w-[270px] rounded-3xl bg-white border border-blue-200/90 shadow-[0_24px_48px_-12px_rgba(14,88,207,0.32)] px-6 py-6 flex flex-col items-center text-center gap-3.5 animate-[popScale_180ms_cubic-bezier(0.16,1,0.3,1)]">
            <div className="relative w-14 h-14 flex items-center justify-center">
              <span
                aria-hidden="true"
                className="absolute inset-0 rounded-full bg-blue-100/80 animate-ping opacity-60"
              />
              <span
                aria-hidden="true"
                className="relative w-14 h-14 rounded-full border-[3.5px] border-blue-100 border-t-[#1976f2] border-r-[#0a2c7a] animate-spin"
              />
              <span
                aria-hidden="true"
                className="absolute w-7 h-7 rounded-full bg-gradient-to-br from-[#1e73f0] to-[#0846b8] text-white text-xs font-black flex items-center justify-center shadow-xs"
              >
                ₹
              </span>
            </div>

            <div className="space-y-1">
              <div className="text-sm font-extrabold text-[#0a2c7a] tracking-tight">
                {processingLabel}
              </div>
              <div className="text-[11px] font-medium text-slate-500">
                Please wait while we save your changes...
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Success / Error Floating Toast */}
      {toast && (
        <div
          key={toast.id}
          role="status"
          aria-live="polite"
          className="fixed top-4 left-1/2 z-[110] w-[calc(100%-1.5rem)] max-w-sm animate-[toastSlideDown_220ms_cubic-bezier(0.16,1,0.3,1)]"
          style={{ transform: "translateX(-50%)" }}
        >
          <div
            className={`rounded-2xl bg-white border shadow-2xl overflow-hidden ${
              toast.variant === "success"
                ? "border-emerald-200 shadow-[0_16px_36px_-10px_rgba(16,185,129,0.4)]"
                : "border-red-200 shadow-[0_16px_36px_-10px_rgba(239,68,68,0.35)]"
            }`}
          >
            <div className="p-3.5 flex items-center gap-3">
              <div
                className={`w-10 h-10 rounded-xl bg-gradient-to-br text-white flex items-center justify-center shrink-0 shadow-xs ${
                  toast.variant === "success"
                    ? "from-[#22c55e] to-[#15803d]"
                    : "from-[#ef4444] to-[#b91c1c]"
                }`}
              >
                {toast.variant === "success" ? (
                  <svg
                    className="w-5 h-5"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.8"
                    viewBox="0 0 24 24"
                    aria-hidden="true"
                  >
                    <path
                      d="M5 13l4 4L19 7"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                ) : (
                  <svg
                    className="w-5 h-5"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.6"
                    viewBox="0 0 24 24"
                    aria-hidden="true"
                  >
                    <path
                      d="M12 8v4m0 4h.01"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                )}
              </div>

              <div className="min-w-0 flex-1">
                <div className="text-[13px] font-extrabold text-slate-900 leading-tight truncate">
                  {toast.title}
                </div>
                {toast.detail && (
                  <div className="text-[11px] font-medium text-slate-600 mt-0.5 line-clamp-2">
                    {toast.detail}
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={() => {
                  clearToastTimer();
                  setToast(null);
                }}
                aria-label="Dismiss notification"
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition cursor-pointer shrink-0"
              >
                <svg
                  className="w-4 h-4"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.4"
                  viewBox="0 0 24 24"
                  aria-hidden="true"
                >
                  <path d="M6 6l12 12M18 6L6 18" strokeLinecap="round" />
                </svg>
              </button>
            </div>

            <div className="h-1 w-full bg-slate-100">
              <div
                className={`h-full w-full origin-left ${
                  toast.variant === "success"
                    ? "bg-gradient-to-r from-[#22c55e] to-[#15803d]"
                    : "bg-gradient-to-r from-[#ef4444] to-[#b91c1c]"
                }`}
                style={{
                  animation: `toastProgress ${TOAST_DURATION_MS}ms linear forwards`,
                }}
              />
            </div>
          </div>
        </div>
      )}
    </ActionFeedbackContext.Provider>
  );
}

export function useActionFeedback(): ActionFeedbackContextValue {
  const ctx = useContext(ActionFeedbackContext);
  if (!ctx) {
    throw new Error(
      "useActionFeedback must be used within ActionFeedbackProvider"
    );
  }
  return ctx;
}
