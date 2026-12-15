"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { useActionFeedback } from "@/components/ActionFeedbackProvider";
import { useAdminWorkspace } from "@/components/admin/AdminWorkspaceProvider";
import { DesktopInterestView } from "@/components/desktop/DesktopInterestView";
import type { FundRulesConfig } from "@/lib/server-admin";

export default function AdminInterestPage() {
  const router = useRouter();
  const { startProcessing, showSuccess, showError } = useActionFeedback();
  const {
    sortedMembers,
    activeMonthIndex,
    loans,
    transactions,
    handleRecordLoanMonthlyPayment,
  } = useAdminWorkspace();

  const [interestRateInput, setInterestRateInput] = useState("1");
  const [maxLoanRatioInput, setMaxLoanRatioInput] = useState("100");
  const [ruleBanner, setRuleBanner] = useState("");
  const [savingRule, setSavingRule] = useState(false);

  useEffect(() => {
    let active = true;
    fetch("/api/admin/rules", { credentials: "same-origin" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { rules?: FundRulesConfig } | null) => {
        if (active && data?.rules) {
          setInterestRateInput(String(data.rules.interestRatePct));
          setMaxLoanRatioInput(String(data.rules.maxLoanRatioPct));
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const handleSaveInterestRule = async (e: FormEvent) => {
    e.preventDefault();
    setSavingRule(true);
    setRuleBanner("");
    startProcessing("Saving Interest Rule...");
    const minDelay = new Promise((resolve) => setTimeout(resolve, 350));
    try {
      const [res] = await Promise.all([
        fetch("/api/admin/rules", {
          method: "POST",
          credentials: "same-origin",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            interestRatePct: Number(interestRateInput),
            maxLoanRatioPct: Number(maxLoanRatioInput),
          }),
        }),
        minDelay,
      ]);
      if (res.ok) {
        setRuleBanner("Approved interest rate rule saved.");
        showSuccess("Rule Saved", "Approved interest rate rule updated.");
      } else {
        showError("Save Failed", "Unable to save interest rule.");
      }
    } catch {
      await minDelay;
      showError("Save Failed", "Unable to save interest rule.");
    } finally {
      setSavingRule(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Approved Interest Policy Configuration Bar */}
      <div className="px-4 sm:px-5 lg:px-6 pt-5 max-w-[1600px] mx-auto">
        <form
          onSubmit={handleSaveInterestRule}
          className="rounded-xl bg-white border border-slate-200 p-4 shadow-xs flex flex-wrap items-end justify-between gap-4"
        >
          <div>
            <div className="text-xs font-bold text-slate-900">
              Approved Interest Rule Configuration
            </div>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Configure group-approved monthly interest percentage and lending ratio.
            </p>
          </div>
          <div className="flex flex-wrap items-end gap-3">
            <div>
              <label
                htmlFor="interest-rule-rate"
                className="block text-[11px] font-semibold text-slate-600 mb-1"
              >
                Monthly Rate (%)
              </label>
              <input
                id="interest-rule-rate"
                type="number"
                min={0}
                max={25}
                step={0.1}
                value={interestRateInput}
                onChange={(e) => setInterestRateInput(e.target.value)}
                className="w-24 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-semibold text-slate-900"
              />
            </div>
            <div>
              <label
                htmlFor="interest-rule-cap"
                className="block text-[11px] font-semibold text-slate-600 mb-1"
              >
                Max Loan Pool (%)
              </label>
              <input
                id="interest-rule-cap"
                type="number"
                min={10}
                max={100}
                step={5}
                value={maxLoanRatioInput}
                onChange={(e) => setMaxLoanRatioInput(e.target.value)}
                className="w-24 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-semibold text-slate-900"
              />
            </div>
            <button
              type="submit"
              disabled={savingRule}
              className="rounded-lg bg-[#1976f2] hover:bg-[#0e58cf] text-white text-xs font-semibold px-3.5 py-2 cursor-pointer"
            >
              {savingRule ? "Saving..." : "Save Rule"}
            </button>
          </div>
        </form>
        {ruleBanner && (
          <div className="mt-2 rounded-lg bg-emerald-50 border border-emerald-200 px-3 py-2 text-xs font-semibold text-emerald-700">
            {ruleBanner}
          </div>
        )}
      </div>

      <DesktopInterestView
        members={sortedMembers}
        activeMonthIndex={activeMonthIndex}
        loans={loans}
        transactions={transactions}
        onRecordLoanMonthlyPayment={handleRecordLoanMonthlyPayment}
        onOpenMemberDetails={() => router.push("/admin/members")}
      />
    </div>
  );
}
