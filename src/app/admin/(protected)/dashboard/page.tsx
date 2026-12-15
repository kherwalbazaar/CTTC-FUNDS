"use client";

import { useRouter } from "next/navigation";
import { DashboardView } from "@/components/DashboardView";
import type { AppView } from "@/components/Sidebar";
import { useAdminWorkspace } from "@/components/admin/AdminWorkspaceProvider";
import { DesktopDashboardView } from "@/components/desktop/DesktopDashboardView";

const ADMIN_VIEW_ROUTE_MAP: Record<AppView, string> = {
  dashboard: "/admin/dashboard",
  members: "/admin/members",
  loan: "/admin/loans",
  "create-loan": "/admin/loans?create=1",
  interest: "/admin/interest",
  transactions: "/admin/transactions",
  reports: "/admin/reports",
  "why-join": "/why-join",
  settings: "/admin/settings",
  "new-payment": "/admin/funds",
};

export default function AdminDashboardPage() {
  const router = useRouter();
  const { sortedMembers, activeMonthIndex, loans, transactions } =
    useAdminWorkspace();

  const handleNavigate = (view: AppView) => {
    router.push(ADMIN_VIEW_ROUTE_MAP[view]);
  };

  const handleOpenMemberDetails = (id: number) => {
    router.push(`/admin/members?memberId=${id}`);
  };

  return (
    <div className="max-w-[1600px] mx-auto">
      {/* Mobile Admin Home Dashboard: Same as Public Mobile Home Page */}
      <div className="md:hidden">
        <DashboardView
          members={sortedMembers}
          activeMonthIndex={activeMonthIndex}
          transactions={transactions}
          loans={loans}
          onOpenMemberDetails={handleOpenMemberDetails}
          onAddMember={() => router.push("/admin/members?add=1")}
          onEditMember={(id) =>
            router.push(`/admin/members?memberId=${id}&edit=1`)
          }
          onNavigate={handleNavigate}
        />
      </div>

      {/* Desktop Admin Home Dashboard: Same as Public Home Page */}
      <div className="hidden md:block">
        <DesktopDashboardView
          members={sortedMembers}
          loans={loans}
          transactions={transactions}
          onNavigate={handleNavigate}
          onOpenMemberDetails={handleOpenMemberDetails}
        />
      </div>
    </div>
  );
}
