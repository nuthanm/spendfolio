"use client";

import { useEffect, useState, useTransition } from "react";
import { AppShellWithModules } from "@/components/AppShellWithModules";
import {
  changePasswordAction,
  confirmTotpSetupAction,
  deleteAccountAction,
  setTotpEnabledAction,
} from "@/lib/actions/auth";
import { exportAllData } from "@/lib/actions/dashboard";
import { getSessionUser } from "@/lib/actions/session";
import { getEnabledModules, setModuleEnabled } from "@/lib/actions/modules";
import type { WealthModule } from "@/lib/modules";
import { WEALTH_MODULES, MODULE_ROUTES } from "@/lib/modules";
import { ViewLinkSection } from "@/app/account/ViewLinkSection";
import { ThemePicker } from "@/components/ThemePicker";

export default function AccountPage() {
  const [twoFA, setTwoFA] = useState(true);
  const [email, setEmail] = useState("");
  const [changingPassword, setChangingPassword] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [disableCode, setDisableCode] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [qr, setQr] = useState<string | null>(null);
  const [setupCode, setSetupCode] = useState("");
  const [exportType, setExportType] = useState<"expenses" | "gold" | "silver" | "house">("expenses");
  const [expenseScope, setExpenseScope] = useState<"whole" | "month">("whole");
  const [expenseMonth, setExpenseMonth] = useState(() => new Date().toISOString().slice(0, 7));
  const [pending, startTransition] = useTransition();
  const [enabledModules, setEnabledModulesState] = useState<WealthModule[]>([]);

  useEffect(() => {
    getSessionUser().then((u) => {
      if (u) {
        setEmail(u.email);
        setTwoFA(u.totpEnabled);
      }
    });
    getEnabledModules().then(setEnabledModulesState);
  }, []);

  function downloadExport(format: "json" | "csv") {
    startTransition(async () => {
      const data = await exportAllData();
      if (format === "json") {
        const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
        triggerDownload(blob, `spendfolio-complete-export-${Date.now()}.json`);
        setMessage("Complete export downloaded (expenses, income, gold, silver, house, and custom fields).");
        return;
      }

      // CSV export with multiple sections
      const lines: string[] = [];
      
      // Expenses section
      lines.push("=== EXPENSES ===");
      lines.push("date,label,amount,remarks,renewalDate");
      lines.push(
        ...data.expenses.map(
          (e) =>
            `${e.date},${JSON.stringify(e.label)},${e.amount},${JSON.stringify(e.remarks)},${e.renewalDate || ""}`,
        ),
      );
      
      // Income section
      lines.push("");
      lines.push("=== INCOME SOURCES ===");
      lines.push("source,amount,recurring,createdAt");
      lines.push(
        ...data.incomes.map(
          (i) =>
            `${JSON.stringify(i.name)},${i.amount},${i.recurring},${new Date(i.createdAt).toISOString().substring(0, 10)}`,
        ),
      );
      
      // House section
      if (data.house.expenses.length > 0) {
        lines.push("");
        lines.push("=== HOUSE EXPENSES ===");
        lines.push("date,propertyId,kind,category,amount,quantity,unit,quantityText,recurring,note");
        lines.push(
          ...data.house.expenses.map(
            (e) =>
              `${e.date},${JSON.stringify(e.houseId)},${JSON.stringify(e.kind)},${JSON.stringify(e.category)},${e.amount},${e.quantity ?? ""},${JSON.stringify(e.unit)},${JSON.stringify(e.quantityText)},${e.recurring},${JSON.stringify(e.note)}`,
          ),
        );
      }
      
      // Gold section
      if (data.gold.transactions.length > 0) {
        lines.push("");
        lines.push("=== GOLD TRANSACTIONS ===");
        lines.push("date,type,grams,ratePerGram,totalAmount");
        lines.push(
          ...data.gold.transactions.map(
            (t) =>
              `${t.date},${t.type},${t.grams},${t.ratePerGram},${t.totalAmount}`,
          ),
        );
      }
      
      // Silver section
      if (data.silver.transactions.length > 0) {
        lines.push("");
        lines.push("=== SILVER TRANSACTIONS ===");
        lines.push("date,type,grams,ratePerGram,totalAmount");
        lines.push(
          ...data.silver.transactions.map(
            (t) =>
              `${t.date},${t.type},${t.grams},${t.ratePerGram},${t.totalAmount}`,
          ),
        );
      }

      const blob = new Blob([lines.join("\n")], { type: "text/csv" });
      triggerDownload(blob, `spendfolio-complete-export-${Date.now()}.csv`);
      setMessage("Complete export downloaded (includes expenses, income, gold, silver, and house data).");
    });
  }

  function downloadSpreadsheet() {
    const params = new URLSearchParams({ type: exportType });
    if (exportType === "expenses") {
      params.set("scope", expenseScope);
      if (expenseScope === "month") params.set("month", expenseMonth);
    }
    const link = document.createElement("a");
    link.href = `/api/export?${params.toString()}`;
    link.click();
    setMessage(
      exportType === "expenses"
        ? `Expense spreadsheet download started (${expenseScope === "whole" ? "one worksheet per month" : expenseMonth}).`
        : `${exportType[0].toUpperCase()}${exportType.slice(1)} spreadsheet download started.`,
    );
  }

  return (
    <AppShellWithModules
      title="Account"
      subtitle="Export your data, manage 2FA, change password, or leave — your ledger stays under your control."
      enabledModules={enabledModules}
    >
      <p className="mb-6 font-mono text-sm text-ink-soft anim-rise">
        Signed in as <span className="text-ink">{email || "…"}</span>
      </p>

      <div className="grid gap-6 lg:grid-cols-2">
        <ViewLinkSection />
        <section className="rounded-2xl border border-line bg-white/50 p-5 anim-rise">
          <h2 className="text-lg font-bold text-ink">Wealth modules</h2>
          <p className="mt-2 text-sm text-ink-soft">
            Enable Gold, Silver, House, or Baby planning to get started.
          </p>
          <div className="mt-4 space-y-2">
            {WEALTH_MODULES.map((module) => (
              <label key={module} className="flex items-center gap-3 rounded border border-line/60 bg-white/40 p-3 cursor-pointer hover:bg-white/50">
                <input
                  type="checkbox"
                  checked={enabledModules.includes(module)}
                  onChange={(e) =>
                    startTransition(async () => {
                      const res = await setModuleEnabled(module, e.target.checked);
                      if (res.ok) {
                        setEnabledModulesState(res.enabled);
                        setMessage(`${MODULE_ROUTES[module].label} ${e.target.checked ? "enabled" : "disabled"}.`);
                      } else {
                        setMessage(res.error);
                      }
                    })
                  }
                  className="h-4 w-4 rounded border-line/60 cursor-pointer"
                  disabled={pending}
                />
                <div>
                  <p className="font-medium text-ink">{MODULE_ROUTES[module].label}</p>
                  <p className="text-xs text-ink-soft">
                    {module === "gold" && "Track gold accumulation, goals, and profit/loss on sales"}
                    {module === "silver" && "Track silver accumulation, goals, and profit/loss on sales"}
                    {module === "house" && "Track multiple properties, builder payments, living costs, and house contacts"}
                    {module === "baby" && "Birth details, education fund per class, insurance cover, marriage and retirement goals, vaccines"}
                  </p>
                </div>
              </label>
            ))}
          </div>
        </section>

        <section className="rounded-2xl border border-line bg-white/50 p-5 anim-rise-delay-1">
          <h2 className="text-lg font-bold text-ink">Export data</h2>
          <p className="mt-2 text-sm text-ink-soft">
            Download detailed Excel workbooks for expenses, gold, silver, or house tracking.
          </p>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <label className="text-sm font-medium text-ink">
              Data to export
              <select className="field mt-1 w-full" value={exportType} onChange={(event) => setExportType(event.target.value as typeof exportType)}>
                <option value="expenses">Expenses</option>
                <option value="gold">Gold</option>
                <option value="silver">Silver</option>
                <option value="house">House</option>
              </select>
            </label>
            {exportType === "expenses" ? (
              <label className="text-sm font-medium text-ink">
                Expense period
                <select className="field mt-1 w-full" value={expenseScope} onChange={(event) => setExpenseScope(event.target.value as typeof expenseScope)}>
                  <option value="whole">Whole export (worksheet per month)</option>
                  <option value="month">Month on month</option>
                </select>
              </label>
            ) : null}
            {exportType === "expenses" && expenseScope === "month" ? (
              <label className="text-sm font-medium text-ink sm:col-span-2">
                Month
                <input className="field mt-1 w-full" type="month" value={expenseMonth} onChange={(event) => setExpenseMonth(event.target.value)} />
              </label>
            ) : null}
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <button type="button" className="btn-primary px-4 py-2 text-sm" onClick={downloadSpreadsheet}>
              Download Excel
            </button>
            <button
              type="button"
              className="btn-primary px-4 py-2 text-sm"
              disabled={pending}
              onClick={() => downloadExport("csv")}
            >
              Export CSV
            </button>
            <button
              type="button"
              className="btn-secondary px-4 py-2 text-sm"
              disabled={pending}
              onClick={() => downloadExport("json")}
            >
              Export JSON
            </button>
          </div>
        </section>

        <section className="rounded-2xl border border-line bg-white/50 p-5 anim-rise-delay-2">
          <h2 className="text-lg font-bold text-ink">Appearance</h2>
          <p className="mt-2 mb-4 text-sm text-ink-soft">
            Choose light or dark, or follow your device. Saved on this device.
          </p>
          <ThemePicker />
        </section>

        <section className="rounded-2xl border border-line bg-white/50 p-5 anim-rise-delay-2">
          <h2 className="text-lg font-bold text-ink">Two-factor authentication</h2>
          <p className="mt-2 text-sm text-ink-soft">
            Authenticator app required on every login when enabled.
          </p>
          <div className="mt-4 flex items-center justify-between gap-4 rounded-xl border border-line px-4 py-3">
            <div>
              <p className="font-medium text-ink">Authenticator 2FA</p>
              <p className="font-mono text-xs text-ink-soft">
                {twoFA ? "Enabled" : "Disabled"}
              </p>
            </div>
            {twoFA ? (
              <div className="flex flex-col items-end gap-2">
                <input
                  className="field w-32 font-mono text-sm"
                  placeholder="2FA code"
                  value={disableCode}
                  onChange={(e) => setDisableCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                />
                <button
                  type="button"
                  className="btn-secondary px-4 py-2 text-sm"
                  disabled={pending}
                  onClick={() =>
                    startTransition(async () => {
                      const res = await setTotpEnabledAction(false, disableCode);
                      if (res.error) setMessage(res.error);
                      else {
                        setTwoFA(false);
                        setMessage("2FA disabled.");
                        setDisableCode("");
                      }
                    })
                  }
                >
                  Disable
                </button>
              </div>
            ) : (
              <button
                type="button"
                className="btn-primary px-4 py-2 text-sm"
                disabled={pending}
                onClick={() =>
                  startTransition(async () => {
                    const res = await setTotpEnabledAction(true);
                    if (res.error) setMessage(res.error);
                    else {
                      setQr(res.qrDataUrl || null);
                      setSetupCode("");
                      setMessage("Scan the QR code, then enter a code to turn 2FA on.");
                    }
                  })
                }
              >
                Enable
              </button>
            )}
          </div>
          {qr ? (
            <div className="mt-4 text-center">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={qr} alt="2FA QR" className="mx-auto h-40 w-40" />
              <div className="mt-3 flex items-center justify-center gap-2">
                <input
                  className="field w-32 font-mono text-sm"
                  placeholder="2FA code"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  value={setupCode}
                  onChange={(e) => setSetupCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                />
                <button
                  type="button"
                  className="btn-primary px-4 py-2 text-sm"
                  disabled={pending || setupCode.length !== 6}
                  onClick={() =>
                    startTransition(async () => {
                      const res = await confirmTotpSetupAction(setupCode);
                      if (res.error) setMessage(res.error);
                      else {
                        setTwoFA(true);
                        setQr(null);
                        setSetupCode("");
                        setMessage("2FA enabled.");
                      }
                    })
                  }
                >
                  Confirm
                </button>
              </div>
            </div>
          ) : null}
        </section>

        <section className="rounded-2xl border border-line bg-white/50 p-5 anim-rise-delay-3">
          <h2 className="text-lg font-bold text-ink">Change password</h2>
          <p className="mt-2 text-sm text-ink-soft">
            Password changes always ask for a fresh 2FA code when 2FA is on.
          </p>

          {!changingPassword ? (
            <button
              type="button"
              className="btn-secondary mt-4 px-4 py-2 text-sm"
              onClick={() => setChangingPassword(true)}
            >
              Start password change
            </button>
          ) : (
            <form
              className="mt-4 space-y-3"
              onSubmit={(e) => {
                e.preventDefault();
                const fd = new FormData(e.currentTarget);
                startTransition(async () => {
                  const res = await changePasswordAction(fd);
                  if (res.error) setMessage(res.error);
                  else {
                    setMessage("Password updated.");
                    setChangingPassword(false);
                  }
                });
              }}
            >
              <input className="field" type="password" name="current" placeholder="Current password" required />
              <input className="field" type="password" name="next" placeholder="New password" minLength={8} required />
              <input className="field font-mono" name="code" placeholder="2FA code" required />
              <div className="flex gap-2">
                <button type="submit" className="btn-primary px-4 py-2 text-sm" disabled={pending}>
                  Confirm with 2FA
                </button>
                <button
                  type="button"
                  className="btn-secondary px-4 py-2 text-sm"
                  onClick={() => setChangingPassword(false)}
                >
                  Cancel
                </button>
              </div>
            </form>
          )}
        </section>

        <section className="rounded-2xl border border-coral/30 bg-coral/5 p-5 anim-rise-delay-4">
          <h2 className="text-lg font-bold text-ink">Delete account</h2>
          <p className="mt-2 text-sm text-ink-soft">
            Permanently removes your ledger. Export first if you need a copy.
          </p>
          {!confirmDelete ? (
            <button
              type="button"
              className="mt-4 min-h-10 rounded-xl border border-coral px-4 py-2 text-sm text-coral transition-colors hover:bg-coral/10"
              onClick={() => setConfirmDelete(true)}
            >
              Delete account
            </button>
          ) : (
            <form
              className="mt-4 space-y-3"
              onSubmit={(e) => {
                e.preventDefault();
                const fd = new FormData(e.currentTarget);
                startTransition(async () => {
                  const res = await deleteAccountAction(fd);
                  if (res?.error) setMessage(res.error);
                });
              }}
            >
              <p className="text-sm text-coral">Type DELETE and enter 2FA to confirm.</p>
              <input className="field" name="confirm" placeholder="DELETE" required />
              <input className="field font-mono" name="code" placeholder="2FA code" required />
              <div className="flex gap-2">
                <button type="submit" className="bg-coral px-4 py-2 text-sm text-on-ink" disabled={pending}>
                  Confirm delete
                </button>
                <button
                  type="button"
                  className="btn-secondary px-4 py-2 text-sm"
                  onClick={() => setConfirmDelete(false)}
                >
                  Keep account
                </button>
              </div>
            </form>
          )}
        </section>
      </div>

      {message ? (
        <p className="rounded-xl mt-6 border border-line bg-white/60 px-4 py-3 font-mono text-sm text-ink">
          {message}
        </p>
      ) : null}

      <p className="mt-8 font-mono text-xs text-ink-soft">
        Logout invalidates the session token in the database. Returning always requires password +
        2FA again.
      </p>
    </AppShellWithModules>
  );
}

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
