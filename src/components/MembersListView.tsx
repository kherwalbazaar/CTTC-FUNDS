"use client";

import { useState, type FormEvent } from "react";
import {
  DEFAULT_ACTIVE_MONTH_INDEX,
  DEFAULT_MEMBER_MOBILE,
  formatINR,
  getMemberBillingForMonth,
  getMemberMobile,
  type Loan,
  type Member,
  type Transaction,
} from "@/data/members";
import { usePermissions } from "@/lib/permissions";
import { FundLoanSummaryStrip } from "./FundLoanSummaryStrip";
import { LoanBagHandIcon } from "./Icons";

interface MembersListViewProps {
  members: Member[];
  activeMonthIndex?: number;
  transactions?: Transaction[];
  loans?: Loan[];
  showAddModal: boolean;
  onOpenAddModal?: () => void;
  onCloseAddModal: () => void;
  onAddMember: (
    payload: { name: string; mobile?: string; amount: number; note: string },
    onSaved?: () => void
  ) => void;
  onUpdateMember?: (payload: {
    id: number;
    name: string;
    mobile?: string;
    amount: number;
    note: string;
    status: Member["status"];
  }) => void;
  onDeleteMember?: (memberId: number) => void;
  initialEditMemberId?: number | null;
  onClearInitialEdit?: () => void;
  onSelectMember: (id: number) => void;
}

const SHARE_FEE_PRESETS = [2000, 3000, 4000, 5000, 6000];

