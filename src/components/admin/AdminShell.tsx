"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Suspense, useState, type ReactNode } from "react";
import { getCycleMonth, getMemberBillingForMonth } from "@/data/members";
import {
  CommunityEmblem,
  GroupUsersIcon,
  HamburgerIcon,
  LoanWalletIcon,
  ReportsBarIcon,
  SettingsGearIcon,
  ShieldLockIcon,
  TransactionsIcon,
} from "@/components/Icons";
import { usePermissions } from "@/lib/permissions";
import { useAdminWorkspace } from "./AdminWorkspaceProvider";

const ADMIN_NAV_ITEMS = [
  {
    href: "/admin/dashboard",
    label: "Admin Dashboard",
    icon: (
      <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M3 13h8V3H3v10zm0 8h8v-6H3v6zm10 0h8V11h-8v10zm0-18v6h8V3h-8z" />
      </svg>
    ),
  },
  {
    href: "/admin/members",
    label: "Members",
    icon: <GroupUsersIcon className="w-4 h-4 fill-current" />,
  },
  {
    href: "/admin/funds",
    label: "Fund Management",
    icon: (
      <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2.1" viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="12" cy="12" r="9" />
        <path d="M9 8h6M9 11.5h6M11 11.5c1.8 0 2.5 1 2.5 2.2 0 1.4-1.1 2.3-2.5 2.3H9.5l3.5 3.5" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    ),
  },
  {
    href: "/admin/transactions",
    label: "Transactions",
    icon: <TransactionsIcon className="w-4 h-4" />,
  },
  {
    href: "/admin/loans",
    label: "Loan Management",
    icon: <LoanWalletIcon className="w-4 h-4" />,
  },
  {
    href: "/admin/interest",
    label: "Interest Management",
    icon: (
      <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2.1" viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="12" cy="12" r="9" />
        <path d="M9 15l6-6" strokeLinecap="round" />
        <circle cx="9.2" cy="9.2" r="1" fill="currentColor" />
        <circle cx="14.8" cy="14.8" r="1" fill="currentColor" />
      </svg>
    ),
  },
  {
    href: "/admin/reports",
    label: "Reports",
    icon: <ReportsBarIcon className="w-4 h-4 fill-current" />,
  },
  {
    href: "/admin/settings",
    label: "Admin Settings",
    icon: <SettingsGearIcon className="w-4 h-4 fill-current" />,
  },
];

function getPageTitle(pathname: string): string {
  const match = ADMIN_NAV_ITEMS.find((item) => pathname.startsWith(item.href));
  return match?.label ?? "Admin Panel";
}

