"use client";

import { useState } from "react";
import { useAdminWorkspace } from "@/components/admin/AdminWorkspaceProvider";
import { DesktopMemberDetailsView } from "@/components/desktop/DesktopMemberDetailsView";
import { DesktopMembersView } from "@/components/desktop/DesktopMembersView";

export default function AdminMembersPage() {
  const {
    sortedMembers,
    activeMonthIndex,
    transactions,
    loans,
    handleAddMember,
    handleUpdateMember,
    handleDeleteMember,
    handleUpsertMonthPayment,
  } = useAdminWorkspace();

  const [showAddModal, setShowAddModal] = useState(false);
  const [selectedMemberId, setSelectedMemberId] = useState<number | null>(null);

  const selectedMember =
    selectedMemberId !== null
      ? sortedMembers.find((m) => m.id === selectedMemberId) ?? null
      : null;

  if (selectedMember) {
    return (
      <DesktopMemberDetailsView
        member={selectedMember}
        activeMonthIndex={activeMonthIndex}
        transactions={transactions}
        loans={loans}
        onBack={() => setSelectedMemberId(null)}
        onUpdateMember={handleUpdateMember}
        onDeleteMember={(id) => {
          handleDeleteMember(id);
          setSelectedMemberId(null);
        }}
        onUpsertMonthPayment={handleUpsertMonthPayment}
      />
    );
  }

  return (
    <DesktopMembersView
      members={sortedMembers}
      activeMonthIndex={activeMonthIndex}
      transactions={transactions}
      loans={loans}
      showAddModal={showAddModal}
      onOpenAddModal={() => setShowAddModal(true)}
      onCloseAddModal={() => setShowAddModal(false)}
      onAddMember={handleAddMember}
      onUpdateMember={handleUpdateMember}
      onDeleteMember={handleDeleteMember}
      onSelectMember={(id) => setSelectedMemberId(id)}
    />
  );
}
