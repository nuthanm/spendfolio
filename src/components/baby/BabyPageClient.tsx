"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  createChild,
  deleteChild,
  getBabyData,
  saveChildDetails,
  saveChildPlan,
  type BabyData,
} from "@/lib/actions/baby";
import type { ChildDetails, ChildExpenseRow, ChildPlanData } from "@/lib/baby";
import { listChildExpenses } from "@/lib/actions/baby-expenses";
import { currentMonthKey } from "@/lib/dates";
import { ExpensesTab } from "@/components/baby/ExpensesTab";
import { listChildGifts, listChildInvestments } from "@/lib/actions/baby-gifts";
import { investedByEvent, type ChildGiftRow, type ChildInvestmentRow } from "@/lib/baby-gifts";
import { GiftsTab } from "@/components/baby/GiftsTab";
import { GiftInvestmentsTab } from "@/components/baby/GiftInvestmentsTab";
import { todayIsoDate } from "@/lib/dates";
import { listChildSupplies } from "@/lib/actions/baby-supplies";
import type { SupplyRow } from "@/lib/baby-supplies";
import { SuppliesTab } from "@/components/baby/SuppliesTab";
import { BabyDashboard } from "@/components/baby/BabyDashboard";
import { ProfileTab } from "@/components/baby/ProfileTab";
import { EducationTab } from "@/components/baby/EducationTab";
import { ProtectionTab } from "@/components/baby/ProtectionTab";
import { GoalsTab } from "@/components/baby/GoalsTab";
import { RetirementTab } from "@/components/baby/RetirementTab";
import { HealthTab } from "@/components/baby/HealthTab";
import { OfficialLinksTab } from "@/components/OfficialLinksTab";

export type BabyTab = "dashboard" | "expenses" | "supplies" | "gifts" | "gift-investments" | "profile" | "education" | "protection" | "goals" | "retirement" | "health" | "links";

const TABS: { id: BabyTab; label: string }[] = [
  { id: "dashboard", label: "Dashboard" },
  { id: "expenses", label: "Monthly expenses" },
  { id: "supplies", label: "Regular items" },
  { id: "gifts", label: "Gifts" },
  { id: "gift-investments", label: "Gift investments" },
  { id: "profile", label: "Baby details" },
  { id: "education", label: "Education" },
  { id: "protection", label: "Insurance" },
  { id: "goals", label: "Marriage & goals" },
  { id: "retirement", label: "Retirement" },
  { id: "health", label: "Vaccines & growth" },
  { id: "links", label: "Official links" },
];

