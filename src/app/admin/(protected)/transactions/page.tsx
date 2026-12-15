"use client";

import { useRouter } from "next/navigation";
import { TransactionsView } from "@/components/TransactionsView";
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
    <>
      <div className="hidden md:block">
        <DesktopTransactionsView
          transactions={transactions}
          loans={loans}
          onNewPayment={() => router.push("/admin/funds")}
          onUpdateTransaction={handleUpdateTransaction}
          onDeleteTransaction={handleDeleteTransaction}
        />
      </div>
      <div className="md:hidden">
        <TransactionsView
          transactions={transactions}
          loans={loans}
          onNewPayment={() => router.push("/admin/funds")}
          onUpdateTransaction={handleUpdateTransaction}
          onDeleteTransaction={handleDeleteTransaction}
        />
      </div>
    </>
  );
}
