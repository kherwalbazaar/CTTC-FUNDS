"use client";

import { useRouter } from "next/navigation";
import { useAdminWorkspace } from "@/components/admin/AdminWorkspaceProvider";
import { DesktopTransactionsView } from "@/components/desktop/DesktopTransactionsView";

export default function AdminTransactionsPage() {
  const router = useRouter();
  const {
    transactions,
    loans,
    handleUpdateTransaction,
    handleDeleteTransaction,
  } = useAdminWorkspace();

  return (
    <DesktopTransactionsView
      transactions={transactions}
      loans={loans}
      onNewPayment={() => router.push("/admin/funds")}
      onUpdateTransaction={handleUpdateTransaction}
      onDeleteTransaction={handleDeleteTransaction}
    />
  );
}
