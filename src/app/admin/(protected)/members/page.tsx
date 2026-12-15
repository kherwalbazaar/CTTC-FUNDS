"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState, useSyncExternalStore } from "react";
import { MemberDetailsView } from "@/components/MemberDetailsView";
import { MembersListView } from "@/components/MembersListView";
import { useAdminWorkspace } from "@/components/admin/AdminWorkspaceProvider";
import { DesktopMemberDetailsView } from "@/components/desktop/DesktopMemberDetailsView";
import { DesktopMembersView } from "@/components/desktop/DesktopMembersView";

const desktopMediaStore = {
  subscribe: (callback: () => void) => {
    const mql = window.matchMedia("(min-width: 768px)");
    mql.addEventListener("change", callback);
    return () => mql.removeEventListener("change", callback);
  },
  getSnapshot: () => window.matchMedia("(min-width: 768px)").matches,
};

function AdminMembersContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const isDesktop = useSyncExternalStore(
    desktopMediaStore.subscribe,
    desktopMediaStore.getSnapshot,
    () => false
  );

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

  const paramMemberIdRaw = searchParams.get("memberId");
  const paramMemberId = paramMemberIdRaw ? Number(paramMemberIdRaw) : null;
  const paramAdd = searchParams.get("add") === "1";
  const paramEditIdRaw = searchParams.get("editId");
  const paramEditId =
    paramEditIdRaw && Number.isFinite(Number(paramEditIdRaw))
      ? Number(paramEditIdRaw)
      : null;

  const [showAddModal, setShowAddModal] = useState(paramAdd);

  const selectedMember =
    paramMemberId && Number.isFinite(paramMemberId)
      ? sortedMembers.find((m) => m.id === paramMemberId) ?? null
      : null;

  const handleSelectMember = (id: number) => {
    router.push(`/admin/members?memberId=${id}`);
  };

  const handleBackToList = () => {
    router.replace("/admin/members");
  };

  const handleCloseAdd = () => {
    setShowAddModal(false);
    if (paramAdd) {
      router.replace("/admin/members");
    }
  };

  if (selectedMember) {
    return (
      <>
        <div className="hidden md:block">
          <DesktopMemberDetailsView
            member={selectedMember}
            activeMonthIndex={activeMonthIndex}
            transactions={transactions}
            loans={loans}
            onBack={handleBackToList}
            onUpdateMember={handleUpdateMember}
            onDeleteMember={(id) => {
              handleDeleteMember(id);
              handleBackToList();
            }}
            onUpsertMonthPayment={handleUpsertMonthPayment}
          />
        </div>
        <div className="md:hidden">
          <MemberDetailsView
            key={selectedMember.id}
            member={selectedMember}
            members={sortedMembers}
            activeMonthIndex={activeMonthIndex}
            transactions={transactions}
            loans={loans}
            onUpsertMonthPayment={handleUpsertMonthPayment}
          />
        </div>
      </>
    );
  }

  return (
    <>
      <div className="hidden md:block">
        <DesktopMembersView
          members={sortedMembers}
          activeMonthIndex={activeMonthIndex}
          transactions={transactions}
          loans={loans}
          showAddModal={(showAddModal || paramAdd) && isDesktop}
          onOpenAddModal={() => setShowAddModal(true)}
          onCloseAddModal={handleCloseAdd}
          onAddMember={handleAddMember}
          onUpdateMember={handleUpdateMember}
          onDeleteMember={handleDeleteMember}
          onSelectMember={handleSelectMember}
        />
      </div>
      <div className="md:hidden">
        <MembersListView
          key={paramEditId ?? "list"}
          members={sortedMembers}
          activeMonthIndex={activeMonthIndex}
          transactions={transactions}
          loans={loans}
          showAddModal={(showAddModal || paramAdd) && !isDesktop}
          onOpenAddModal={() => setShowAddModal(true)}
          onCloseAddModal={handleCloseAdd}
          onAddMember={handleAddMember}
          onUpdateMember={handleUpdateMember}
          onDeleteMember={handleDeleteMember}
          initialEditMemberId={paramEditId}
          onClearInitialEdit={() => {
            if (paramEditIdRaw) {
              router.replace("/admin/members");
            }
          }}
          onSelectMember={handleSelectMember}
        />
      </div>
    </>
  );
}

export default function AdminMembersPage() {
  return (
    <Suspense fallback={null}>
      <AdminMembersContent />
    </Suspense>
  );
}
