"use client";

import { useRouter } from "next/navigation";
import { NewPaymentView } from "@/components/NewPaymentView";
import { useAdminWorkspace } from "@/components/admin/AdminWorkspaceProvider";
import { DesktopFundCollectionView } from "@/components/desktop/DesktopFundCollectionView";

export default function AdminFundsPage() {
  const router = useRouter();
  const {
    sortedMembers,
    activeMonthIndex,
    loans,
    transactions,
    handleAddPayment,
    handleDeleteTransaction,
  } = useAdminWorkspace();

  return (
    <>
      <div className="hidden md:block">
        <DesktopFundCollectionView
          key={activeMonthIndex}
          members={sortedMembers}
          activeMonthIndex={activeMonthIndex}
          loans={loans}
          transactions={transactions}
          onAddPayment={handleAddPayment}
          onDeleteTransaction={handleDeleteTransaction}
        />
      </div>
      <div className="md:hidden">
        <NewPaymentView
          key={activeMonthIndex}
          members={sortedMembers}
          activeMonthIndex={activeMonthIndex}
          loans={loans}
          transactions={transactions}
          onBack={() => router.push("/admin/dashboard")}
          onAddPayment={handleAddPayment}
          onViewTransactions={() => router.push("/admin/transactions")}
        />
      </div>
    </>
  );
}