export function BabyPageClient({ initialData }: { initialData: BabyData }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [data, setData] = useState(initialData);
  const [details, setDetails] = useState<ChildDetails>(initialData.child.details);
  const [plan, setPlan] = useState<ChildPlanData>(initialData.child.plan);
  const [dirty, setDirty] = useState(false);
  const [tab, setTab] = useState<BabyTab>("dashboard");
  const [adding, setAdding] = useState(false);
  const [newName, setNewName] = useState("");
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [expenses, setExpenses] = useState<ChildExpenseRow[]>([]);
  const [monthKey, setMonthKey] = useState(currentMonthKey);
  const childId = data.child.id;

  useEffect(() => {
    let live = true;
    listChildExpenses(childId)
      .then((rows) => live && setExpenses(rows))
      .catch(() => live && setExpenses([]));
    return () => {
      live = false;
    };
  }, [childId]);

  const [gifts, setGifts] = useState<ChildGiftRow[]>([]);
  const [investments, setInvestments] = useState<ChildInvestmentRow[]>([]);
  const [investEvent, setInvestEvent] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    Promise.all([listChildGifts(childId), listChildInvestments(childId)])
      .then(([g, i]) => {
        if (!live) return;
        setGifts(g);
        setInvestments(i);
      })
      .catch(() => {
        if (!live) return;
        setGifts([]);
        setInvestments([]);
      });
    return () => {
      live = false;
    };
  }, [childId]);

  // Tagged with the child it belongs to, so one child's list never shows under another.
  const [supplies, setSupplies] = useState<{ childId: string; rows: SupplyRow[] | null } | null>(null);

  useEffect(() => {
    let live = true;
    listChildSupplies(childId)
      .then((rows) => live && setSupplies({ childId, rows }))
      .catch(() => live && setSupplies({ childId, rows: null }));
    return () => {
      live = false;
    };
  }, [childId]);

  function reloadSupplies(message: string) {
    listChildSupplies(childId)
      .then((rows) => setSupplies({ childId, rows }))
      .catch(() => setSupplies({ childId, rows: null }));
    flash(message);
  }

  function reloadGifts(message: string) {
    Promise.all([listChildGifts(childId), listChildInvestments(childId)]).then(([g, i]) => {
      setGifts(g);
      setInvestments(i);
    });
    flash(message);
  }

  function openInvestments(event?: string) {
    setInvestEvent(event ?? null);
    setTab("gift-investments");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function reloadExpenses(message: string) {
    listChildExpenses(childId).then(setExpenses);
    flash(message);
  }
  const [success, setSuccess] = useState<string | null>(null);

  function load(next: BabyData) {
    setData(next);
    setDetails(next.child.details);
    setPlan(next.child.plan);
    setDirty(false);
  }

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  function flash(message: string) {
    setSuccess(message);
    setTimeout(() => setSuccess(null), 2000);
  }

  function updateDetails(updater: (prev: ChildDetails) => ChildDetails) {
    setDetails(updater);
    setDirty(true);
  }

  function updatePlan(updater: (prev: ChildPlanData) => ChildPlanData) {
    setPlan(updater);
    setDirty(true);
  }

  function setUrl(id: string) {
    const params = new URLSearchParams(searchParams.toString());
    params.set("id", id);
    router.replace(`/baby?${params.toString()}`, { scroll: false });
  }

  function switchTo(id: string) {
    if (dirty && !confirm("You have unsaved changes. Switch without saving?")) return;
    setUrl(id);
    startTransition(async () => load(await getBabyData(id)));
  }

  function save() {
    const id = data.child.id;
    startTransition(async () => {
      const [a, b] = await Promise.all([
        saveChildDetails(id, JSON.stringify(details)),
        saveChildPlan(id, JSON.stringify(plan)),
      ]);
      const failed = "error" in a ? a : "error" in b ? b : null;
      if (failed && "error" in failed) {
        setError(failed.error);
        return;
      }
      setError(null);
      load(await getBabyData(id));
      flash("Saved");
    });
  }

  function discard() {
    setDetails(data.child.details);
    setPlan(data.child.plan);
    setDirty(false);
  }

  function addChild(e: React.FormEvent) {
    e.preventDefault();
    if (dirty && !confirm("You have unsaved changes. Add a child without saving?")) return;
    startTransition(async () => {
      const res = await createChild(newName);
      if ("error" in res) {
        setError(res.error);
        return;
      }
      if (res.id) {
        setUrl(res.id);
        load(await getBabyData(res.id));
        setTab("profile");
      }
      setAdding(false);
      setNewName("");
      flash("Child added");
    });
  }

  function removeChild() {
    const name = details.name || "this child";
    if (!confirm(`Delete ${name} and the whole plan? This cannot be undone.`)) return;
    startTransition(async () => {
      const res = await deleteChild(data.child.id);
      if ("error" in res) {
        setError(res.error);
        return;
      }
      const next = await getBabyData();
      setUrl(next.child.id);
      load(next);
      flash("Deleted");
    });
  }

  return (
    <div className="space-y-6 anim-rise">
      {error ? <div role="alert" className="notice-error">{error}</div> : null}
      {success ? <div role="status" className="notice-success">{success}</div> : null}

      <section className="flex flex-wrap items-end justify-between gap-3 rounded-xl border border-line bg-white/50 p-4">
        <label className="min-w-56 flex-1">
          <span className="mb-1 block text-xs text-ink-soft">Child</span>
          <select className="field" value={data.child.id} disabled={pending} onChange={(e) => switchTo(e.target.value)}>
            {data.children.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn-secondary px-3 py-2 text-sm" disabled={pending} onClick={() => setAdding((v) => !v)}>
            {adding ? "Cancel" : "Add child"}
          </button>
          {data.children.length > 1 ? (
            <button type="button" className="px-3 py-2 text-sm text-coral hover:underline" disabled={pending} onClick={removeChild}>
              Delete child
            </button>
          ) : null}
        </div>
        {adding ? (
          <form className="flex w-full flex-wrap items-end gap-2" onSubmit={addChild}>
            <label className="min-w-56 flex-1">
              <span className="mb-1 block text-xs text-ink-soft">Name (or leave blank)</span>
              <input className="field" value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="Baby" />
            </label>
            <button className="btn-primary px-4 py-2 text-sm" type="submit" disabled={pending}>
              Create
            </button>
          </form>
        ) : null}
      </section>

      <nav aria-label="Baby sections" className="sticky top-2 z-20 rounded-2xl border border-line bg-surface p-1.5 shadow-[var(--shadow-soft)]">
        <div className="flex gap-1 overflow-x-auto">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              data-active={tab === t.id}
              aria-current={tab === t.id ? "page" : undefined}
              className="min-h-10 shrink-0 whitespace-nowrap rounded-xl px-3.5 py-2 text-sm font-medium text-ink-soft transition-colors hover:bg-paper-deep/60 hover:text-ink data-[active=true]:bg-paper-deep data-[active=true]:text-ink"
              onClick={() => setTab(t.id)}
            >
              {t.label}
            </button>
          ))}
        </div>
      </nav>

      {tab === "dashboard" ? <BabyDashboard details={details} plan={plan} expenses={expenses} gifts={gifts} investments={investments} onOpen={setTab} /> : null}
      {tab === "expenses" ? (
        <ExpensesTab
          childId={childId}
          childName={details.name || "Baby"}
          expenses={expenses}
          monthKey={monthKey}
          onMonthKey={setMonthKey}
          onChanged={reloadExpenses}
        />
      ) : null}
      {tab === "supplies" ? (
        supplies?.childId !== childId ? (
          <p className="font-mono text-sm text-ink-soft">Loading regular items…</p>
        ) : supplies.rows === null ? (
          <div role="alert" className="notice-error">Could not load the regular items. Refresh the page to try again.</div>
        ) : (
          <SuppliesTab
            key={childId}
            childId={childId}
            childName={details.name || "Baby"}
            supplies={supplies.rows}
            monthKey={monthKey}
            onMonthKey={setMonthKey}
            onChanged={reloadSupplies}
          />
        )
      ) : null}
      {tab === "gifts" ? (
        <GiftsTab
          childId={childId}
          childName={details.name || "Baby"}
          gifts={gifts}
          investedByEvent={investedByEvent(investments, todayIsoDate())}
          onChanged={reloadGifts}
          onOpenInvestments={openInvestments}
        />
      ) : null}
      {tab === "gift-investments" ? (
        <GiftInvestmentsTab
          childId={childId}
          childName={details.name || "Baby"}
          gender={details.gender}
          gifts={gifts}
          investments={investments}
          initialEvent={investEvent}
          onChanged={reloadGifts}
          onOpenGifts={() => setTab("gifts")}
        />
      ) : null}
      {tab === "profile" ? <ProfileTab details={details} onChange={updateDetails} /> : null}
      {tab === "education" ? <EducationTab details={details} plan={plan} onChange={updatePlan} /> : null}
      {tab === "protection" ? <ProtectionTab details={details} plan={plan} onChange={updatePlan} /> : null}
      {tab === "goals" ? <GoalsTab details={details} plan={plan} onChange={updatePlan} /> : null}
      {tab === "retirement" ? <RetirementTab plan={plan} onChange={updatePlan} /> : null}
      {tab === "health" ? (
        <HealthTab details={details} plan={plan} onDetails={updateDetails} onPlan={updatePlan} />
      ) : null}
      {tab === "links" ? <OfficialLinksTab module="baby" /> : null}

      {dirty ? (
        <div className="sticky bottom-24 z-30 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-surface px-4 py-3 shadow-[var(--shadow-soft)] md:bottom-4">
          <p className="text-sm font-medium text-ink">You have unsaved changes</p>
          <div className="flex gap-2">
            <button type="button" className="btn-secondary px-4 py-2 text-sm" disabled={pending} onClick={discard}>
              Discard
            </button>
            <button type="button" className="btn-primary px-4 py-2 text-sm" disabled={pending} onClick={save}>
              {pending ? "Saving…" : "Save"}
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
