"use client";

import { useMemo, useState, type FormEvent } from "react";
import {
  DEFAULT_MEMBER_MOBILE,
  formatINR,
  getMemberMobile,
  type Loan,
  type Member,
  type Transaction,
} from "@/data/members";
import {
  buildMemberContributionRows,
  type MemberContributionRow,
} from "@/lib/analytics";
import { usePermissions } from "@/lib/permissions";
import { FundLoanSummaryStrip } from "@/components/FundLoanSummaryStrip";
import { DesktopTable, type DesktopTableColumn } from "./DesktopTable";

interface DesktopMembersViewProps {
  members: Member[];
  activeMonthIndex: number;
  transactions: Transaction[];
  loans: Loan[];
  showAddModal: boolean;
  onOpenAddModal: () => void;
  onCloseAddModal: () => void;
  onAddMember: (
    payload: { name: string; mobile?: string; amount: number; note: string },
    onSaved?: () => void
  ) => void;
  onUpdateMember: (payload: {
    id: number;
    name: string;
    mobile?: string;
    amount: number;
    note: string;
    status: Member["status"];
  }) => void;
  onDeleteMember: (memberId: number) => void;
  onSelectMember: (memberId: number) => void;
}

const SHARE_FEE_PRESETS = [2000, 3000, 4000, 5000, 6000];

