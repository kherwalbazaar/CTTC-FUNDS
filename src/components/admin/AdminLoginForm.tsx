"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { CommunityEmblem, ShieldLockIcon } from "@/components/Icons";
import { loginAdminWithCredentials } from "@/lib/firebase";

interface AdminLoginFormProps {
  variant?: "page" | "modal";
  onClose?: () => void;
}

export function AdminLoginForm({
  variant = "page",
  onClose,
}: AdminLoginFormProps) {
  const router = useRouter();
  const [loginId, setLoginId] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const trimmedId = loginId.trim();
    if (!trimmedId) {
      setError("Please enter your Administrator Login ID.");
      return;
    }
    if (!password) {
      setError("Please enter your password.");
      return;
    }

    setError("");
    setSubmitting(true);
    try {
      await loginAdminWithCredentials(trimmedId, password);
      router.replace("/admin/dashboard");
      router.refresh();
      return;
    } catch (err) {
      setSubmitting(false);
      setError(
        err instanceof Error
          ? err.message
          : "Unable to sign in. Please try again."
      );
    }
  };

  const card = (
    <div
      className={`w-full max-w-md rounded-2xl bg-white border border-blue-200/90 ${
        variant === "modal" ? "shadow-2xl" : "shadow-lg"
      } overflow-hidden`}
    >
      {/* Header Branding */}
      <div className="bg-gradient-to-r from-[#0a2c7a] via-[#1258cf] to-[#1976f2] px-6 py-5 text-white flex items-center justify-between gap-3">
        <div className="flex items-center gap-3.5 min-w-0">
          <div className="w-12 h-12 rounded-xl bg-white p-1 shadow-sm flex items-center justify-center shrink-0">
            <CommunityEmblem />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-emerald-300">
              <ShieldLockIcon className="w-3.5 h-3.5" />
              <span>Protected Admin Portal</span>
            </div>
            <h1 className="text-xl font-extrabold tracking-tight truncate">
              CTTC FUNDS Admin
            </h1>
            <p className="text-xs text-blue-100 truncate">
              Together We Grow, Together We Prosper.
            </p>
          </div>
        </div>
        {variant === "modal" && onClose && (
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            aria-label="Close Admin Login dialog"
            className="p-1.5 rounded-lg text-white/80 hover:text-white hover:bg-white/15 disabled:opacity-50 transition cursor-pointer shrink-0"
          >
            <svg
              className="w-5 h-5"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.4"
              viewBox="0 0 24 24"
              aria-hidden="true"
            >
              <path d="M6 6l12 12M18 6L6 18" strokeLinecap="round" />
            </svg>
          </button>
        )}
      </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div className="space-y-1">
            <h2 className="text-base font-bold text-slate-900">
              Administrator Sign In
            </h2>
            <p className="text-xs text-slate-500">
              Sign in with your authorized Login ID and Password to manage
              members, collections, loans, and reports.
            </p>
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-lg bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs font-semibold text-red-700"
            >
              {error}
            </div>
          )}

          <div>
            <label
              htmlFor="admin-login-id"
              className="block text-xs font-semibold text-slate-700 mb-1.5"
            >
              Login ID
            </label>
            <input
              id="admin-login-id"
              name="loginId"
              type="text"
              autoComplete="username"
              autoFocus
              disabled={submitting}
              value={loginId}
              onChange={(e) => {
                setLoginId(e.target.value);
                if (error) setError("");
              }}
              placeholder="Enter administrator Login ID"
              className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:opacity-60"
            />
          </div>

          <div>
            <label
              htmlFor="admin-password"
              className="block text-xs font-semibold text-slate-700 mb-1.5"
            >
              Password
            </label>
            <div className="relative">
              <input
                id="admin-password"
                name="password"
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                disabled={submitting}
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (error) setError("");
                }}
                placeholder="Enter password"
                className="w-full rounded-lg border border-slate-300 bg-white pl-3.5 pr-16 py-2.5 text-sm font-medium text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:opacity-60"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md px-2 py-1 text-xs font-semibold text-blue-700 hover:bg-blue-50 cursor-pointer"
              >
                {showPassword ? "Hide" : "Show"}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-lg bg-[#1976f2] hover:bg-[#0e58cf] disabled:opacity-60 text-white text-sm font-semibold py-2.5 shadow-xs transition flex items-center justify-center gap-2 cursor-pointer"
          >
            {submitting && (
              <span
                aria-hidden="true"
                className="w-4 h-4 rounded-full border-2 border-white/40 border-t-white animate-spin"
              />
            )}
            <span>{submitting ? "Signing In..." : "Sign In"}</span>
          </button>

          <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs">
            {variant === "modal" && onClose ? (
              <button
                type="button"
                disabled={submitting}
                onClick={onClose}
                className="font-semibold text-slate-600 hover:text-blue-700 disabled:opacity-50 transition cursor-pointer"
              >
                Cancel
              </button>
            ) : (
              <Link
                href="/"
                className="font-semibold text-slate-600 hover:text-blue-700 transition"
              >
                &larr; Back to Public View
              </Link>
            )}
            <span className="text-[11px] text-slate-400">
              Protected Session
            </span>
          </div>
        </form>
      </div>
  );

  if (variant === "modal") {
    return card;
  }

  return (
    <div className="min-h-screen w-full bg-gradient-to-br from-[#eef5ff] via-white to-[#e7faed] flex flex-col items-center justify-center p-4">
      {card}
    </div>
  );
}
