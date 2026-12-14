"use client";

import { useEffect, type ReactNode } from "react";
import { usePwaInstall } from "@/components/PwaInstallPrompt";
import { usePermissions } from "@/lib/permissions";
import {
  CommunityEmblem,
  DownloadIcon,
  GroupUsersIcon,
  HandshakeIcon,
  LoanWalletIcon,
  PlayStoreIcon,
  ReportsBarIcon,
  ShieldLockIcon,
  TransactionsIcon,
} from "./Icons";

export type AppView =
  | "dashboard"
  | "members"
  | "loan"
  | "create-loan"
  | "interest"
  | "transactions"
  | "reports"
  | "why-join"
  | "settings"
  | "new-payment";

interface SidebarProps {
  activeView: AppView;
  isOpen: boolean;
  isCollapsed: boolean;
  activeLoansCount: number;
  memberCount?: number;
  onNavigate: (view: AppView) => void;
  onClose: () => void;
  onCloseForModal?: () => void;
}

interface NavItem {
  id: Exclude<AppView, "new-payment" | "create-loan" | "interest" | "settings">;
  label: string;
  subtitle: string;
  badgeClass: string;
  icon: ReactNode;
}

const NAV_ITEMS: NavItem[] = [
  {
    id: "dashboard",
    label: "Dashboard",
    subtitle: "Fund overview & KPIs",
    badgeClass: "from-[#1e73f0] to-[#0846b8]",
    icon: (
      <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M3 13h8V3H3v10zm0 8h8v-6H3v6zm10 0h8V11h-8v10zm0-18v6h8V3h-8z" />
      </svg>
    ),
  },
  {
    id: "members",
    label: "Members",
    subtitle: "Details & Payment History",
    badgeClass: "from-[#8b5cf6] to-[#6d28d9]",
    icon: <GroupUsersIcon className="w-5 h-4 fill-current" />,
  },
  {
    id: "loan",
    label: "Loan",
    subtitle: "Create, 1% Interest & Settle",
    badgeClass: "from-[#f59e0b] to-[#d97706]",
    icon: <LoanWalletIcon className="w-4 h-4" />,
  },
  {
    id: "transactions",
    label: "Transactions",
    subtitle: "All shares & loan logs",
    badgeClass: "from-[#22c55e] to-[#15803d]",
    icon: <TransactionsIcon className="w-4 h-4" />,
  },
  {
    id: "reports",
    label: "Reports",
    subtitle: "12-Month Summary & Interest",
    badgeClass: "from-[#f45ca8] to-[#db2777]",
    icon: <ReportsBarIcon className="w-4 h-4 fill-current" />,
  },
  {
    id: "why-join",
    label: "Why Join CTTC?",
    subtitle: "Membership Prospectus & Benefits",
    badgeClass: "from-[#16a34a] to-[#0d9488]",
    icon: <HandshakeIcon className="w-4 h-4" />,
  },
];

