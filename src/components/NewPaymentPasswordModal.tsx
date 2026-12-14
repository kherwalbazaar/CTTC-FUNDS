"use client";

import { useEffect, useState, type FormEvent } from "react";

interface NewPaymentPasswordModalProps {
  title?: string;
  description?: string;
  submitLabel?: string;
  submittingLabel?: string;
  onSuccess: (pin: string) => Promise<void>;
  onClose: () => void;
}

export function NewPaymentPasswordModal({
  title = "Admin Authorization Required",
  description = "This action requires administrator permission. Enter the security PIN to continue.",
  submitLabel = "Unlock Admin Access",
  submittingLabel = "Verifying…",
  onSuccess,
  onClose,
}: NewPaymentPasswordModalProps) {
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setError("");
    try {
      await onSuccess(password);
    } catch (submitError) {
      setError(
        submitError instanceof Error
          ? submitError.message
          : "The PIN could not be verified. Please try again."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="payment-password-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
    >
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-slate-900/50 backdrop-blur-[2px]"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Modal Card */}
      <div className="relative z-10 w-full max-w-md rounded-3xl bg-white border border-blue-200 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="bg-gradient-to-r from-[#1e73f0] via-[#1258cf] to-[#0846b8] text-white px-5 py-4 flex items-start justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-white/15 border border-white/25 flex items-center justify-center shrink-0 mt-0.5">
              <svg
                className="w-5 h-5 text-amber-300"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                viewBox="0 0 24 24"
                aria-hidden="true"
              >
                <rect x="4" y="11" width="16" height="10" rx="2.5" />
                <path d="M8 11V7.5a4 4 0 0 1 8 0V11" strokeLinecap="round" />
              </svg>
            </div>
            <div className="min-w-0">
              <h2
                id="payment-password-title"
                className="text-base font-bold tracking-tight"
              >
                {title}
              </h2>
              <p className="text-[11px] font-normal text-blue-100 leading-snug mt-0.5">
                {description}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close popup"
            className="p-1.5 rounded-lg hover:bg-white/15 transition cursor-pointer shrink-0"
          >
            <svg
              className="w-5 h-5"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.4"
              viewBox="0 0 24 24"
            >
              <path d="M6 6l12 12M18 6L6 18" strokeLinecap="round" />
            </svg>
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div>
            <label
              htmlFor="payment-access-password"
              className="block text-xs font-normal text-[#0c3582] mb-1.5"
            >
              Security PIN
            </label>
            <div className="relative">
              <input
                id="payment-access-password"
                type={showPassword ? "text" : "password"}
                autoFocus
                required
                autoComplete="off"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (error) setError("");
                }}
                placeholder="Enter security PIN"
                className={`w-full rounded-xl border bg-[#f8fbff] pl-3.5 pr-10 py-2.5 text-sm font-light text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 transition ${
                  error
                    ? "border-red-400 focus:ring-red-300"
                    : "border-blue-200 focus:ring-blue-400"
                }`}
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-[#0c3582] transition cursor-pointer"
              >
                {showPassword ? (
                  <svg
                    className="w-4 h-4"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    viewBox="0 0 24 24"
                  >
                    <path d="M17.94 17.94A10.94 10.94 0 0 1 12 20c-5 0-9.27-3.11-11-8a11.4 11.4 0 0 1 5.06-5.94M9.9 4.24A10.8 10.8 0 0 1 12 4c5 0 9.27 3.11 11 8a11.3 11.3 0 0 1-4.18 5.26M1 1l22 22" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                ) : (
                  <svg
                    className="w-4 h-4"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    viewBox="0 0 24 24"
                  >
                    <path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7-11-7-11-7z" />
                    <circle cx="12" cy="12" r="3" />
                  </svg>
                )}
              </button>
            </div>

            {error && (
              <p className="mt-2 rounded-lg bg-red-50 border border-red-200 px-3 py-1.5 text-[11px] font-light text-red-600">
                {error}
              </p>
            )}
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-normal text-slate-600 hover:bg-slate-50 transition cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-5 py-2 rounded-xl bg-gradient-to-b from-[#1e88ff] to-[#0b5ed7] hover:brightness-105 text-white text-xs font-normal shadow-sm inline-flex items-center gap-1.5 transition cursor-pointer disabled:cursor-not-allowed disabled:opacity-50"
            >
              <span>{isSubmitting ? submittingLabel : submitLabel}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
