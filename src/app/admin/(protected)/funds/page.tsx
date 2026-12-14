"use client";

import { useAdminWorkspace } from "@/components/admin/AdminWorkspaceProvider";
import { DesktopFundCollectionView } from "@/components/desktop/DesktopFundCollectionView";

export default function AdminFundsPage() {
  const {
    sortedMembers,
    activeMonthIndex,
    loans,
    transactions,
    handleAddPayment,
    handleDeleteTransaction,
  } = useAdminWorkspace();

  return (
    <DesktopFundCollectionView
      key={activeMonthIndex}
      members={sortedMembers}
      activeMonthIndex={activeMonthIndex}
      loans={loans}
      transactions={transactions}
      onAddPayment={handleAddPayment}
      onDeleteTransaction={handleDeleteTransaction}
    />
  );
}