export function MembersListView({
  members,
  activeMonthIndex = DEFAULT_ACTIVE_MONTH_INDEX,
  transactions = [],
  loans = [],
  showAddModal,
  onOpenAddModal,
  onCloseAddModal,
  onAddMember,
  onUpdateMember,
  onDeleteMember,
  initialEditMemberId = null,
  onClearInitialEdit,
  onSelectMember,
}: MembersListViewProps) {
  const { isAdmin, requireAdmin } = usePermissions();
  const initialEditTarget = initialEditMemberId
    ? members.find((m) => m.id === initialEditMemberId) ?? null
    : null;
  const [searchQuery, setSearchQuery] = useState("");
  const [highShareOnly, setHighShareOnly] = useState(false);
  const [internalAddOpen, setInternalAddOpen] = useState(false);
  const [memberName, setMemberName] = useState("");
  const [memberMobile, setMemberMobile] = useState(DEFAULT_MEMBER_MOBILE);
  const [shareAmountInput, setShareAmountInput] = useState("2000");
  const [memberNote, setMemberNote] = useState("");
  const [formError, setFormError] = useState("");
  const [addedBanner, setAddedBanner] = useState<string | null>(null);

  const [editingMember, setEditingMember] = useState<Member | null>(
    initialEditTarget
  );
  const [editName, setEditName] = useState(initialEditTarget?.name ?? "");
  const [editMobile, setEditMobile] = useState(
    initialEditTarget ? getMemberMobile(initialEditTarget) : DEFAULT_MEMBER_MOBILE
  );
  const [editShare, setEditShare] = useState(
    initialEditTarget ? String(initialEditTarget.amount) : ""
  );
  const [editNote, setEditNote] = useState(initialEditTarget?.note ?? "");
  const [editStatus, setEditStatus] = useState<Member["status"]>(
    initialEditTarget?.status ?? "Paid"
  );
  const [editError, setEditError] = useState("");
  const [deletingMember, setDeletingMember] = useState<Member | null>(null);
  const [openMenuMemberId, setOpenMenuMemberId] = useState<number | null>(null);

  const sortedMembers = [...members].sort((a, b) => b.amount - a.amount);
  const monthlySharePool = sortedMembers.reduce((sum, m) => sum + m.amount, 0);

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const filteredMembers = sortedMembers.filter((m) => {
    const matchesName =
      m.name.toLowerCase().includes(normalizedQuery) ||
      getMemberMobile(m).toLowerCase().includes(normalizedQuery);
    const matchesShare = !highShareOnly || m.amount >= 3000;
    return matchesName && matchesShare;
  });

  const isAddModalVisible = showAddModal || internalAddOpen;

  const handleOpenAdd = () => {
    requireAdmin(() => {
      if (onOpenAddModal) {
        onOpenAddModal();
      } else {
        setInternalAddOpen(true);
      }
    });
  };

  const handleCloseAdd = () => {
    setFormError("");
    setInternalAddOpen(false);
    onCloseAddModal();
  };

  const openEditModal = (m: Member) => {
    requireAdmin(() => {
      setEditingMember(m);
      setEditName(m.name);
      setEditMobile(getMemberMobile(m));
      setEditShare(String(m.amount));
      setEditNote(m.note);
      setEditStatus(m.status);
      setEditError("");
    });
  };

  const handleEditSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!editingMember || !onUpdateMember) return;
    const trimmedName = editName.trim();
    const numericAmount = Number(editShare) || 0;
    if (!trimmedName) {
      setEditError("Member name is required.");
      return;
    }
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      setEditError("Monthly share fee must be greater than ₹0.");
      return;
    }
    onUpdateMember({
      id: editingMember.id,
      name: trimmedName,
      mobile: editMobile.trim() || DEFAULT_MEMBER_MOBILE,
      amount: numericAmount,
      note: editNote.trim() || "Group fund member",
      status: editStatus,
    });
    setAddedBanner(`Updated ${trimmedName} (${formatINR(numericAmount)}/month).`);
    setEditingMember(null);
    onClearInitialEdit?.();
  };

  const handleAddSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmedName = memberName.trim();
    const numericAmount = Number(shareAmountInput) || 0;

    if (!trimmedName) {
      setFormError("Please enter member full name.");
      return;
    }
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      setFormError("Please enter a valid monthly share fee greater than ₹0.");
      return;
    }

    onAddMember(
      {
        name: trimmedName,
        mobile: memberMobile.trim() || DEFAULT_MEMBER_MOBILE,
        amount: numericAmount,
        note: memberNote.trim() || "Group fund member",
      },
      () => {
        setAddedBanner(
          `Added ${trimmedName} with ${formatINR(numericAmount)}/month share fee.`
        );
        setMemberName("");
        setMemberMobile(DEFAULT_MEMBER_MOBILE);
        setShareAmountInput("2000");
        setMemberNote("");
        setFormError("");
        onCloseAddModal();
        setInternalAddOpen(false);
      }
    );
  };

  return (
    <div className="w-full bg-[#eef5ff]">
      <main className="max-w-5xl mx-auto p-3 sm:p-5 space-y-3">
        <FundLoanSummaryStrip transactions={transactions} loans={loans} />

        {addedBanner && (
          <div className="rounded-2xl bg-[#dcfce7] border border-emerald-300 px-4 py-2.5 flex items-center justify-between gap-3 shadow-xs">
            <div className="flex items-center gap-2 text-xs sm:text-sm font-semibold text-[#14532d]">
              <span className="w-5 h-5 rounded-full bg-[#16a34a] text-white inline-flex items-center justify-center text-xs shrink-0">
                ✓
              </span>
              <span>{addedBanner}</span>
            </div>
            <button
              type="button"
              onClick={() => setAddedBanner(null)}
              className="text-xs font-bold text-[#15803d] hover:underline cursor-pointer shrink-0"
            >
              Dismiss
            </button>
          </div>
        )}
        {/* Search & Filter Bar */}
        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            <svg
              className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.4"
              viewBox="0 0 24 24"
            >
              <circle cx="11" cy="11" r="7" />
              <path d="m20 20-3.5-3.5" strokeLinecap="round" />
            </svg>
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search member by name..."
              className="w-full bg-white text-slate-800 placeholder-slate-400 text-xs font-semibold pl-9 pr-3 py-2.5 rounded-full border border-blue-200 shadow-2xs focus:outline-none focus:ring-2 focus:ring-blue-400"
            />
          </div>

          <button
            type="button"
            onClick={() => setHighShareOnly((prev) => !prev)}
            className="shrink-0 bg-gradient-to-b from-[#1e73f0] to-[#0d56cc] hover:brightness-105 text-white text-xs font-extrabold px-3.5 py-2.5 rounded-full shadow-sm inline-flex items-center gap-1.5 cursor-pointer transition"
          >
            <svg className="w-3.5 h-3.5 fill-white" viewBox="0 0 24 24">
              <path d="M3 5h18l-7 8v6l-4-2v-4L3 5z" />
            </svg>
            <span>{highShareOnly ? "₹3,000+" : "Filter"}</span>
          </button>

          {isAdmin && (
            <button
              type="button"
              onClick={handleOpenAdd}
              className="shrink-0 bg-gradient-to-b from-[#22c55e] to-[#15803d] hover:brightness-105 text-white text-xs font-extrabold px-3.5 py-2.5 rounded-full shadow-sm inline-flex items-center gap-1 cursor-pointer transition whitespace-nowrap"
            >
              <span>+ Add</span>
            </button>
          )}
        </div>

        {/* All Members Table */}
        {openMenuMemberId !== null && (
          <div
            className="fixed inset-0 z-30"
            onClick={() => setOpenMenuMemberId(null)}
            aria-hidden="true"
          />
        )}
        <section className="rounded-2xl bg-white border border-blue-200/90 shadow-md">
          <div
            className={`bg-gradient-to-r from-[#1e73f0] to-[#0e58cf] text-white grid ${
              isAdmin
                ? "grid-cols-[1.65fr_0.9fr_0.9fr_0.55fr]"
                : "grid-cols-[1.55fr_0.9fr_0.9fr_0.65fr]"
            } gap-1 sm:gap-2 items-center px-2.5 sm:px-5 py-2.5 text-[11px] sm:text-xs font-extrabold rounded-t-2xl`}
          >
            <div className="text-left truncate">Member Name</div>
            <div className="text-right truncate">Share Fee</div>
            <div className="text-right truncate">Loan</div>
            <div className="text-right pr-0.5 truncate">
              {isAdmin ? "Action" : "View"}
            </div>
          </div>

          <div className="divide-y divide-slate-200/90 bg-white">
            {filteredMembers.length === 0 ? (
              <div className="p-6 text-center text-xs font-bold text-slate-500">
                No matching members found.
              </div>
            ) : (
              filteredMembers.map((m, idx) => {
                const isMenuOpen = openMenuMemberId === m.id;
                const openUpward =
                  filteredMembers.length > 2 &&
                  idx >= filteredMembers.length - 2;
                const billing = getMemberBillingForMonth(
                  m,
                  activeMonthIndex,
                  loans
                );
                const totalLoanPrincipal = loans
                  .filter(
                    (l) =>
                      l.memberId === m.id &&
                      (l.status === "Active" || l.status === "Settled")
                  )
                  .reduce((sum, l) => sum + l.principal, 0);
                const displayLoanAmount =
                  billing.activeLoanPrincipalTotal > 0
                    ? billing.activeLoanPrincipalTotal
                    : totalLoanPrincipal;
                const isSettledLoan =
                  billing.activeLoanPrincipalTotal === 0 &&
                  totalLoanPrincipal > 0;
                return (
                <div
                  key={m.id}
                  onClick={() => onSelectMember(m.id)}
                  className={`grid ${
                    isAdmin
                      ? "grid-cols-[1.65fr_0.9fr_0.9fr_0.55fr]"
                      : "grid-cols-[1.55fr_0.9fr_0.9fr_0.65fr]"
                  } gap-1 sm:gap-2 items-center px-2.5 sm:px-5 py-2.5 text-xs sm:text-sm odd:bg-white even:bg-[#f6faff] hover:bg-blue-50/90 cursor-pointer transition`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1 min-w-0">
                      <span className="font-medium text-[#0a2c7a] tabular-nums shrink-0">
                        {idx + 1}.
                      </span>
                      <span
                        className="font-semibold text-[#111827] truncate"
                        title={m.name}
                      >
                        {m.name}
                      </span>
                    </div>
                    <div className="text-[10px] sm:text-[11px] font-medium text-slate-500 pl-4 truncate tabular-nums">
                      {getMemberMobile(m)}
                    </div>
                  </div>
                  <div className="text-right">
                    <span className="inline-block bg-[#d9e9ff] text-[#0c3582] text-[10.5px] sm:text-xs font-bold px-1.5 sm:px-2 py-0.5 rounded-md tabular-nums whitespace-nowrap">
                      {formatINR(m.amount)}
                    </span>
                  </div>
                  <div className="text-right">
                    {displayLoanAmount > 0 ? (
                      <span
                        title={
                          isSettledLoan
                            ? `Loan Amount (Settled): ${formatINR(displayLoanAmount)}`
                            : `Active Loan: ${formatINR(displayLoanAmount)}`
                        }
                        aria-label={`Loan Amount ${formatINR(displayLoanAmount)}`}
                        className="inline-flex items-center gap-0.5 sm:gap-1 bg-amber-50 border border-amber-300 text-amber-800 px-1.5 sm:px-2.5 py-0.5 sm:py-1 rounded-full shadow-xs whitespace-nowrap"
                      >
                        <LoanBagHandIcon className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
                        <span className="text-[10px] sm:text-xs font-black tracking-tight tabular-nums">
                          {formatINR(displayLoanAmount)}
                        </span>
                      </span>
                    ) : null}
                  </div>
                  <div className="relative flex items-center justify-end">
                    {isAdmin ? (
                      <>
                        <button
                          type="button"
                          aria-label={`Actions for ${m.name}`}
                          aria-expanded={isMenuOpen}
                          aria-haspopup="menu"
                          onClick={(e) => {
                            e.stopPropagation();
                            setOpenMenuMemberId((prev) =>
                              prev === m.id ? null : m.id
                            );
                          }}
                          className="p-1.5 rounded-full hover:bg-blue-100 text-[#0c3582] transition cursor-pointer"
                        >
                          <svg
                            className="w-5 h-5"
                            viewBox="0 0 24 24"
                            fill="currentColor"
                            aria-hidden="true"
                          >
                            <circle cx="12" cy="5" r="2" />
                            <circle cx="12" cy="12" r="2" />
                            <circle cx="12" cy="19" r="2" />
                          </svg>
                        </button>

                        {isMenuOpen && (
                          <div
                            role="menu"
                            aria-label={`${m.name} actions`}
                            onClick={(e) => e.stopPropagation()}
                            className={`absolute right-0 ${
                              openUpward ? "bottom-full mb-1" : "top-full mt-1"
                            } z-40 w-36 rounded-2xl bg-white border border-blue-200 shadow-xl py-1.5 overflow-hidden`}
                          >
                            <button
                              type="button"
                              role="menuitem"
                              onClick={() => {
                                setOpenMenuMemberId(null);
                                onSelectMember(m.id);
                              }}
                              className="w-full px-3.5 py-2 text-left text-xs font-bold text-[#0c3582] hover:bg-blue-50 flex items-center gap-2 cursor-pointer"
                            >
                              <svg
                                className="w-3.5 h-3.5 fill-current shrink-0"
                                viewBox="0 0 24 24"
                                aria-hidden="true"
                              >
                                <path d="M12 5c-5 0-9.27 3.11-11 7 1.73 3.89 6 7 11 7s9.27-3.11 11-7c-1.73-3.89-6-7-11-7zm0 12a5 5 0 1 1 0-10 5 5 0 0 1 0 10zm0-8a3 3 0 1 0 0 6 3 3 0 0 0 0-6z" />
                              </svg>
                              <span>View</span>
                            </button>

                            {onUpdateMember && (
                              <button
                                type="button"
                                role="menuitem"
                                onClick={() => {
                                  setOpenMenuMemberId(null);
                                  openEditModal(m);
                                }}
                                className="w-full px-3.5 py-2 text-left text-xs font-bold text-slate-700 hover:bg-blue-50 flex items-center gap-2 cursor-pointer"
                              >
                                <svg
                                  className="w-3.5 h-3.5 shrink-0"
                                  fill="none"
                                  stroke="currentColor"
                                  strokeWidth="2.2"
                                  viewBox="0 0 24 24"
                                  aria-hidden="true"
                                >
                                  <path
                                    d="M12 20h9M16.5 3.5a2.12 2.12 0 1 1 3 3L7 19l-4 1 1-4Z"
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                  />
                                </svg>
                                <span>Edit</span>
                              </button>
                            )}

                            {onDeleteMember && (
                              <button
                                type="button"
                                role="menuitem"
                                onClick={() => {
                                  setOpenMenuMemberId(null);
                                  requireAdmin(() => setDeletingMember(m));
                                }}
                                className="w-full px-3.5 py-2 text-left text-xs font-bold text-red-600 hover:bg-red-50 flex items-center gap-2 cursor-pointer"
                              >
                                <svg
                                  className="w-3.5 h-3.5 shrink-0"
                                  fill="none"
                                  stroke="currentColor"
                                  strokeWidth="2.2"
                                  viewBox="0 0 24 24"
                                  aria-hidden="true"
                                >
                                  <path
                                    d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6"
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                  />
                                </svg>
                                <span>Delete</span>
                              </button>
                            )}
                          </div>
                        )}
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onSelectMember(m.id);
                        }}
                        className="bg-gradient-to-b from-[#1e73f0] to-[#0d56cc] hover:brightness-105 text-white text-[10.5px] font-bold px-2.5 py-1 rounded-full inline-flex items-center gap-1 shadow-2xs cursor-pointer"
                      >
                        <svg className="w-3 h-3 fill-white" viewBox="0 0 24 24">
                          <path d="M12 5c-5 0-9.27 3.11-11 7 1.73 3.89 6 7 11 7s9.27-3.11 11-7c-1.73-3.89-6-7-11-7zm0 12a5 5 0 1 1 0-10 5 5 0 0 1 0 10zm0-8a3 3 0 1 0 0 6 3 3 0 0 0 0-6z" />
                        </svg>
                        <span>View</span>
                      </button>
                    )}
                  </div>
                </div>
                );
              })
            )}
          </div>

          {/* Grand Total Footer */}
          <div className="bg-[#dff7e7] border-t border-emerald-200 px-3 sm:px-5 py-2.5 flex items-center justify-between gap-2 rounded-b-2xl">
            <span className="text-xs sm:text-sm font-bold text-[#0a2c7a]">
              Total ({filteredMembers.length}/{sortedMembers.length} Members)
            </span>
            <span className="text-xs sm:text-sm font-extrabold text-[#127a2a] tabular-nums">
              Share Pool: {formatINR(monthlySharePool)}
            </span>
          </div>
        </section>
      </main>

      {isAddModalVisible && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="add-member-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4"
        >
          <div
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-[2px]"
            onClick={handleCloseAdd}
            aria-hidden="true"
          />

          <div className="relative z-10 w-full max-w-md rounded-3xl bg-white border border-blue-200 shadow-2xl overflow-hidden">
            <div className="bg-gradient-to-r from-[#1e73f0] to-[#0846b8] text-white px-5 py-3.5 flex items-center justify-between gap-2">
              <div>
                <h2
                  id="add-member-title"
                  className="text-base font-extrabold italic"
                >
                  Add New Member
                </h2>
                <p className="text-[11px] font-medium text-blue-100">
                  Total Members: {sortedMembers.length} &bull; Pool:{" "}
                  <strong className="text-amber-300 tabular-nums">
                    {formatINR(monthlySharePool)}
                  </strong>
                </p>
              </div>
              <button
                type="button"
                onClick={handleCloseAdd}
                aria-label="Close modal"
                className="p-1.5 rounded-lg hover:bg-white/15 cursor-pointer"
              >
                <svg
                  className="w-5 h-5"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.4"
                  viewBox="0 0 24 24"
                >
                  <path d="M6 6l12 12M18 6L6 18" strokeLinecap="round" />
                </svg>
              </button>
            </div>

            <form onSubmit={handleAddSubmit} className="p-4 sm:p-5 space-y-3.5">
              <div>
                <label
                  htmlFor="add-member-name"
                  className="block text-xs font-bold text-[#0c3582] mb-1"
                >
                  Member Full Name
                </label>
                <input
                  id="add-member-name"
                  type="text"
                  autoFocus
                  value={memberName}
                  onChange={(e) => {
                    setMemberName(e.target.value);
                    setFormError("");
                  }}
                  placeholder="Enter member name"
                  className="w-full rounded-xl border border-blue-200 bg-[#f8fbff] px-3 py-2 text-sm font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-400"
                />
              </div>

              <div>
                <label
                  htmlFor="add-member-mobile"
                  className="block text-xs font-bold text-[#0c3582] mb-1"
                >
                  Mobile Number
                </label>
                <input
                  id="add-member-mobile"
                  type="tel"
                  value={memberMobile}
                  onChange={(e) => setMemberMobile(e.target.value)}
                  placeholder={DEFAULT_MEMBER_MOBILE}
                  className="w-full rounded-xl border border-blue-200 bg-[#f8fbff] px-3 py-2 text-sm font-semibold text-slate-800 tabular-nums focus:outline-none focus:ring-2 focus:ring-blue-400"
                />
              </div>

              <div>
                <label
                  htmlFor="add-member-share"
                  className="block text-xs font-bold text-[#0c3582] mb-1"
                >
                  Monthly Share Fee (₹)
                </label>
                <input
                  id="add-member-share"
                  type="number"
                  min={100}
                  step={100}
                  value={shareAmountInput}
                  onChange={(e) => {
                    setShareAmountInput(e.target.value);
                    setFormError("");
                  }}
                  placeholder="Enter monthly share fee"
                  className="w-full rounded-xl border border-blue-200 bg-[#f8fbff] px-3 py-2 text-sm font-bold text-slate-900 tabular-nums focus:outline-none focus:ring-2 focus:ring-blue-400"
                />
                <div className="flex flex-wrap gap-1.5 mt-2">
                  {SHARE_FEE_PRESETS.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => {
                        setShareAmountInput(String(preset));
                        setFormError("");
                      }}
                      className={`px-2.5 py-1 rounded-full text-[11px] font-bold border transition cursor-pointer tabular-nums ${
                        Number(shareAmountInput) === preset
                          ? "bg-[#1976f2] text-white border-[#1976f2]"
                          : "bg-blue-50 text-[#0c3582] border-blue-200 hover:bg-blue-100"
                      }`}
                    >
                      {formatINR(preset)}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label
                  htmlFor="add-member-note"
                  className="block text-xs font-bold text-[#0c3582] mb-1"
                >
                  Note (Optional)
                </label>
                <input
                  id="add-member-note"
                  type="text"
                  value={memberNote}
                  onChange={(e) => setMemberNote(e.target.value)}
                  placeholder="Group fund member"
                  className="w-full rounded-xl border border-blue-200 bg-[#f8fbff] px-3 py-2 text-xs sm:text-sm font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-400"
                />
              </div>

              {formError && (
                <p className="text-xs font-bold text-red-600 bg-red-50 border border-red-200 rounded-xl px-3 py-2">
                  {formError}
                </p>
              )}

              <div className="flex items-center justify-end gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={handleCloseAdd}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-gradient-to-b from-[#1e88ff] to-[#0b5ed7] hover:brightness-105 text-white text-xs font-extrabold shadow-sm cursor-pointer"
                >
                  Save &amp; Add Member
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {editingMember && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="list-edit-member-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4"
        >
          <div
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-[2px]"
            onClick={() => {
              setEditingMember(null);
              onClearInitialEdit?.();
            }}
            aria-hidden="true"
          />
          <div className="relative z-10 w-full max-w-md rounded-3xl bg-white border border-blue-200 shadow-2xl overflow-hidden">
            <div className="bg-gradient-to-r from-[#1e73f0] to-[#0846b8] text-white px-5 py-3.5 flex items-center justify-between gap-2">
              <h2 id="list-edit-member-title" className="text-base font-extrabold italic">
                Edit Member Details
              </h2>
              <button
                type="button"
                onClick={() => {
                  setEditingMember(null);
                  onClearInitialEdit?.();
                }}
                aria-label="Close modal"
                className="p-1.5 rounded-lg hover:bg-white/15 cursor-pointer"
              >
                ✕
              </button>
            </div>
            <form onSubmit={handleEditSubmit} className="p-4 sm:p-5 space-y-3.5">
              <div>
                <label
                  htmlFor="list-edit-member-name"
                  className="block text-xs font-bold text-[#0c3582] mb-1"
                >
                  Member Full Name
                </label>
                <input
                  id="list-edit-member-name"
                  type="text"
                  required
                  value={editName}
                  onChange={(e) => {
                    setEditName(e.target.value);
                    setEditError("");
                  }}
                  className="w-full rounded-xl border border-blue-200 bg-[#f8fbff] px-3 py-2 text-sm font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-400"
                />
              </div>

              <div>
                <label
                  htmlFor="list-edit-member-mobile"
                  className="block text-xs font-bold text-[#0c3582] mb-1"
                >
                  Mobile Number
                </label>
                <input
                  id="list-edit-member-mobile"
                  type="tel"
                  value={editMobile}
                  onChange={(e) => setEditMobile(e.target.value)}
                  placeholder={DEFAULT_MEMBER_MOBILE}
                  className="w-full rounded-xl border border-blue-200 bg-[#f8fbff] px-3 py-2 text-sm font-semibold text-slate-800 tabular-nums focus:outline-none focus:ring-2 focus:ring-blue-400"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="list-edit-member-share"
                    className="block text-xs font-bold text-[#0c3582] mb-1"
                  >
                    Monthly Share Fee (₹)
                  </label>
                  <input
                    id="list-edit-member-share"
                    type="number"
                    min={1}
                    required
                    value={editShare}
                    onChange={(e) => {
                      setEditShare(e.target.value);
                      setEditError("");
                    }}
                    className="w-full rounded-xl border border-blue-200 bg-[#f8fbff] px-3 py-2 text-sm font-bold text-slate-900 tabular-nums focus:outline-none focus:ring-2 focus:ring-blue-400"
                  />
                </div>
                <div>
                  <label
                    htmlFor="list-edit-member-status"
                    className="block text-xs font-bold text-[#0c3582] mb-1"
                  >
                    Status
                  </label>
                  <select
                    id="list-edit-member-status"
                    value={editStatus}
                    onChange={(e) =>
                      setEditStatus(e.target.value as Member["status"])
                    }
                    className="w-full rounded-xl border border-blue-200 bg-[#f8fbff] px-3 py-2 text-sm font-semibold text-slate-800"
                  >
                    <option value="Paid">Paid</option>
                    <option value="Pending">Pending</option>
                  </select>
                </div>
              </div>

              <div>
                <label
                  htmlFor="list-edit-member-note"
                  className="block text-xs font-bold text-[#0c3582] mb-1"
                >
                  Note
                </label>
                <input
                  id="list-edit-member-note"
                  type="text"
                  value={editNote}
                  onChange={(e) => setEditNote(e.target.value)}
                  className="w-full rounded-xl border border-blue-200 bg-[#f8fbff] px-3 py-2 text-xs sm:text-sm font-semibold text-slate-800"
                />
              </div>

              {editError && (
                <p className="text-xs font-bold text-red-600 bg-red-50 border border-red-200 rounded-xl px-3 py-2">
                  {editError}
                </p>
              )}

              <div className="flex items-center justify-between gap-2 pt-1">
                {onDeleteMember ? (
                  <button
                    type="button"
                    onClick={() => {
                      const target = editingMember;
                      setEditingMember(null);
                      setDeletingMember(target);
                    }}
                    className="px-3 py-2 rounded-xl border border-red-200 bg-red-50 hover:bg-red-100 text-xs font-bold text-red-700 cursor-pointer"
                  >
                    Delete
                  </button>
                ) : (
                  <span />
                )}
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingMember(null);
                      onClearInitialEdit?.();
                    }}
                    className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2.5 rounded-xl bg-gradient-to-b from-[#1e88ff] to-[#0b5ed7] hover:brightness-105 text-white text-xs font-extrabold shadow-sm cursor-pointer"
                  >
                    Save Changes
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {deletingMember && onDeleteMember && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="list-delete-member-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
        >
          <div
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-[2px]"
            onClick={() => setDeletingMember(null)}
            aria-hidden="true"
          />
          <div className="relative z-10 w-full max-w-sm rounded-3xl bg-white border border-red-200 shadow-2xl p-5 space-y-4">
            <h3 id="list-delete-member-title" className="text-sm font-extrabold text-red-700">
              Delete Member
            </h3>
            <p className="text-xs font-semibold text-slate-600">
              Remove <strong>{deletingMember.name}</strong> and all of their
              associated records from the fund?
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeletingMember(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  onDeleteMember(deletingMember.id);
                  setDeletingMember(null);
                }}
                className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-extrabold cursor-pointer"
              >
                Confirm Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
