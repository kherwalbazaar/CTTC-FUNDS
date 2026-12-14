"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  formatINR,
  type Loan,
  type Member,
  type Transaction,
} from "@/data/members";
import { usePermissions } from "@/lib/permissions";
import type { AppView } from "@/components/Sidebar";

interface DesktopTopBarProps {
  title: string;
  breadcrumbs: Array<{ label: string; onClick?: () => void }>;
  members: Member[];
  loans: Loan[];
  transactions: Transaction[];
  activeMonthIndex: number;
  isOnline: boolean;
  isSaving: boolean;
  hasQueuedWrite: boolean;
  lastSyncedAt: number | null;
  onNavigate: (view: AppView) => void;
  onOpenMemberDetails: (memberId: number) => void;
}

export function DesktopTopBar({
  title,
  breadcrumbs,
  members,
  loans,
  transactions,
  activeMonthIndex,
  isOnline,
  isSaving,
  hasQueuedWrite,
  lastSyncedAt,
  onNavigate,
  onOpenMemberDetails,
}: DesktopTopBarProps) {
  const { isAdmin, lockAdminMode, openAdminAuthorization } = usePermissions();
  const [searchQuery, setSearchQuery] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);

  const searchRef = useRef<HTMLDivElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);
  const accountRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (searchRef.current && !searchRef.current.contains(target)) {
        setSearchOpen(false);
      }
      if (notifRef.current && !notifRef.current.contains(target)) {
        setNotifOpen(false);
      }
      if (accountRef.current && !accountRef.current.contains(target)) {
        setAccountOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return { members: [], loans: [], transactions: [] };
    return {
      members: members
        .filter((m) => m.name.toLowerCase().includes(q))
        .slice(0, 4),
      loans: loans
        .filter(
          (l) =>
            l.memberName.toLowerCase().includes(q) ||
            l.id.toLowerCase().includes(q)
        )
        .slice(0, 4),
      transactions: transactions
        .filter(
          (t) =>
            t.memberName.toLowerCase().includes(q) ||
            t.id.toLowerCase().includes(q) ||
            t.month.toLowerCase().includes(q)
        )
        .slice(0, 4),
    };
  }, [searchQuery, members, loans, transactions]);

  const hasSearchHits =
    searchResults.members.length > 0 ||
    searchResults.loans.length > 0 ||
    searchResults.transactions.length > 0;

  const activeLoans = loans.filter((l) => l.status === "Active");
  const paidMemberIds = new Set(
    transactions
      .filter((t) => t.kind === "share" && t.monthIndex === activeMonthIndex)
      .map((t) => t.memberId)
  );
  const pendingMembersCount = members.filter(
    (m) => !paidMemberIds.has(m.id)
  ).length;

  const notificationCount =
    activeLoans.length +
    (pendingMembersCount > 0 ? 1 : 0) +
    (hasQueuedWrite ? 1 : 0);

  const syncStatusText = isSaving
    ? "Syncing…"
    : !isOnline
      ? "Offline mode"
      : hasQueuedWrite
        ? "Pending sync"
        : lastSyncedAt
          ? `Synced ${new Date(lastSyncedAt).toLocaleTimeString([], {
              hour: "2-digit",
              minute: "2-digit",
            })}`
          : "Connected";

  return (
    <header className="hidden md:flex sticky top-0 z-20 h-16 bg-gradient-to-r from-[#1e73f0] via-[#1258cf] to-[#0846b8] text-white shadow-md px-5 lg:px-6 items-center justify-between gap-4 shrink-0">
      {/* Left: Page Title & Breadcrumb */}
      <div className="min-w-0">
        <nav
          aria-label="Breadcrumb"
          className="flex items-center gap-1.5 text-[11px] font-medium text-blue-100/90 truncate"
        >
          {breadcrumbs.map((crumb, idx) => (
            <span key={crumb.label} className="inline-flex items-center gap-1.5">
              {idx > 0 && <span className="text-blue-200/60">/</span>}
              {crumb.onClick ? (
                <button
                  type="button"
                  onClick={crumb.onClick}
                  className="hover:text-white transition cursor-pointer"
                >
                  {crumb.label}
                </button>
              ) : (
                <span className="text-white font-semibold">{crumb.label}</span>
              )}
            </span>
          ))}
        </nav>
        <h1 className="text-base lg:text-lg font-black italic tracking-tight text-white drop-shadow-sm truncate">
          {title}
        </h1>
      </div>

      {/* Right: Global Search, Sync Status, Notifications, Admin Status, Account */}
      <div className="flex items-center gap-2.5 lg:gap-3 shrink-0">
        {/* Global Search */}
        <div ref={searchRef} className="relative hidden lg:block w-64 xl:w-72">
          <input
            type="text"
            value={searchQuery}
            onFocus={() => setSearchOpen(true)}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setSearchOpen(true);
            }}
            placeholder="Search members, loans, TXN..."
            className="peer w-full rounded-lg border border-white/25 bg-white/15 focus:bg-white pl-9 pr-3 py-1.5 text-xs font-medium text-white focus:text-slate-900 placeholder-blue-100 focus:placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-white/40 transition"
          />
          <svg
            className="w-4 h-4 text-blue-100 peer-focus:text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none transition-colors"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            viewBox="0 0 24 24"
            aria-hidden="true"
          >
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-3.5-3.5" strokeLinecap="round" />
          </svg>
          {searchOpen && searchQuery.trim() && (
            <div className="absolute right-0 mt-1.5 w-80 rounded-xl bg-white border border-slate-200 shadow-lg overflow-hidden z-40">
              {!hasSearchHits ? (
                <div className="px-4 py-4 text-xs text-slate-500 text-center">
                  No matching members, loans, or transactions.
                </div>
              ) : (
                <div className="max-h-80 overflow-y-auto divide-y divide-slate-100 text-xs">
                  {searchResults.members.length > 0 && (
                    <div className="p-2">
                      <div className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                        Members
                      </div>
                      {searchResults.members.map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => {
                            setSearchOpen(false);
                            setSearchQuery("");
                            onOpenMemberDetails(m.id);
                          }}
                          className="w-full text-left px-2 py-1.5 rounded-lg hover:bg-blue-50 flex items-center justify-between cursor-pointer"
                        >
                          <span className="font-medium text-slate-800 truncate">
                            {m.name}
                          </span>
                          <span className="text-blue-700 font-semibold tabular-nums">
                            {formatINR(m.amount)}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                  {searchResults.loans.length > 0 && (
                    <div className="p-2">
                      <div className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                        Loans
                      </div>
                      {searchResults.loans.map((l) => (
                        <button
                          key={l.id}
                          type="button"
                          onClick={() => {
                            setSearchOpen(false);
                            setSearchQuery("");
                            onNavigate("loan");
                          }}
                          className="w-full text-left px-2 py-1.5 rounded-lg hover:bg-blue-50 flex items-center justify-between cursor-pointer"
                        >
                          <span className="font-medium text-slate-800 truncate">
                            {l.id} &bull; {l.memberName}
                          </span>
                          <span className="text-slate-700 font-semibold tabular-nums">
                            {formatINR(l.principal)}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                  {searchResults.transactions.length > 0 && (
                    <div className="p-2">
                      <div className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                        Transactions
                      </div>
                      {searchResults.transactions.map((t) => (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => {
                            setSearchOpen(false);
                            setSearchQuery("");
                            onNavigate("transactions");
                          }}
                          className="w-full text-left px-2 py-1.5 rounded-lg hover:bg-blue-50 flex items-center justify-between cursor-pointer"
                        >
                          <span className="font-medium text-slate-800 truncate">
                            {t.id} &bull; {t.memberName}
                          </span>
                          <span className="text-emerald-700 font-semibold tabular-nums">
                            {formatINR(t.amount)}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Last Sync Status */}
        <div
          className="hidden xl:inline-flex items-center gap-1.5 rounded-lg border border-white/25 bg-white/15 px-2.5 py-1.5 text-[11px] font-medium text-white"
          title={
            lastSyncedAt
              ? `Last synchronized ${new Date(lastSyncedAt).toLocaleString()}`
              : "Synchronization status"
          }
        >
          <span
            className={`w-2 h-2 rounded-full ${
              !isOnline
                ? "bg-slate-300"
                : isSaving
                  ? "bg-blue-200 animate-pulse"
                  : "bg-emerald-300"
            }`}
          />
          <span className="whitespace-nowrap">{syncStatusText}</span>
        </div>

        {/* Notifications */}
        <div ref={notifRef} className="relative">
          <button
            type="button"
            onClick={() => setNotifOpen((prev) => !prev)}
            aria-label="Notifications"
            className="relative p-2 rounded-lg hover:bg-white/15 text-white transition cursor-pointer"
          >
            <svg className="w-5 h-5 fill-white" viewBox="0 0 24 24">
              <path d="M12 22a2.5 2.5 0 0 0 2.45-2h-4.9A2.5 2.5 0 0 0 12 22zm7-6V11a7 7 0 0 0-5.5-6.84V3.5a1.5 1.5 0 0 0-3 0v.66A7 7 0 0 0 5 11v5l-1.7 1.7a1 1 0 0 0 .7 1.7h16a1 1 0 0 0 .7-1.7L19 16z" />
            </svg>
            {notificationCount > 0 && (
              <span className="absolute top-0.5 right-0.5 min-w-[16px] h-[16px] px-1 rounded-full bg-red-600 text-white text-[10px] font-extrabold flex items-center justify-center ring-2 ring-[#135cd4]">
                {notificationCount}
              </span>
            )}
          </button>

          {notifOpen && (
            <div className="absolute right-0 mt-1.5 w-72 rounded-xl bg-white border border-slate-200 shadow-lg overflow-hidden z-40">
              <div className="px-4 py-2.5 border-b border-slate-100 flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-900">
                  Fund Alerts
                </span>
                <span className="text-[11px] text-slate-500">Live status</span>
              </div>
              <div className="p-2 space-y-1 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setNotifOpen(false);
                    onNavigate("loan");
                  }}
                  className="w-full text-left px-3 py-2 rounded-lg hover:bg-slate-50 cursor-pointer"
                >
                  <div className="font-semibold text-slate-800">
                    {activeLoans.length} Active{" "}
                    {activeLoans.length === 1 ? "Loan" : "Loans"}
                  </div>
                  <div className="text-[11px] text-slate-500">
                    1% monthly interest tracked automatically
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setNotifOpen(false);
                    onNavigate("new-payment");
                  }}
                  className="w-full text-left px-3 py-2 rounded-lg hover:bg-slate-50 cursor-pointer"
                >
                  <div className="font-semibold text-slate-800">
                    {pendingMembersCount} Pending Share{" "}
                    {pendingMembersCount === 1 ? "Collection" : "Collections"}
                  </div>
                  <div className="text-[11px] text-slate-500">
                    For the active cycle month
                  </div>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Admin Mode Indicator */}
        {isAdmin ? (
          <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/20 border border-emerald-300/60 pl-2.5 pr-1 py-0.5 text-xs font-semibold text-white">
            <span className="w-2 h-2 rounded-full bg-emerald-300 shrink-0" />
            <span className="whitespace-nowrap">Admin Mode</span>
            <button
              type="button"
              onClick={lockAdminMode}
              className="ml-1 rounded-full bg-white text-[#0a2c7a] hover:bg-blue-50 px-2.5 py-0.5 text-[11px] font-bold shadow-2xs transition cursor-pointer whitespace-nowrap"
            >
              Lock Admin Mode
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={openAdminAuthorization}
            className="inline-flex items-center gap-1.5 rounded-full border border-white/30 bg-white/15 hover:bg-white/25 px-3 py-1.5 text-xs font-semibold text-white transition whitespace-nowrap cursor-pointer"
          >
            <span className="w-2 h-2 rounded-full bg-white/75 shrink-0" />
            <span>Public Read-Only</span>
          </button>
        )}

        {/* Profile / Account Menu */}
        <div ref={accountRef} className="relative">
          <button
            type="button"
            onClick={() => setAccountOpen((prev) => !prev)}
            aria-label="Account menu"
            className="inline-flex items-center gap-2 rounded-full border border-white/30 bg-white/15 hover:bg-white/25 pl-1 pr-2.5 py-1 text-xs font-semibold text-white transition cursor-pointer"
          >
            <span className="w-6 h-6 rounded-full bg-white text-[#0a2c7a] text-[10px] font-extrabold flex items-center justify-center">
              {isAdmin ? "AD" : "PB"}
            </span>
            <span className="hidden xl:inline">
              {isAdmin ? "Administrator" : "Public Viewer"}
            </span>
          </button>

          {accountOpen && (
            <div className="absolute right-0 mt-1.5 w-56 rounded-xl bg-white border border-slate-200 shadow-lg overflow-hidden z-40 text-xs">
              <div className="px-4 py-3 border-b border-slate-100 bg-slate-50">
                <div className="font-semibold text-slate-900">
                  {isAdmin ? "Admin Mode Active" : "Public Read-Only Access"}
                </div>
                <div className="text-[11px] text-slate-500 mt-0.5">
                  {isAdmin
                    ? "Create, edit, and delete unlocked"
                    : "Sign in at Admin Panel to manage"}
                </div>
              </div>
              <div className="p-1.5 space-y-0.5">
                {isAdmin ? (
                  <button
                    type="button"
                    onClick={() => {
                      setAccountOpen(false);
                      lockAdminMode();
                    }}
                    className="w-full text-left px-3 py-2 rounded-lg hover:bg-slate-50 font-medium text-slate-700 cursor-pointer"
                  >
                    Sign Out Admin
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setAccountOpen(false);
                      openAdminAuthorization();
                    }}
                    className="block w-full text-left px-3 py-2 rounded-lg hover:bg-blue-50 font-medium text-blue-700 cursor-pointer"
                  >
                    Admin Login
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setAccountOpen(false);
                    onNavigate("reports");
                  }}
                  className="w-full text-left px-3 py-2 rounded-lg hover:bg-slate-50 font-medium text-slate-700 cursor-pointer"
                >
                  View Financial Reports
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAccountOpen(false);
                    onNavigate("why-join");
                  }}
                  className="w-full text-left px-3 py-2 rounded-lg hover:bg-slate-50 font-medium text-slate-700 cursor-pointer"
                >
                  Why Join CTTC?
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
