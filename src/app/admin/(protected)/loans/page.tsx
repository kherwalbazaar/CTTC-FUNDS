"use client";

import { useState } from "react";
import { useAdminWorkspace } from "@/components/admin/AdminWorkspaceProvider";
import { CreateLoanView } from "@/components/CreateLoanView";
import { DesktopLoansView } from "@/components/desktop/DesktopLoansView";

export default function AdminLoansPage() {
  const {
    sortedMembers,
    activeMonthIndex,
    loans,
    transactions,
    handleCreateLoan,
    handleApproveLoan,
    handleRejectLoan,
    handleRecordLoanMonthlyPayment,
    handleSettleLoan,
    handleUpdateLoan,
    handleDeleteLoan,
  } = useAdminWorkspace();

  const [creatingLoan, setCreatingLoan] = useState(false);

  if (creatingLoan) {
    return (
      <CreateLoanView
        key={activeMonthIndex}
        members={sortedMembers}
        activeMonthIndex={activeMonthIndex}
        loans={loans}
        transactions={transactions}
        onBack={() => setCreatingLoan(false)}
        onViewLoans={() => setCreatingLoan(false)}
        onCreateLoan={(payload, onSaved) =>
          handleCreateLoan(payload, () => {
            onSaved?.();
          })
        }
        onRecordLoanMonthlyPayment={handleRecordLoanMonthlyPayment}
        onSettleLoan={handleSettleLoan}
        onUpdateLoan={handleUpdateLoan}
        onDeleteLoan={handleDeleteLoan}
      />
    );
  }

  return (
    <DesktopLoansView
      members={sortedMembers}
      activeMonthIndex={activeMonthIndex}
      loans={loans}
      transactions={transactions}
      onRequestCreateLoan={() => setCreatingLoan(true)}
      onRecordLoanMonthlyPayment={handleRecordLoanMonthlyPayment}
      onSettleLoan={handleSettleLoan}
      onUpdateLoan={handleUpdateLoan}
      onDeleteLoan={handleDeleteLoan}
      onApproveLoan={handleApproveLoan}
      onRejectLoan={handleRejectLoan}
    />
  );
}
