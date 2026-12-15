"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { useAdminWorkspace } from "@/components/admin/AdminWorkspaceProvider";
import { CreateLoanView } from "@/components/CreateLoanView";
import { LoanView } from "@/components/LoanView";
import { DesktopLoansView } from "@/components/desktop/DesktopLoansView";

function AdminLoansContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const paramCreate = searchParams.get("create") === "1";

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

  const [creatingLoan, setCreatingLoan] = useState(paramCreate);

  const closeCreate = () => {
    setCreatingLoan(false);
    if (paramCreate) {
      router.replace("/admin/loans");
    }
  };

  if (creatingLoan || paramCreate) {
    return (
      <CreateLoanView
        key={activeMonthIndex}
        members={sortedMembers}
        activeMonthIndex={activeMonthIndex}
        loans={loans}
        transactions={transactions}
        onBack={closeCreate}
        onViewLoans={closeCreate}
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
    <>
      <div className="hidden md:block">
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
      </div>
      <div className="md:hidden">
        <LoanView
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
      </div>
    </>
  );
}

export default function AdminLoansPage() {
  return (
    <Suspense fallback={null}>
      <AdminLoansContent />
    </Suspense>
  );
}
