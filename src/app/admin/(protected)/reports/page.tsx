"use client";

import { useRouter } from "next/navigation";
import { ReportsView } from "@/components/ReportsView";
import { useAdminWorkspace } from "@/components/admin/AdminWorkspaceProvider";
import { DesktopReportsView } from "@/components/desktop/DesktopReportsView";

export default function AdminReportsPage() {
  const router = useRouter();
  const { sortedMembers, activeMonthIndex, transactions, loans } =
    useAdminWorkspace();

  return (
    <>
      <div className="hidden md:block">
        <DesktopReportsView
          members={sortedMembers}
          activeMonthIndex={activeMonthIndex}
          transactions={transactions}
          loans={loans}
          onOpenMemberDetails={() => router.push("/admin/members")}
        />
      </div>
      <div className="md:hidden">
        <ReportsView
          members={sortedMembers}
          activeMonthIndex={activeMonthIndex}
          transactions={transactions}
          loans={loans}
        />
      </div>
    </>
  );
}