function SidebarNavContent({
  activeView,
  isCollapsed,
  activeLoansCount,
  memberCount,
  onNavigate,
  onClose,
  onCloseForModal,
  showMobileHeader,
}: {
  activeView: AppView;
  isCollapsed: boolean;
  activeLoansCount: number;
  memberCount: number;
  onNavigate: (view: AppView) => void;
  onClose: () => void;
  onCloseForModal?: () => void;
  showMobileHeader?: boolean;
}) {
  const { openAdminAuthorization } = usePermissions();
  const { canShowInstallOption, openInstallPopup } = usePwaInstall();
  return (
    <div className="flex flex-col h-full bg-white text-slate-800 border-r border-blue-200/90 select-none">
      {showMobileHeader && (
        <div className="h-16 bg-gradient-to-r from-[#1e73f0] to-[#0846b8] text-white px-4 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-full bg-white p-0.5 shadow-sm shrink-0 flex items-center justify-center overflow-hidden">
              <CommunityEmblem />
            </div>
            <div className="min-w-0">
              <div className="text-sm font-bold italic leading-tight truncate">
                Our Group
              </div>
              <div className="text-[10.5px] font-semibold italic text-amber-300 truncate">
                Savings &bull; Support &bull; Prosperity
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close sidebar"
            className="p-1.5 rounded-lg hover:bg-white/15 transition cursor-pointer shrink-0"
          >
            <svg
              className="w-5 h-5"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              viewBox="0 0 24 24"
            >
              <path d="M6 6l12 12M18 6L6 18" strokeLinecap="round" />
            </svg>
          </button>
        </div>
      )}

      {!showMobileHeader && !isCollapsed && (
        <div className="px-3.5 pt-4 pb-2">
          <div className="rounded-2xl bg-[#eef5ff] border border-blue-200/80 px-3 py-2.5 flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-full bg-white p-0.5 shadow-xs ring-1 ring-blue-300 shrink-0 flex items-center justify-center overflow-hidden">
              <CommunityEmblem />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-extrabold italic text-[#0a2c7a] leading-tight truncate">
                Our Group
              </div>
              <div className="text-[10px] font-semibold text-[#15459e] truncate">
                {memberCount} Members &bull; Oct 2026 &ndash; Sep 2027
              </div>
            </div>
          </div>
        </div>
      )}

      <nav
        aria-label="Sidebar navigation"
        className="flex-1 px-2.5 py-3 space-y-1.5 overflow-y-auto"
      >
        {!isCollapsed && (
          <div className="px-2 pb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
            Navigation
          </div>
        )}

        {NAV_ITEMS.map((item) => {
          const isActive =
            activeView === item.id ||
            (activeView === "new-payment" && item.id === "transactions") ||
            ((activeView === "create-loan" || activeView === "interest") &&
              item.id === "loan");
          return (
            <button
              key={item.id}
              type="button"
              title={isCollapsed ? item.label : undefined}
              onClick={() => {
                onNavigate(item.id);
                onClose();
              }}
              className={`group w-full flex items-center ${
                isCollapsed ? "justify-center px-1.5" : "gap-3 px-2.5"
              } py-2 rounded-xl text-left transition cursor-pointer ${
                isActive
                  ? "bg-[#e6f0ff] text-[#0a2c7a] ring-1 ring-blue-300/90 shadow-2xs"
                  : "text-slate-700 hover:bg-[#f3f8ff] hover:text-[#0a2c7a]"
              }`}
            >
              <span
                className={`w-9 h-9 rounded-xl bg-gradient-to-b ${item.badgeClass} text-white flex items-center justify-center shrink-0 shadow-xs transition-transform group-hover:scale-105`}
              >
                {item.icon}
              </span>
              {!isCollapsed && (
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-[13px] font-bold tracking-tight truncate">
                      {item.label}
                    </span>
                    {item.id === "loan" && activeLoansCount > 0 && (
                      <span className="px-1.5 py-0.2 rounded-full bg-amber-100 text-amber-800 border border-amber-300 text-[10px] font-bold tabular-nums">
                        {activeLoansCount}
                      </span>
                    )}
                  </div>
                  <div className="text-[10px] font-medium text-slate-500 truncate">
                    {item.subtitle}
                  </div>
                </div>
              )}
              {!isCollapsed && isActive && (
                <span className="w-1.5 h-6 rounded-full bg-[#1976f2] shrink-0" />
              )}
            </button>
          );
        })}

        <div className="pt-3 mt-2 border-t border-blue-100">
          {!isCollapsed && (
            <div className="px-2 pb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Admin
            </div>
          )}
          <button
            type="button"
            onClick={() => {
              (onCloseForModal ?? onClose)();
              openAdminAuthorization();
            }}
            className="w-full group flex items-center gap-3 px-2.5 py-2 rounded-2xl text-left text-slate-700 hover:bg-blue-50/80 border border-transparent hover:border-blue-200 transition-all cursor-pointer"
          >
            <span className="w-9 h-9 rounded-xl bg-gradient-to-b from-slate-700 to-slate-900 text-white flex items-center justify-center shrink-0 shadow-xs">
              <ShieldLockIcon className="w-4 h-4" />
            </span>
            {!isCollapsed && (
              <div className="min-w-0 flex-1">
                <div className="text-[13px] font-bold tracking-tight truncate">
                  Admin Login
                </div>
                <div className="text-[10px] font-medium text-slate-500 truncate">
                  Authorized Management Panel
                </div>
              </div>
            )}
          </button>
        </div>
      </nav>

      {(canShowInstallOption || !isCollapsed) && (
        <div className="p-3 border-t border-blue-100 space-y-2.5">
          {canShowInstallOption && (
            <button
              type="button"
              onClick={() => {
                (onCloseForModal ?? onClose)();
                openInstallPopup();
              }}
              className="w-full group flex items-center gap-3 px-2.5 py-2 rounded-2xl text-left bg-emerald-50 text-emerald-900 hover:bg-emerald-100 border border-emerald-200/90 transition-all cursor-pointer"
            >
              <span className="w-9 h-9 rounded-xl bg-white border border-emerald-200 flex items-center justify-center shrink-0 shadow-xs">
                <PlayStoreIcon className="w-5 h-5" />
              </span>
              {!isCollapsed && (
                <>
                  <div className="min-w-0 flex-1">
                    <div className="text-[13px] font-bold tracking-tight truncate">
                      Download as APK
                    </div>
                    <div className="text-[10px] font-medium text-emerald-700 truncate">
                      Install Android / Desktop App
                    </div>
                  </div>
                  <span className="w-8 h-8 rounded-lg bg-emerald-600 text-white flex items-center justify-center shrink-0 shadow-2xs">
                    <DownloadIcon className="w-4 h-4" />
                  </span>
                </>
              )}
            </button>
          )}
          {!isCollapsed && (
            <div className="rounded-xl bg-[#eef5ff] border border-blue-200/80 px-3 py-2 text-center">
              <div className="text-[11px] font-extrabold italic text-[#0c3582]">
                Save Together &bull; Grow Together
              </div>
              <div className="text-[10px] font-semibold text-[#15459e] mt-0.5">
                12-Month Cycle: Oct 2026 &ndash; Sep 2027
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export function Sidebar({
  activeView,
  isOpen,
  isCollapsed,
  activeLoansCount,
  memberCount = 0,
  onNavigate,
  onClose,
  onCloseForModal,
}: SidebarProps) {
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  return (
    <>
      {/* Collapsible / Docked Desktop Sidebar */}
      <aside
        className={`hidden md:flex md:flex-col md:shrink-0 md:sticky md:top-16 md:h-[calc(100vh-4rem)] transition-all duration-300 z-20 ${
          isCollapsed ? "md:w-[76px]" : "md:w-64"
        }`}
      >
        <SidebarNavContent
          activeView={activeView}
          isCollapsed={isCollapsed}
          activeLoansCount={activeLoansCount}
          memberCount={memberCount}
          onNavigate={onNavigate}
          onClose={onClose}
          onCloseForModal={onCloseForModal}
        />
      </aside>

      {/* Mobile Slide-Over Drawer */}
      <div
        aria-hidden={!isOpen}
        className={`fixed inset-0 z-50 md:hidden transition-opacity duration-300 ease-in-out ${
          isOpen
            ? "opacity-100 pointer-events-auto"
            : "opacity-0 pointer-events-none"
        }`}
      >
        <div
          className="fixed inset-0 bg-slate-900/45 backdrop-blur-[1px]"
          onClick={onClose}
          aria-hidden="true"
        />
        <aside
          className={`fixed inset-y-0 left-0 w-72 max-w-[82vw] h-full shadow-2xl z-10 transform transition-transform duration-300 ease-in-out ${
            isOpen ? "translate-x-0" : "-translate-x-full"
          }`}
        >
          <SidebarNavContent
            activeView={activeView}
            isCollapsed={false}
            activeLoansCount={activeLoansCount}
            memberCount={memberCount}
            onNavigate={onNavigate}
            onClose={onClose}
            onCloseForModal={onCloseForModal}
            showMobileHeader
          />
        </aside>
      </div>
    </>
  );
}
