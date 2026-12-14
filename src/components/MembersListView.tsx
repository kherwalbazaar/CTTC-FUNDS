"use client";

import { useState, type FormEvent } from "react";
import {
  formatINR,
  type Loan,
  type Member,
  type Transaction,
} from "@/data/members";
import { FundLoanSummaryStrip } from "./FundLoanSummaryStrip";

interface MembersListViewProps {
  members: Member[];
  activeMonthIndex?: number;
  transactions?: Transaction[];
  loans?: Loan[];
  showAddModal: boolean;
  onCloseAddModal: () => void;
  onAddMember: (
    payload: { name: string; amount: number; note: string },
    onSaved?: () => void
  ) => void;
  onSelectMember: (id: number) => void;
}

const SHARE_FEE_PRESETS = [2000, 3000, 4000, 5000, 6000];

export function MembersListView({
  members,
  transactions = [],
  loans = [],
  showAddModal,
  onCloseAddModal,
  onAddMember,
  onSelectMember,
}: MembersListViewProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [highShareOnly, setHighShareOnly] = useState(false);
  const [memberName, setMemberName] = useState("");
  const [shareAmountInput, setShareAmountInput] = useState("2000");
  const [memberNote, setMemberNote] = useState("");
  const [formError, setFormError] = useState("");
  const [addedBanner, setAddedBanner] = useState<string | null>(null);

  const sortedMembers = [...members].sort((a, b) => b.amount - a.amount);
  const monthlySharePool = sortedMembers.reduce((sum, m) => sum + m.amount, 0);

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const filteredMembers = sortedMembers.filter((m) => {
    const matchesName = m.name.toLowerCase().includes(normalizedQuery);
    const matchesShare = !highShareOnly || m.amount >= 3000;
    return matchesName && matchesShare;
  });

  const handleCloseAdd = () => {
    setFormError("");
    onCloseAddModal();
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
        amount: numericAmount,
        note: memberNote.trim() || "Group fund member",
      },
      () => {
        setAddedBanner(
          `Added ${trimmedName} with ${formatINR(numericAmount)}/month share fee.`
        );
        setMemberName("");
        setShareAmountInput("2000");
        setMemberNote("");
        setFormError("");
        onCloseAddModal();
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
        </div>

        {/* All Members Table */}
        <section className="rounded-2xl bg-white border border-blue-200/90 shadow-md overflow-hidden">
          <div className="bg-gradient-to-r from-[#1e73f0] to-[#0e58cf] text-white grid grid-cols-3 items-center px-3 sm:px-5 py-2.5 text-[11px] sm:text-xs font-extrabold">
            <div className="text-left">Member Name</div>
            <div className="text-center">Share Fee</div>
            <div className="text-right pr-1">View</div>
          </div>

          <div className="divide-y divide-slate-200/90 bg-white">
            {filteredMembers.length === 0 ? (
              <div className="p-6 text-center text-xs font-bold text-slate-500">
                No matching members found.
              </div>
            ) : (
              filteredMembers.map((m, idx) => (
                <div
                  key={m.id}
                  onClick={() => onSelectMember(m.id)}
                  className="grid grid-cols-3 items-center px-3 sm:px-5 py-2.5 text-xs sm:text-sm odd:bg-white even:bg-[#f6faff] hover:bg-blue-50/90 cursor-pointer transition"
                >
                  <div className="flex items-center gap-1.5 min-w-0 pr-2">
                    <span className="font-light text-[#0a2c7a] tabular-nums shrink-0">
                      {idx + 1}.
                    </span>
                    <span
                      className="font-light text-[#111827] truncate"
                      title={m.name}
                    >
                      {m.name}
                    </span>
                  </div>
                  <div className="text-center font-bold text-[#0c3582] tabular-nums whitespace-nowrap">
                    {formatINR(m.amount)}
                  </div>
                  <div className="flex justify-end">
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
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Grand Total Footer */}
          <div className="bg-[#dff7e7] border-t border-emerald-200 px-3 sm:px-5 py-2.5 flex items-center justify-between gap-2">
            <span className="text-xs sm:text-sm font-bold text-[#0a2c7a]">
              Total ({filteredMembers.length}/{sortedMembers.length} Members)
            </span>
            <span className="text-xs sm:text-sm font-extrabold text-[#127a2a] tabular-nums">
              Share Pool: {formatINR(monthlySharePool)}
            </span>
          </div>
        </section>
      </main>

      {showAddModal && (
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
    </div>
  );
}