function AdminHeaderBar({
  pageTitle,
  isDashboard,
  onOpenMobileMenu,
  isOnline,
  isSaving,
  adminLoginId,
  adminRole,
  onLogout,
}: {
  pageTitle: string;
  isDashboard: boolean;
  onOpenMobileMenu: () => void;
  isOnline: boolean;
  isSaving: boolean;
  adminLoginId: string;
  adminRole: string;
  onLogout: () => void;
}) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { sortedMembers, activeMonthIndex, loans } = useAdminWorkspace();

  const memberIdParam = pathname.startsWith("/admin/members")
    ? searchParams.get("memberId")
    : null;
  const parsedMemberId = memberIdParam ? Number(memberIdParam) : null;
  const selectedMember =
    parsedMemberId && Number.isFinite(parsedMemberId)
      ? sortedMembers.find((m) => m.id === parsedMemberId) ?? null
      : null;
  const selectedMemberRank = selectedMember
    ? sortedMembers.findIndex((m) => m.id === selectedMember.id) + 1
    : null;
  const selectedMemberBilling = selectedMember
    ? getMemberBillingForMonth(selectedMember, activeMonthIndex, loans)
    : null;

  return (
    <>
      <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
        {isDashboard ? (
          <button
            type="button"
            onClick={onOpenMobileMenu}
            aria-label="Open admin menu"
            className="md:hidden p-1.5 rounded-lg hover:bg-white/15 cursor-pointer shrink-0"
          >
            <HamburgerIcon className="w-6 h-6" />
          </button>
        ) : (
          <Link
            href={selectedMember ? "/admin/members" : "/admin/dashboard"}
            aria-label={
              selectedMember ? "Back to Members" : "Back to Admin Dashboard"
            }
            className="md:hidden p-1.5 rounded-xl bg-white hover:bg-blue-50 text-[#0a2c7a] shadow-sm transition shrink-0"
          >
            <svg
              className="w-4 h-4"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.6"
              strokeLinecap="round"
              strokeLinejoin="round"
              viewBox="0 0 24 24"
              aria-hidden="true"
            >
              <path d="M19 12H5M12 19l-7-7 7-7" />
            </svg>
          </Link>
        )}

        {selectedMember ? (
          <>
            <div className="md:hidden leading-tight min-w-0">
              <h1 className="text-[16px] sm:text-[19px] font-black italic tracking-tight drop-shadow-sm truncate">
                {selectedMember.name}
              </h1>
              <div className="text-[9.5px] sm:text-[10px] font-medium italic text-amber-300 tracking-wide truncate">
                Member #{selectedMemberRank} &bull;{" "}
                {getCycleMonth(activeMonthIndex).short}
              </div>
            </div>
            <div className="hidden md:block min-w-0">
              <div className="text-[11px] text-blue-100 truncate">
                CTTC FUNDS &rsaquo; Admin Panel
              </div>
              <h1 className="text-base sm:text-lg font-bold tracking-tight truncate">
                {pageTitle}
              </h1>
            </div>
          </>
        ) : (
          <div className="min-w-0">
            <div className="text-[11px] text-blue-100 truncate">
              CTTC FUNDS &rsaquo; Admin Panel
            </div>
            <h1 className="text-base sm:text-lg font-bold tracking-tight truncate">
              {pageTitle}
            </h1>
          </div>
        )}
      </div>

      <div className="flex items-center gap-2 sm:gap-3 shrink-0">
        {selectedMember && selectedMemberBilling && (
          <div className="md:hidden shrink-0">
            {selectedMemberBilling.activeLoans.length > 0 ? (
              <span className="bg-amber-100 text-amber-900 border border-amber-300 text-[10.5px] font-bold px-2.5 py-1 rounded-full shadow-sm whitespace-nowrap">
                {`${selectedMemberBilling.activeLoans.length}Loans`}
              </span>
            ) : (
              <span className="bg-white/15 text-white border border-white/25 text-[10.5px] font-bold px-2.5 py-1 rounded-full shadow-sm whitespace-nowrap">
                No any Loans
              </span>
            )}
          </div>
        )}

        <span
          className={`hidden sm:inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold border ${
            isOnline
              ? "bg-emerald-500/20 border-emerald-300/60 text-white"
              : "bg-slate-800/40 border-white/25 text-blue-100"
          }`}
        >
          <span
            className={`w-1.5 h-1.5 rounded-full ${
              isOnline ? "bg-emerald-300" : "bg-slate-300"
            }`}
          />
          <span>{isSaving ? "Saving..." : isOnline ? "Synced" : "Offline"}</span>
        </span>

        <span className="hidden lg:inline-flex items-center gap-1.5 rounded-full bg-white/15 border border-white/25 px-3 py-1 text-xs font-semibold">
          <ShieldLockIcon className="w-3.5 h-3.5 text-emerald-300" />
          <span>
            {adminLoginId} ({adminRole})
          </span>
        </span>

        <button
          type="button"
          onClick={onLogout}
          className={`${
            selectedMember ? "hidden md:inline-flex" : "inline-flex"
          } rounded-lg bg-white text-[#0a2c7a] hover:bg-blue-50 px-3 py-1.5 text-xs font-bold shadow-2xs transition cursor-pointer`}
        >
          Logout
        </button>
      </div>
    </>
  );
}

