"use client";

import type { ReactNode } from "react";
import type { AppView } from "@/components/Sidebar";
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
} from "@/components/Icons";

interface DesktopSidebarProps {
  activeView: AppView | "member-details";
  isCollapsed: boolean;
  onToggleCollapse: () => void;
  onNavigate: (view: AppView) => void;
  activeLoansCount: number;
  memberCount: number;
}

interface DesktopNavItem {
  id: AppView;
  label: string;
  icon: ReactNode;
  badge?: number;
}

export function DesktopSidebar({
  activeView,
  isCollapsed,
  onToggleCollapse,
  onNavigate,
  activeLoansCount,
  memberCount,
}: DesktopSidebarProps) {
  const { openAdminAuthorization } = usePermissions();
  const { canShowInstallOption, openInstallPopup } = usePwaInstall();
  const navItems: DesktopNavItem[] = [
    {
      id: "dashboard",
      label: "Dashboard",
      icon: (
        <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M3 13h8V3H3v10zm0 8h8v-6H3v6zm10 0h8V11h-8v10zm0-18v6h8V3h-8z" />
        </svg>
      ),
    },
    {
      id: "members",
      label: "Members",
      badge: memberCount > 0 ? memberCount : undefined,
      icon: <GroupUsersIcon className="w-4 h-4 fill-current" />,
    },
    {
      id: "new-payment",
      label: "Fund Collection",
      icon: (
        <svg
          className="w-4 h-4"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.1"
          viewBox="0 0 24 24"
          aria-hidden="true"
        >
          <circle cx="12" cy="12" r="9" />
          <path d="M9 8h6M9 11.5h6M11 11.5c1.8 0 2.5 1 2.5 2.2 0 1.4-1.1 2.3-2.5 2.3H9.5l3.5 3.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      ),
    },
    {
      id: "transactions",
      label: "Transactions",
      icon: <TransactionsIcon className="w-4 h-4" />,
    },
    {
      id: "loan",
      label: "Loans",
      badge: activeLoansCount > 0 ? activeLoansCount : undefined,
      icon: <LoanWalletIcon className="w-4 h-4" />,
    },
    {
      id: "interest",
      label: "Interest Management",
      icon: (
        <svg
          className="w-4 h-4"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.1"
          viewBox="0 0 24 24"
          aria-hidden="true"
        >
          <circle cx="12" cy="12" r="9" />
          <path d="M9 15l6-6" strokeLinecap="round" />
          <circle cx="9.2" cy="9.2" r="1" fill="currentColor" />
          <circle cx="14.8" cy="14.8" r="1" fill="currentColor" />
        </svg>
      ),
    },
    {
      id: "reports",
      label: "Reports",
      icon: <ReportsBarIcon className="w-4 h-4 fill-current" />,
    },
    {
      id: "why-join",
      label: "Why Join CTTC?",
      icon: <HandshakeIcon className="w-4 h-4" />,
    },
  ];

  const isItemActive = (itemId: AppView) => {
    if (activeView === itemId) return true;
    if (activeView === "member-details" && itemId === "members") return true;
    if (activeView === "create-loan" && itemId === "loan") return true;
    return false;
  };

  return (
    <aside
      className={`hidden md:flex md:flex-col md:shrink-0 md:sticky md:top-0 md:h-screen bg-white border-r border-slate-200 transition-all duration-200 z-30 ${
        isCollapsed ? "md:w-[74px]" : "md:w-64"
      }`}
    >
      {/* Brand Header */}
      <div
        className={`h-16 bg-gradient-to-r from-[#1e73f0] to-[#1258cf] text-white px-3 flex items-center ${
          isCollapsed ? "justify-center" : "justify-between"
        } gap-2 shrink-0 shadow-md`}
      >
        <button
          type="button"
          onClick={() => onNavigate("dashboard")}
          className="flex items-center gap-2.5 min-w-0 text-left cursor-pointer"
          title="CTTC FUNDS Dashboard"
        >
          <div className="w-9 h-9 rounded-full bg-white p-0.5 shadow-sm ring-2 ring-white/40 shrink-0 flex items-center justify-center overflow-hidden">
            <CommunityEmblem />
          </div>
          {!isCollapsed && (
            <div className="min-w-0">
              <div className="text-sm font-black italic tracking-tight text-white drop-shadow-sm truncate">
                CTTC FUNDS
              </div>
              <div className="text-[10px] font-medium text-blue-100 truncate">
                Savings &bull; Support &bull; Prosperity
              </div>
            </div>
          )}
        </button>

        {!isCollapsed && (
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label="Collapse sidebar"
            title="Collapse sidebar"
            className="p-1.5 rounded-lg text-white/80 hover:text-white hover:bg-white/15 transition cursor-pointer shrink-0"
          >
            <svg
              className="w-4 h-4"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              viewBox="0 0 24 24"
            >
              <path
                d="M15 18l-6-6 6-6"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </button>
        )}
      </div>

      {isCollapsed && (
        <div className="pt-2.5 px-2 flex justify-center">
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label="Expand sidebar"
            title="Expand sidebar"
            className="w-full py-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 flex items-center justify-center transition cursor-pointer"
          >
            <svg
              className="w-4 h-4"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              viewBox="0 0 24 24"
            >
              <path
                d="M9 18l6-6-6-6"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </button>
        </div>
      )}

      {/* Navigation Links */}
      <nav
        aria-label="Desktop sidebar navigation"
        className="flex-1 px-2.5 py-4 space-y-1 overflow-y-auto"
      >
        {!isCollapsed && (
          <div className="px-2.5 pb-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
            Public
          </div>
        )}
        {navItems.map((item) => {
          const active = isItemActive(item.id);
          return (
            <button
              key={item.id}
              type="button"
              title={isCollapsed ? item.label : undefined}
              onClick={() => onNavigate(item.id)}
              className={`w-full flex items-center ${
                isCollapsed ? "justify-center px-2" : "justify-between px-3"
              } py-2.5 rounded-lg text-[13px] font-medium transition cursor-pointer ${
                active
                  ? "bg-blue-50 text-blue-700 font-semibold border border-blue-200/80"
                  : "text-slate-600 hover:bg-slate-100/80 hover:text-slate-900 border border-transparent"
              }`}
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <span
                  className={`shrink-0 ${
                    active ? "text-blue-600" : "text-slate-400"
                  }`}
                >
                  {item.icon}
                </span>
                {!isCollapsed && (
                  <span className="truncate">{item.label}</span>
                )}
              </span>
              {!isCollapsed && item.badge !== undefined && (
                <span
                  className={`ml-2 px-1.5 py-0.5 rounded-md text-[10px] font-semibold tabular-nums ${
                    active
                      ? "bg-blue-100 text-blue-700"
                      : "bg-slate-100 text-slate-600"
                  }`}
                >
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}

        <div className="pt-4 mt-3 border-t border-slate-200">
          {!isCollapsed && (
            <div className="px-2.5 pb-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Admin
            </div>
          )}
          <button
            type="button"
            onClick={openAdminAuthorization}
            title={isCollapsed ? "Admin Login" : undefined}
            className={`w-full flex items-center ${
              isCollapsed ? "justify-center px-2" : "justify-between px-3"
            } py-2.5 rounded-lg text-[13px] font-medium text-slate-700 hover:bg-blue-50/70 hover:text-blue-700 border border-transparent hover:border-blue-200/80 transition cursor-pointer`}
          >
            <span className="flex items-center gap-2.5 min-w-0">
              <span className="shrink-0 text-slate-500">
                <ShieldLockIcon className="w-4 h-4" />
              </span>
              {!isCollapsed && (
                <span className="truncate">Admin Login</span>
              )}
            </span>
          </button>
        </div>
      </nav>

      {/* Download as APK & Cycle Footer */}
      {(canShowInstallOption || !isCollapsed) && (
        <div className="p-3 border-t border-slate-200 space-y-2.5">
          {canShowInstallOption && (
            <button
              type="button"
              onClick={openInstallPopup}
              title={isCollapsed ? "Download as APK" : undefined}
              className={`w-full flex items-center ${
                isCollapsed ? "justify-center px-2" : "justify-between px-3"
              } py-2.5 rounded-lg text-[13px] font-semibold bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200/90 transition cursor-pointer`}
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <span className="w-5 h-5 rounded bg-white border border-emerald-200 flex items-center justify-center shrink-0 shadow-2xs">
                  <PlayStoreIcon className="w-3.5 h-3.5" />
                </span>
                {!isCollapsed && (
                  <span className="truncate">Download as APK</span>
                )}
              </span>
              {!isCollapsed && (
                <DownloadIcon className="w-4 h-4 shrink-0 text-emerald-700" />
              )}
            </button>
          )}
          {!isCollapsed && (
            <div className="rounded-lg bg-slate-50 border border-slate-200/80 px-3 py-2.5">
              <div className="text-[11px] font-semibold text-slate-800">
                12-Month Fund Cycle
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">
                Oct 2026 &ndash; Sep 2027
              </div>
            </div>
          )}
        </div>
      )}
    </aside>
  );
}
