"use client";

import { useRouter } from "next/navigation";
import { useAdminWorkspace } from "@/components/admin/AdminWorkspaceProvider";
import { DesktopReportsView } from "@/components/desktop/DesktopReportsView";

export default function AdminReportsPage() {
  const router = useRouter();
  const { sortedMembers, activeMonthIndex, transactions, loans } =
    useAdminWorkspace();

  return (
    <DesktopReportsView
      members={sortedMembers}
      activeMonthIndex={activeMonthIndex}
      transactions={transactions}
      loans={loans}
      onOpenMemberDetails={() => router.push("/admin/members")}
    />
  );
}