export function AdminShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { lockAdminMode } = usePermissions();
  const {
    adminLoginId,
    adminRole,
    isOnline,
    isSaving,
    dataError,
    saveError,
    queuedWrite,
    syncQueuedChanges,
  } = useAdminWorkspace();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const pageTitle = getPageTitle(pathname);
  const isDashboard = pathname === "/admin/dashboard" || pathname === "/admin";

  const navContent = (onItemClick?: () => void) => (
    <div className="flex flex-col h-full bg-white border-r border-slate-200 select-none">
      <div className="h-16 bg-gradient-to-r from-[#0a2c7a] via-[#1258cf] to-[#1976f2] text-white px-4 flex items-center gap-2.5 shrink-0">
        <div className="w-9 h-9 rounded-lg bg-white p-0.5 flex items-center justify-center shrink-0">
          <CommunityEmblem />
        </div>
        <div className="min-w-0">
          <div className="text-sm font-extrabold tracking-tight truncate">
            CTTC Admin
          </div>
          <div className="text-[10px] text-emerald-300 font-semibold truncate">
            Authorized Management
          </div>
        </div>
      </div>

      <nav
        aria-label="Admin sidebar navigation"
        className="flex-1 px-2.5 py-4 space-y-1 overflow-y-auto"
      >
        <div className="px-2.5 pb-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
          Management
        </div>
        {ADMIN_NAV_ITEMS.map((item) => {
          const active = pathname.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={onItemClick}
              className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-[13px] font-medium transition ${
                active
                  ? "bg-blue-50 text-blue-700 font-semibold border border-blue-200/80"
                  : "text-slate-600 hover:bg-slate-100 hover:text-slate-900 border border-transparent"
              }`}
            >
              <span className={active ? "text-blue-600" : "text-slate-400"}>
                {item.icon}
              </span>
              <span className="truncate">{item.label}</span>
            </Link>
          );
        })}

        <div className="pt-4 mt-3 border-t border-slate-200 space-y-1">
          <button
            type="button"
            onClick={() => {
              onItemClick?.();
              lockAdminMode();
            }}
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-[13px] font-semibold text-red-600 hover:bg-red-50 transition cursor-pointer text-left"
          >
            <ShieldLockIcon className="w-4 h-4" />
            <span>Exit</span>
          </button>
        </div>
      </nav>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#eef5ff] md:bg-slate-50 text-slate-900">
      {/* Desktop Admin Sidebar */}
      <aside className="hidden md:flex md:w-64 md:flex-col md:sticky md:top-0 md:h-screen shrink-0 z-30">
        {navContent()}
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 md:hidden">
          <div
            className="fixed inset-0 bg-slate-900/45"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="fixed inset-y-0 left-0 w-64 max-w-[82vw] z-10 shadow-xl">
            {navContent(() => setMobileMenuOpen(false))}
          </aside>
        </div>
      )}

      <div className="flex-1 min-w-0 flex flex-col">
        {/* Admin Top Header */}
        <header className="sticky top-0 z-20 h-16 bg-gradient-to-r from-[#0a2c7a] via-[#1258cf] to-[#1976f2] text-white px-3 sm:px-6 flex items-center justify-between gap-2 sm:gap-3 shadow-sm">
          <Suspense
            fallback={
              <div className="flex-1 min-w-0">
                <div className="text-[11px] text-blue-100 truncate">
                  CTTC FUNDS &rsaquo; Admin Panel
                </div>
                <h1 className="text-base sm:text-lg font-bold tracking-tight truncate">
                  {pageTitle}
                </h1>
              </div>
            }
          >
            <AdminHeaderBar
              pageTitle={pageTitle}
              isDashboard={isDashboard}
              onOpenMobileMenu={() => setMobileMenuOpen(true)}
              isOnline={isOnline}
              isSaving={isSaving}
              adminLoginId={adminLoginId}
              adminRole={adminRole}
              onLogout={lockAdminMode}
            />
          </Suspense>
        </header>

        {/* Status Banners */}
        {(dataError || saveError || queuedWrite) && (
          <div className="px-4 sm:px-6 pt-4 space-y-2">
            {dataError && (
              <div className="rounded-lg bg-red-50 border border-red-200 px-4 py-2 text-xs font-semibold text-red-700">
                {dataError}
              </div>
            )}
            {saveError && (
              <div className="rounded-lg bg-red-50 border border-red-200 px-4 py-2 text-xs font-semibold text-red-700">
                {saveError}
              </div>
            )}
            {queuedWrite && isOnline && (
              <div className="rounded-lg bg-blue-50 border border-blue-200 px-4 py-2 flex items-center justify-between text-xs font-semibold text-blue-800">
                <span>Offline changes waiting to sync to Firestore.</span>
                <button
                  type="button"
                  onClick={syncQueuedChanges}
                  className="rounded-md bg-blue-600 text-white px-3 py-1 text-xs font-semibold cursor-pointer"
                >
                  Sync Now
                </button>
              </div>
            )}
          </div>
        )}

        <main className="flex-1 min-w-0">{children}</main>
      </div>
    </div>
  );
}
