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
  const paramEdit = searchParams.get("edit") === "1";

  const [showAddModal, setShowAddModal] = useState(paramAdd);
  const [selectedMemberId, setSelectedMemberId] = useState<number | null>(
    paramMemberId && Number.isFinite(paramMemberId) ? paramMemberId : null
  );

  const effectiveSelectedId =
    selectedMemberId ??
    (paramMemberId && Number.isFinite(paramMemberId) ? paramMemberId : null);

  const selectedMember =
    effectiveSelectedId !== null
      ? sortedMembers.find((m) => m.id === effectiveSelectedId) ?? null
      : null;

  const clearParams = () => {
    if (paramMemberIdRaw || paramAdd || paramEdit) {
      router.replace("/admin/members");
    }
  };

  const handleBackToList = () => {
    setSelectedMemberId(null);
    clearParams();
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
          <div className="bg-[#e6f0ff] border-b border-blue-200 px-3 py-2 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={handleBackToList}
              className="inline-flex items-center gap-1.5 rounded-full bg-white border border-blue-200 px-3 py-1 text-xs font-bold text-[#0a2c7a] shadow-2xs cursor-pointer"
            >
              <span>&larr;</span>
              <span>All Members</span>
            </button>
            <span className="text-xs font-extrabold text-[#0a2c7a] truncate">
              {selectedMember.name}
            </span>
          </div>
          <MemberDetailsView
            key={`${selectedMember.id}-${paramEdit ? "edit" : "view"}`}
            member={selectedMember}
            members={sortedMembers}
            activeMonthIndex={activeMonthIndex}
            transactions={transactions}
            loans={loans}
            initialEditOpen={paramEdit}
            onUpdateMember={handleUpdateMember}
            onDeleteMember={(id) => {
              handleDeleteMember(id);
              handleBackToList();
            }}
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
          onSelectMember={(id) => setSelectedMemberId(id)}
        />
      </div>
      <div className="md:hidden">
        <MembersListView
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
          onSelectMember={(id) => setSelectedMemberId(id)}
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
