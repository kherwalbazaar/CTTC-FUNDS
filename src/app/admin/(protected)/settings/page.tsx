"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { useActionFeedback } from "@/components/ActionFeedbackProvider";
import type {
  AdminAccountRecord,
  AdminActivityLog,
  FundRulesConfig,
} from "@/lib/server-admin";

export default function AdminSettingsPage() {
  const { startProcessing, showSuccess, showError } = useActionFeedback();
  const [accounts, setAccounts] = useState<AdminAccountRecord[]>([]);
  const [logs, setLogs] = useState<AdminActivityLog[]>([]);
  const [rules, setRules] = useState<FundRulesConfig>({
    interestRatePct: 1,
    maxLoanRatioPct: 100,
    monthlyCycleLabel: "Oct 2026 – Sep 2027",
    requireLoanApproval: false,
  });

  const [newLoginId, setNewLoginId] = useState("");
  const [newDisplayName, setNewDisplayName] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [newRole, setNewRole] = useState<"Admin" | "Super Admin">("Admin");
  const [statusMessage, setStatusMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [savingAccount, setSavingAccount] = useState(false);
  const [savingRules, setSavingRules] = useState(false);

  const loadAll = useCallback(async () => {
    try {
      const [accRes, actRes, ruleRes] = await Promise.all([
        fetch("/api/admin/accounts", { credentials: "same-origin" }),
        fetch("/api/admin/activity", { credentials: "same-origin" }),
        fetch("/api/admin/rules", { credentials: "same-origin" }),
      ]);
      if (accRes.ok) {
        const d = (await accRes.json()) as { accounts?: AdminAccountRecord[] };
        if (Array.isArray(d.accounts)) setAccounts(d.accounts);
      }
      if (actRes.ok) {
        const d = (await actRes.json()) as { logs?: AdminActivityLog[] };
        if (Array.isArray(d.logs)) setLogs(d.logs);
      }
      if (ruleRes.ok) {
        const d = (await ruleRes.json()) as { rules?: FundRulesConfig };
        if (d.rules) setRules(d.rules);
      }
    } catch {
      // ignore transient load failure
    }
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([
      fetch("/api/admin/accounts", { credentials: "same-origin" }).then((r) => (r.ok ? r.json() : null)),
      fetch("/api/admin/activity", { credentials: "same-origin" }).then((r) => (r.ok ? r.json() : null)),
      fetch("/api/admin/rules", { credentials: "same-origin" }).then((r) => (r.ok ? r.json() : null)),
    ])
      .then(([accData, actData, ruleData]) => {
        if (!active) return;
        const acc = accData as { accounts?: AdminAccountRecord[] } | null;
        if (acc && Array.isArray(acc.accounts)) setAccounts(acc.accounts);
        const act = actData as { logs?: AdminActivityLog[] } | null;
        if (act && Array.isArray(act.logs)) setLogs(act.logs);
        const rl = ruleData as { rules?: FundRulesConfig } | null;
        if (rl?.rules) setRules(rl.rules);
      })
      .catch(() => {
        // ignore transient load failure
      });
    return () => {
      active = false;
    };
  }, []);

  const handleAddAccount = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMessage("");
    setStatusMessage("");
    setSavingAccount(true);
    startProcessing("Saving Administrator...");
    const minDelay = new Promise((resolve) => setTimeout(resolve, 350));
    try {
      const [res] = await Promise.all([
        fetch("/api/admin/accounts", {
          method: "POST",
          credentials: "same-origin",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            loginId: newLoginId,
            displayName: newDisplayName,
            password: newPassword,
            role: newRole,
          }),
        }),
        minDelay,
      ]);
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        const msg = data.error || "Unable to save administrator account.";
        setErrorMessage(msg);
        showError("Save Failed", msg);
        return;
      }
      const savedId = newLoginId.trim();
      setNewLoginId("");
      setNewDisplayName("");
      setNewPassword("");
      setStatusMessage("Administrator account saved.");
      showSuccess(
        "Administrator Saved",
        `Account '${savedId}' saved successfully.`
      );
      await loadAll();
    } catch {
      await minDelay;
      showError("Save Failed", "Unable to save administrator account.");
    } finally {
      setSavingAccount(false);
    }
  };

  const handleRemoveAccount = async (loginId: string) => {
    setErrorMessage("");
    setStatusMessage("");
    startProcessing("Removing Administrator...");
    const minDelay = new Promise((resolve) => setTimeout(resolve, 350));
    try {
      const [res] = await Promise.all([
        fetch("/api/admin/accounts", {
          method: "DELETE",
          credentials: "same-origin",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ loginId }),
        }),
        minDelay,
      ]);
      if (res.ok) {
        setStatusMessage(`Removed administrator '${loginId}'.`);
        showSuccess(
          "Administrator Removed",
          `Removed administrator '${loginId}'.`
        );
        await loadAll();
      } else {
        showError("Remove Failed", `Unable to remove '${loginId}'.`);
      }
    } catch {
      await minDelay;
      showError("Remove Failed", `Unable to remove '${loginId}'.`);
    }
  };

  const handleSaveRules = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMessage("");
    setStatusMessage("");
    setSavingRules(true);
    startProcessing("Saving Fund Rules...");
    const minDelay = new Promise((resolve) => setTimeout(resolve, 350));
    try {
      const [res] = await Promise.all([
        fetch("/api/admin/rules", {
          method: "POST",
          credentials: "same-origin",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(rules),
        }),
        minDelay,
      ]);
      const data = (await res.json()) as { error?: string; rules?: FundRulesConfig };
      if (!res.ok) {
        const msg = data.error || "Unable to update fund rules.";
        setErrorMessage(msg);
        showError("Update Failed", msg);
        return;
      }
      if (data.rules) setRules(data.rules);
      setStatusMessage("Approved fund rules updated.");
      showSuccess("Rules Updated", "Approved fund rules saved successfully.");
      await loadAll();
    } catch {
      await minDelay;
      showError("Update Failed", "Unable to update fund rules.");
    } finally {
      setSavingRules(false);
    }
  };

  return (
    <div className="p-4 sm:p-6 space-y-6 max-w-[1400px] mx-auto">
      {statusMessage && (
        <div className="rounded-lg bg-emerald-50 border border-emerald-200 px-4 py-2.5 text-xs font-semibold text-emerald-700">
          {statusMessage}
        </div>
      )}
      {errorMessage && (
        <div className="rounded-lg bg-red-50 border border-red-200 px-4 py-2.5 text-xs font-semibold text-red-700">
          {errorMessage}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Administrator Accounts */}
        <section className="lg:col-span-6 rounded-xl bg-white border border-slate-200 p-5 shadow-xs space-y-4">
          <div>
            <h2 className="text-sm font-bold text-slate-900">
              Administrator Accounts
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Manage authorized Login IDs and passwords stored securely via salted scrypt hashes.
            </p>
          </div>

          <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg overflow-hidden">
            {accounts.map((acc) => (
              <div
                key={acc.loginId}
                className="px-4 py-2.5 flex items-center justify-between gap-3 text-xs bg-white"
              >
                <div>
                  <div className="font-semibold text-slate-900">
                    {acc.displayName}{" "}
                    <span className="text-slate-400 font-normal">
                      ({acc.loginId})
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-500">
                    {acc.role} {acc.isPrimary ? "• Server Primary" : ""}
                  </div>
                </div>
                {!acc.isPrimary && (
                  <button
                    type="button"
                    onClick={() => void handleRemoveAccount(acc.loginId)}
                    className="rounded-md border border-red-200 bg-red-50 hover:bg-red-100 px-2.5 py-1 text-[11px] font-semibold text-red-700 cursor-pointer"
                  >
                    Remove
                  </button>
                )}
              </div>
            ))}
          </div>

          <form
            onSubmit={handleAddAccount}
            className="pt-2 border-t border-slate-100 space-y-3"
          >
            <div className="text-xs font-bold text-slate-800">
              Add / Update Secondary Administrator
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                required
                placeholder="Login ID (min 3 chars)"
                value={newLoginId}
                onChange={(e) => setNewLoginId(e.target.value)}
                className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-medium"
              />
              <input
                type="text"
                placeholder="Display Name"
                value={newDisplayName}
                onChange={(e) => setNewDisplayName(e.target.value)}
                className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-medium"
              />
              <input
                type="password"
                required
                minLength={6}
                placeholder="Password (min 6 chars)"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-medium"
              />
              <select
                value={newRole}
                onChange={(e) =>
                  setNewRole(
                    e.target.value === "Super Admin" ? "Super Admin" : "Admin"
                  )
                }
                className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-medium bg-white"
              >
                <option value="Admin">Admin</option>
                <option value="Super Admin">Super Admin</option>
              </select>
            </div>
            <button
              type="submit"
              disabled={savingAccount}
              className="rounded-lg bg-[#1976f2] hover:bg-[#0e58cf] text-white text-xs font-semibold px-4 py-2 cursor-pointer"
            >
              {savingAccount ? "Saving..." : "Save Administrator"}
            </button>
          </form>
        </section>

        {/* Approved Fund Rules & Permissions */}
        <section className="lg:col-span-6 rounded-xl bg-white border border-slate-200 p-5 shadow-xs space-y-4">
          <div>
            <h2 className="text-sm font-bold text-slate-900">
              Approved Fund Rules &amp; Permissions
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Public access is read-only; all writes require HTTP-only admin authentication.
            </p>
          </div>

          <form onSubmit={handleSaveRules} className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Monthly Interest Rate (%)
                </label>
                <input
                  type="number"
                  min={0}
                  max={25}
                  step={0.1}
                  value={rules.interestRatePct}
                  onChange={(e) =>
                    setRules({
                      ...rules,
                      interestRatePct: Number(e.target.value),
                    })
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Max Lending Pool Ratio (%)
                </label>
                <input
                  type="number"
                  min={10}
                  max={100}
                  step={5}
                  value={rules.maxLoanRatioPct}
                  onChange={(e) =>
                    setRules({
                      ...rules,
                      maxLoanRatioPct: Number(e.target.value),
                    })
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                Cycle Label
              </label>
              <input
                type="text"
                value={rules.monthlyCycleLabel}
                onChange={(e) =>
                  setRules({ ...rules, monthlyCycleLabel: e.target.value })
                }
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold"
              />
            </div>

            <label className="flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={rules.requireLoanApproval}
                onChange={(e) =>
                  setRules({ ...rules, requireLoanApproval: e.target.checked })
                }
                className="rounded border-slate-300"
              />
              <span>Require Pending Approval review step before loan disbursement</span>
            </label>

            <button
              type="submit"
              disabled={savingRules}
              className="rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold px-4 py-2 cursor-pointer"
            >
              {savingRules ? "Saving Rules..." : "Save Fund Rules"}
            </button>
          </form>

          <div className="rounded-lg bg-slate-50 border border-slate-200 p-3 text-[11px] text-slate-600 space-y-1">
            <div>
              <strong className="text-slate-800">PUBLIC:</strong> Read-only access
              to Dashboard, Members, Collections, Transactions, Loans, Interest,
              Reports &amp; Why Join. Direct Firestore writes are rejected.
            </div>
            <div>
              <strong className="text-slate-800">ADMIN:</strong> Cookie-verified
              server session access via <code>/admin/login</code> and{" "}
              <code>firebase-admin</code>.
            </div>
          </div>
        </section>
      </div>

      {/* Activity Logs */}
      <section className="rounded-xl bg-white border border-slate-200 shadow-xs overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h2 className="text-sm font-bold text-slate-900">
              Administrator Activity Logs
            </h2>
            <p className="text-xs text-slate-500">
              Server-recorded sign-ins, saves, account changes, and rule updates
            </p>
          </div>
          <span className="text-xs text-slate-500">{logs.length} entries</span>
        </div>

        <div className="divide-y divide-slate-100">
          {logs.length === 0 ? (
            <div className="p-6 text-center text-xs text-slate-500">
              No administrator activity recorded yet.
            </div>
          ) : (
            logs.map((log) => (
              <div
                key={log.id}
                className="px-5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
              >
                <div>
                  <span className="font-semibold text-slate-900">
                    {log.summary}
                  </span>
                  <span className="ml-2 text-[11px] text-slate-500">
                    ({log.loginId} &bull; {log.action})
                  </span>
                </div>
                <span className="text-[11px] text-slate-400 tabular-nums">
                  {log.createdAt
                    ? new Date(log.createdAt).toLocaleString()
                    : ""}
                </span>
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  );
}