export function DesktopMembersView({
  members,
  activeMonthIndex,
  transactions,
  loans,
  showAddModal,
  onOpenAddModal,
  onCloseAddModal,
  onAddMember,
  onUpdateMember,
  onDeleteMember,
  onSelectMember,
}: DesktopMembersViewProps) {
  const { isAdmin, requireAdmin } = usePermissions();
  const [searchQuery, setSearchQuery] = useState("");
  const [tierFilter, setTierFilter] = useState<"all" | "high" | "with-loan">(
    "all"
  );
  const [banner, setBanner] = useState<string | null>(null);

  // Add Member state
  const [memberName, setMemberName] = useState("");
  const [memberMobile, setMemberMobile] = useState(DEFAULT_MEMBER_MOBILE);
  const [shareAmountInput, setShareAmountInput] = useState("2000");
  const [memberNote, setMemberNote] = useState("");
  const [addError, setAddError] = useState("");

  // Edit Member state
  const [editingMember, setEditingMember] = useState<Member | null>(null);
  const [editName, setEditName] = useState("");
  const [editMobile, setEditMobile] = useState(DEFAULT_MEMBER_MOBILE);
  const [editShare, setEditShare] = useState("");
  const [editNote, setEditNote] = useState("");
  const [editStatus, setEditStatus] = useState<Member["status"]>("Paid");
  const [editError, setEditError] = useState("");

  // Delete Member state
  const [deletingMember, setDeletingMember] = useState<Member | null>(null);

  const contributionRows = useMemo(
    () =>
      buildMemberContributionRows(
        members,
        transactions,
        loans,
        activeMonthIndex
      ),
    [members, transactions, loans, activeMonthIndex]
  );

  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return contributionRows.filter((row) => {
      const matchesName =
        row.member.name.toLowerCase().includes(q) ||
        row.member.note.toLowerCase().includes(q) ||
        getMemberMobile(row.member).toLowerCase().includes(q);
      const matchesFilter =
        tierFilter === "all" ||
        (tierFilter === "high" && row.monthlyShare >= 3000) ||
        (tierFilter === "with-loan" && row.activeLoanAmount > 0);
      return matchesName && matchesFilter;
    });
  }, [contributionRows, searchQuery, tierFilter]);

  const monthlySharePool = members.reduce((sum, m) => sum + m.amount, 0);
  const totalLoansOut = contributionRows.reduce(
    (sum, r) => sum + r.activeLoanAmount,
    0
  );

  const handleAddSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmedName = memberName.trim();
    const numericAmount = Number(shareAmountInput) || 0;
    if (!trimmedName) {
      setAddError("Please enter member full name.");
      return;
    }
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      setAddError("Please enter a valid monthly share fee greater than ₹0.");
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
        setBanner(
          `Added ${trimmedName} with ${formatINR(numericAmount)}/month share fee.`
        );
        setMemberName("");
        setMemberMobile(DEFAULT_MEMBER_MOBILE);
        setShareAmountInput("2000");
        setMemberNote("");
        setAddError("");
        onCloseAddModal();
      }
    );
  };

  const handleEditSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!editingMember) return;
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
    setBanner(`Updated details for ${trimmedName}.`);
    setEditingMember(null);
  };

  const columns: DesktopTableColumn<MemberContributionRow>[] = [
    {
      key: "rank",
      header: "#",
      render: (_row, idx) => (
        <span className="font-semibold text-slate-500 tabular-nums">
          {idx + 1}
        </span>
      ),
    },
    {
      key: "name",
      header: "Member Name",
      sortValue: (row) => row.member.name,
      render: (row) => (
        <div>
          <div className="font-semibold text-slate-900">{row.member.name}</div>
          <div className="text-[11px] text-slate-500 truncate max-w-[240px]">
            {row.member.note}
          </div>
        </div>
      ),
    },
    {
      key: "mobile",
      header: "Mobile",
      sortValue: (row) => getMemberMobile(row.member),
      render: (row) => (
        <span className="font-medium text-slate-700 tabular-nums whitespace-nowrap">
          {getMemberMobile(row.member)}
        </span>
      ),
    },
    {
      key: "share",
      header: "Monthly Share",
      align: "right",
      sortValue: (row) => row.monthlyShare,
      render: (row) => (
        <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-blue-50 text-blue-700 font-semibold tabular-nums">
          {formatINR(row.monthlyShare)}
        </span>
      ),
    },
    {
      key: "paid",
      header: "Total Paid",
      align: "right",
      sortValue: (row) => row.totalPaid,
      render: (row) => (
        <span className="font-semibold text-slate-900 tabular-nums">
          {formatINR(row.totalPaid)}
        </span>
      ),
    },
    {
      key: "loan",
      header: "Active Loan",
      align: "right",
      sortValue: (row) => row.activeLoanAmount,
      render: (row) =>
        row.activeLoanAmount > 0 ? (
          <span className="font-semibold text-blue-700 tabular-nums">
            {formatINR(row.activeLoanAmount)}
          </span>
        ) : (
          <span className="text-slate-400">—</span>
        ),
    },
    {
      key: "entitlement",
      header: "Net Entitlement",
      align: "right",
      sortValue: (row) => row.netEntitlement,
      render: (row) => (
        <span
          className={`font-bold tabular-nums ${
            row.netEntitlement < 0 ? "text-red-600" : "text-emerald-700"
          }`}
        >
          {formatINR(row.netEntitlement)}
        </span>
      ),
    },
    {
      key: "actions",
      header: "Actions",
      align: "right",
      render: (row) => (
        <div
          className="inline-flex items-center justify-end gap-1.5"
          onClick={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            onClick={() => onSelectMember(row.member.id)}
            className="rounded-md border border-slate-200 bg-white hover:bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 cursor-pointer"
          >
            View
          </button>
          {isAdmin && (
            <>
              <button
                type="button"
                onClick={() =>
                  requireAdmin(() => {
                    setEditingMember(row.member);
                    setEditName(row.member.name);
                    setEditMobile(getMemberMobile(row.member));
                    setEditShare(String(row.member.amount));
                    setEditNote(row.member.note);
                    setEditStatus(row.member.status);
                    setEditError("");
                  })
                }
                className="rounded-md border border-blue-200 bg-blue-50 hover:bg-blue-100 px-2.5 py-1 text-xs font-medium text-blue-700 cursor-pointer"
              >
                Edit
              </button>
              <button
                type="button"
                onClick={() => requireAdmin(() => setDeletingMember(row.member))}
                className="rounded-md border border-red-200 bg-red-50 hover:bg-red-100 px-2.5 py-1 text-xs font-medium text-red-700 cursor-pointer"
              >
                Delete
              </button>
            </>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="p-5 lg:p-6 space-y-5 max-w-[1600px] mx-auto">
      <FundLoanSummaryStrip transactions={transactions} loans={loans} />

      {/* Top Summary Strip */}
      <div className="grid grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs">
          <div className="text-xs font-medium text-slate-500">Total Members</div>
          <div className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">
            {members.length}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs">
          <div className="text-xs font-medium text-slate-500">
            Monthly Share Pool
          </div>
          <div className="text-2xl font-bold text-blue-700 mt-1 tabular-nums">
            {formatINR(monthlySharePool)}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs">
          <div className="text-xs font-medium text-slate-500">
            Active Loans Outstanding
          </div>
          <div className="text-2xl font-bold text-emerald-700 mt-1 tabular-nums">
            {formatINR(totalLoansOut)}
          </div>
        </div>
      </div>

      {banner && (
        <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-2.5 flex items-center justify-between text-xs font-medium text-emerald-800">
          <span>{banner}</span>
          <button
            type="button"
            onClick={() => setBanner(null)}
            className="font-semibold hover:underline cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      <DesktopTable
        rows={filteredRows}
        columns={columns}
        rowKey={(row) => row.member.id}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        searchPlaceholder="Search members by name, mobile, or note..."
        defaultSortKey="share"
        defaultSortDirection="desc"
        onRowClick={(row) => onSelectMember(row.member.id)}
        filterControls={
          <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 text-xs">
            {(
              [
                { id: "all", label: "All Members" },
                { id: "high", label: "₹3,000+ Share" },
                { id: "with-loan", label: "With Active Loan" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setTierFilter(opt.id)}
                className={`px-2.5 py-1 rounded-md font-medium transition cursor-pointer ${
                  tierFilter === opt.id
                    ? "bg-blue-600 text-white"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        }
        toolbarExtra={
          isAdmin ? (
            <button
              type="button"
              onClick={() => requireAdmin(onOpenAddModal)}
              className="rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold px-3.5 py-2 shadow-2xs transition cursor-pointer"
            >
              + Add Member
            </button>
          ) : undefined
        }
      />

      {showAddModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="desktop-add-member-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
        >
          <div
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-[2px]"
            onClick={onCloseAddModal}
            aria-hidden="true"
          />
          <div className="relative z-10 w-full max-w-md rounded-xl bg-white border border-slate-200 shadow-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h2
                  id="desktop-add-member-title"
                  className="text-base font-bold text-slate-900"
                >
                  Add New Member
                </h2>
                <p className="text-xs text-slate-500">
                  Current Share Pool: {formatINR(monthlySharePool)}
                </p>
              </div>
              <button
                type="button"
                onClick={onCloseAddModal}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
                aria-label="Close modal"
              >
                ✕
              </button>
            </div>
            <form onSubmit={handleAddSubmit} className="p-5 space-y-4">
              <div>
                <label
                  htmlFor="desktop-add-name"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Member Full Name
                </label>
                <input
                  id="desktop-add-name"
                  type="text"
                  autoFocus
                  value={memberName}
                  onChange={(e) => {
                    setMemberName(e.target.value);
                    setAddError("");
                  }}
                  placeholder="Enter member name"
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500"
                />
              </div>
              <div>
                <label
                  htmlFor="desktop-add-mobile"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Mobile Number
                </label>
                <input
                  id="desktop-add-mobile"
                  type="tel"
                  value={memberMobile}
                  onChange={(e) => setMemberMobile(e.target.value)}
                  placeholder={DEFAULT_MEMBER_MOBILE}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 tabular-nums focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500"
                />
              </div>
              <div>
                <label
                  htmlFor="desktop-add-share"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Monthly Share Fee (₹)
                </label>
                <input
                  id="desktop-add-share"
                  type="number"
                  min={100}
                  step={100}
                  value={shareAmountInput}
                  onChange={(e) => {
                    setShareAmountInput(e.target.value);
                    setAddError("");
                  }}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-900 tabular-nums"
                />
                <div className="flex flex-wrap gap-1.5 mt-2">
                  {SHARE_FEE_PRESETS.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setShareAmountInput(String(preset))}
                      className={`px-2.5 py-1 rounded-md text-xs font-medium border cursor-pointer tabular-nums ${
                        Number(shareAmountInput) === preset
                          ? "bg-blue-600 text-white border-blue-600"
                          : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
                      }`}
                    >
                      {formatINR(preset)}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label
                  htmlFor="desktop-add-note"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Note (Optional)
                </label>
                <input
                  id="desktop-add-note"
                  type="text"
                  value={memberNote}
                  onChange={(e) => setMemberNote(e.target.value)}
                  placeholder="Group fund member"
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-800"
                />
              </div>
              {addError && (
                <p className="rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-xs font-medium text-red-700">
                  {addError}
                </p>
              )}
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={onCloseAddModal}
                  className="px-4 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold cursor-pointer"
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
          aria-labelledby="desktop-edit-member-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
        >
          <div
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-[2px]"
            onClick={() => setEditingMember(null)}
            aria-hidden="true"
          />
          <div className="relative z-10 w-full max-w-md rounded-xl bg-white border border-slate-200 shadow-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <h2
                id="desktop-edit-member-title"
                className="text-base font-bold text-slate-900"
              >
                Edit Member Details
              </h2>
              <button
                type="button"
                onClick={() => setEditingMember(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
                aria-label="Close modal"
              >
                ✕
              </button>
            </div>
            <form onSubmit={handleEditSubmit} className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Member Full Name
                </label>
                <input
                  type="text"
                  required
                  value={editName}
                  onChange={(e) => {
                    setEditName(e.target.value);
                    setEditError("");
                  }}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900"
                />
              </div>
              <div>
                <label
                  htmlFor="desktop-edit-mobile"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Mobile Number
                </label>
                <input
                  id="desktop-edit-mobile"
                  type="tel"
                  value={editMobile}
                  onChange={(e) => setEditMobile(e.target.value)}
                  placeholder={DEFAULT_MEMBER_MOBILE}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 tabular-nums"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Monthly Share (₹)
                  </label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={editShare}
                    onChange={(e) => {
                      setEditShare(e.target.value);
                      setEditError("");
                    }}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-900 tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Status
                  </label>
                  <select
                    value={editStatus}
                    onChange={(e) =>
                      setEditStatus(e.target.value as Member["status"])
                    }
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-800"
                  >
                    <option value="Paid">Paid</option>
                    <option value="Pending">Pending</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Note
                </label>
                <input
                  type="text"
                  value={editNote}
                  onChange={(e) => setEditNote(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-800"
                />
              </div>
              {editError && (
                <p className="rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-xs font-medium text-red-700">
                  {editError}
                </p>
              )}
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingMember(null)}
                  className="px-4 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold cursor-pointer"
                >
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {deletingMember && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="desktop-delete-member-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
        >
          <div
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-[2px]"
            onClick={() => setDeletingMember(null)}
            aria-hidden="true"
          />
          <div className="relative z-10 w-full max-w-sm rounded-xl bg-white border border-red-200 shadow-xl p-5 space-y-4">
            <div>
              <h3
                id="desktop-delete-member-title"
                className="text-base font-bold text-red-700"
              >
                Delete Member?
              </h3>
              <p className="text-xs text-slate-600 mt-1">
                Delete <strong>{deletingMember.name}</strong> and their
                associated records? This action cannot be undone.
              </p>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeletingMember(null)}
                className="px-4 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  onDeleteMember(deletingMember.id);
                  setBanner(`Deleted member ${deletingMember.name}.`);
                  setDeletingMember(null);
                }}
                className="px-4 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-semibold cursor-pointer"
              >
                Delete Member
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
