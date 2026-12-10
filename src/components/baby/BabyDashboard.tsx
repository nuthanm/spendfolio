"use client";

import {
  CHILD_DOCUMENTS,
  ageInYears,
  analyseGoal,
  analyseProtection,
  analyseRetirement,
  analyseStage,
  categoryColorMap,
  monthRange,
  totalsByCategory,
  totalsByMonth,
  type ChildExpenseRow,
  compactINR,
  formatAge,
  yearAtAge,
  type ChildDetails,
  type ChildPlanData,
} from "@/lib/baby";
import { daysUntil, formatINR } from "@/lib/finance";
import { currentMonthKey, formatMonthLabel, todayIsoDate } from "@/lib/dates";
import { MonthBars, TopCategories } from "@/components/baby/expense-charts";
import { Badge } from "@/components/ui";
import { GOAL_COLORS, GoalBar, Ring, Section, Stat } from "@/components/baby/ui";
import { EducationTimeline, MonthlyPlanBar, type PlanSlice } from "@/components/baby/charts";
import { vaccineState } from "@/components/baby/HealthTab";
import type { BabyTab } from "@/components/baby/BabyPageClient";
import { eventColorMap, giftTotals, investedByEvent, investmentSummary, summariseByEvent, type ChildGiftRow, type ChildInvestmentRow } from "@/lib/baby-gifts";

/** How much bigger the monthly amount gets if the start slips by one year. */
function delayMultiplier(returnPct: number, years: number) {
  const n = Math.round(years * 12);
  if (n <= 12) return null;
  const r = returnPct / 100 / 12;
  const f = (m: number) => (r === 0 ? m : (Math.pow(1 + r, m) - 1) / r);
  return f(n) / f(n - 12);
}

export function BabyDashboard({
  details,
  plan,
  expenses,
  gifts,
  investments,
  onOpen,
}: {
  details: ChildDetails;
  plan: ChildPlanData;
  expenses: ChildExpenseRow[];
  gifts: ChildGiftRow[];
  investments: ChildInvestmentRow[];
  onOpen: (tab: BabyTab) => void;
}) {
  const today = todayIsoDate();
  const age = ageInYears(details.dob);
  const name = details.name || "Baby";

  const stages = plan.education.stages.map((s) => analyseStage(s, plan.education, age));
  const activeStages = stages.filter((s) => s.status !== "done");
  const edu = {
    required: activeStages.reduce((t, r) => t + r.required, 0),
    saved: activeStages.reduce((t, r) => t + r.saved, 0),
    monthly: activeStages.reduce((t, r) => t + r.monthly, 0),
  };
  const goals = plan.goals.map((g) => analyseGoal(g, age));
  const [firstGoal, ...otherGoals] = goals;
  const other = {
    required: otherGoals.reduce((t, r) => t + r.required, 0),
    saved: otherGoals.reduce((t, r) => t + r.saved, 0),
    monthly: otherGoals.reduce((t, r) => t + r.monthly, 0),
  };
  const retirement = analyseRetirement(plan.retirement);
  const protection = analyseProtection(plan.protection, today);

  const required = edu.required + goals.reduce((t, g) => t + g.required, 0) + retirement.corpus;
  const saved = edu.saved + goals.reduce((t, g) => t + g.saved, 0) + retirement.saved;
  const monthly = edu.monthly + goals.reduce((t, g) => t + g.monthly, 0) + retirement.monthly;
  const pct = required > 0 ? (saved / required) * 100 : 0;

  const slices: PlanSlice[] = [
    { key: "education", label: "Education", amount: edu.monthly, color: GOAL_COLORS.education },
    ...(firstGoal ? [{ key: "goal-1", label: firstGoal.goal.label, amount: firstGoal.monthly, color: GOAL_COLORS.marriage }] : []),
    ...(otherGoals.length
      ? [{ key: "other", label: otherGoals.length === 1 ? otherGoals[0].goal.label : "Other goals", amount: other.monthly, color: GOAL_COLORS.other }]
      : []),
    { key: "retirement", label: "Retirement", amount: retirement.monthly, color: GOAL_COLORS.retirement },
  ];

  // Coming up
  const nextClass = activeStages
    .filter((s) => s.status !== "free" && s.yearsToStart > 0)
    .sort((a, b) => a.yearsToStart - b.yearsToStart)[0];
  const nextVaccine = plan.vaccines.find((v) => !v.doneOn);
  const nextVaccineState = nextVaccine ? vaccineState(nextVaccine, details.dob) : null;
  const overdue = plan.vaccines.filter((v) => vaccineState(v, details.dob).tone === "debt").length;
  const docsPending = CHILD_DOCUMENTS.filter((d) => !details.documents.includes(d.id));
  const renewDays = protection.nextRenewal ? daysUntil(protection.nextRenewal.renewalDate) : null;

  // Insights
  const insights: string[] = [];
  const firstOpen = activeStages.find((s) => s.status !== "free" && s.yearsToStart > 0);
  const mult = firstOpen ? delayMultiplier(plan.education.returnPct, firstOpen.yearsToStart) : null;
  if (monthly > 0) {
    insights.push(
      `Investing ${formatINR(monthly)} every month from now covers every goal on this page. Set it up as automatic transfers on salary day so it happens before spending.`,
    );
  }
  if (mult && firstOpen) {
    insights.push(
      `Waiting one year makes the monthly amount for ${firstOpen.stage.label} about ${((mult - 1) * 100).toFixed(0)}% higher — the earlier money gets the most years of growth.`,
    );
  }
  if (protection.healthCover < plan.protection.healthTargetToday) {
    insights.push(
      `Health cover is ${compactINR(plan.protection.healthTargetToday - protection.healthCover)} short of the ${compactINR(plan.protection.healthTargetToday)} target. Insurance comes first: one hospital stay can wipe out years of savings.`,
    );
  }
  if (protection.termCover < plan.protection.termTargetToday) {
    insights.push(
      `Term cover on the earning parent is ${compactINR(plan.protection.termTargetToday - protection.termCover)} short. Without it, every goal here depends on income continuing.`,
    );
  }
  insights.push(
    "Rule of thumb: money for a class starting within 3 years is usually kept in low-risk deposits; goals 7+ years away can ride out ups and downs. Move each class's money to safety as its start date gets close, then tick Freedom.",
  );
  insights.push("Review once a year on the birthday: update fees, what is saved, and step the monthly amount up with your salary.");

  // Monthly spending
  const thisMonth = currentMonthKey();
  const byMonth = totalsByMonth(expenses);
  const months12 = monthRange(thisMonth, 12);
  const spentNow = byMonth.get(thisMonth) ?? 0;
  const spentPrev = byMonth.get(months12[10]) ?? 0;
  const spendChange = spentPrev > 0 ? ((spentNow - spentPrev) / spentPrev) * 100 : null;
  const spentAll = expenses.reduce((t, e) => t + e.amount, 0);
  const spendMonths = [...byMonth.values()].filter((v) => v > 0).length;
  const spentYear = months12.reduce((t, k) => t + (byMonth.get(k) ?? 0), 0);

  // Gifts
  const giftSum = giftTotals(gifts);
  const giftEvents = summariseByEvent(gifts);
  const giftInvested = [...investedByEvent(investments, today).values()].reduce((t, v) => t + v, 0);
  const giftChecks = investments.map((i) => ({ closed: i.closed, ...investmentSummary(i, today, details.gender) }));
  const liveInv = giftChecks.filter((x) => !x.closed);
  const giftWorth = liveInv.reduce((t, x) => t + x.valueNow, 0);
  const giftProjected = liveInv.reduce((t, x) => t + x.projected, 0);
  const weak = giftChecks.filter((x) => x.verdict.tone === "debt").length;

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-line bg-white/70 p-5">
        <div className="flex flex-wrap items-center justify-between gap-6">
          <div className="min-w-0">
            <p className="text-sm text-ink-soft">{formatAge(details.dob)}</p>
            <h2 className="mt-1 text-2xl font-bold text-ink">{name}</h2>
            <div className="mt-3 flex flex-wrap gap-2">
              {details.dob ? (
                <Badge tone="neutral">
                  Born {details.dob}
                  {details.birthTime ? ` · ${details.birthTime}` : ""}
                </Badge>
              ) : null}
              {details.nakshatra ? (
                <Badge tone="neutral">
                  {details.nakshatra}
                  {details.nakshatraPada ? ` pada ${details.nakshatraPada}` : ""}
                </Badge>
              ) : null}
              {details.rashi ? <Badge tone="neutral">{details.rashi}</Badge> : null}
              {details.bloodGroup ? <Badge tone="neutral">{details.bloodGroup}</Badge> : null}
              {details.growth.length ? (
                <Badge tone="neutral">
                  {details.growth[details.growth.length - 1].weightKg ?? "—"} kg now
                </Badge>
              ) : null}
            </div>
            {!details.dob ? (
              <button type="button" className="btn-primary mt-4 px-4 py-2 text-sm" onClick={() => onOpen("profile")}>
                Add baby details
              </button>
            ) : null}
          </div>
          <div className="flex items-center gap-4">
            <Ring pct={pct} label="All goals funded" />
            <div>
              <p className="text-xs text-ink-soft">Invest every month</p>
              <p className="font-mono text-2xl font-semibold text-ink">{formatINR(monthly)}</p>
              <p className="mt-1 text-xs text-ink-soft">to fund every goal on time</p>
            </div>
          </div>
        </div>
        <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Stat label="Total needed (future value)" value={compactINR(required)} note="education + goals + retirement" />
          <Stat label="Saved so far" value={compactINR(saved)} tone={saved > 0 ? "good" : undefined} note={`${pct.toFixed(1)}% achieved`} />
          <Stat label="Left to arrange" value={compactINR(Math.max(0, required - saved))} />
          <Stat
            label="Insurance cover"
            value={`${compactINR(protection.healthCover)} / ${compactINR(protection.termCover)}`}
            note="health / term"
          />
        </div>
      </section>

      <Section
        title={`Monthly spending on ${name}`}
        description="What is being spent now, month on month, and where it goes most."
        action={
          <button type="button" className="btn-secondary px-3 py-2 text-sm" onClick={() => onOpen("expenses")}>
            Add expense
          </button>
        }
      >
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Stat
            label={formatMonthLabel(thisMonth)}
            value={formatINR(spentNow)}
            note={spendChange === null ? "no spending last month" : `${spendChange >= 0 ? "▲" : "▼"} ${Math.abs(spendChange).toFixed(0)}% vs last month`}
            tone={spendChange === null ? undefined : spendChange > 0 ? "warn" : "good"}
          />
          <Stat label="Average per month" value={formatINR(spendMonths ? spentAll / spendMonths : 0)} note={`${spendMonths} month${spendMonths === 1 ? "" : "s"} recorded`} />
          <Stat label="Last 12 months" value={compactINR(spentYear)} />
          <Stat label="All time" value={compactINR(spentAll)} note={`${expenses.length} ${expenses.length === 1 ? "entry" : "entries"}`} />
        </div>
        <div className="mt-5 grid gap-6 xl:grid-cols-2">
          <div>
            <h3 className="mb-3 text-sm font-semibold text-ink">Month on month</h3>
            <MonthBars
              months={months12.map((k) => {
                const [y, m] = k.split("-").map(Number);
                const label = new Date(y, m - 1, 1).toLocaleString("en-IN", { month: "short" });
                return { key: k, label, amount: byMonth.get(k) ?? 0 };
              })}
              selected={thisMonth}
              onSelect={() => onOpen("expenses")}
            />
          </div>
          <div>
            <h3 className="mb-3 text-sm font-semibold text-ink">Top 5 categories (all time)</h3>
            <TopCategories items={totalsByCategory(expenses).slice(0, 5)} colors={categoryColorMap(expenses)} total={spentAll} />
          </div>
        </div>
      </Section>

      <Section
        title={`Gifts for ${name}`}
        description="Everything received so far, by event, and how much of the cash is working."
        action={
          <div className="flex gap-2">
            <button type="button" className="btn-secondary px-3 py-2 text-sm" onClick={() => onOpen("gifts")}>
              Add gift
            </button>
            <button type="button" className="btn-secondary px-3 py-2 text-sm" onClick={() => onOpen("gift-investments")}>
              Investments
            </button>
          </div>
        }
      >
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Stat
            label="Total received"
            value={compactINR(giftSum.cash + giftSum.itemValue)}
            note={`${giftSum.gifts} gifts · ${giftSum.givers} people`}
            tone={giftSum.gifts ? "good" : undefined}
          />
          <Stat
            label="Cash / things"
            value={`${compactINR(giftSum.cash)} / ${compactINR(giftSum.itemValue)}`}
            note={giftSum.goldGrams ? `gold ${Number(giftSum.goldGrams.toFixed(3))} g` : `${giftSum.items} items`}
          />
          <Stat
            label="Cash invested"
            value={giftSum.cash > 0 ? `${Math.min(100, (giftInvested / giftSum.cash) * 100).toFixed(0)}%` : "—"}
            note={giftSum.cash > giftInvested ? `${compactINR(giftSum.cash - giftInvested)} idle` : giftSum.cash ? "all cash working" : undefined}
            tone={giftSum.cash > 0 ? (giftSum.cash > giftInvested ? "warn" : "good") : undefined}
          />
          <Stat
            label="Worth now → projected"
            value={`${compactINR(giftWorth)} → ${compactINR(giftProjected)}`}
            note={weak ? `${weak} investment${weak === 1 ? "" : "s"} losing to inflation` : investments.length ? "none losing to inflation" : "nothing invested yet"}
            tone={weak ? "warn" : undefined}
          />
        </div>
        {giftEvents.length ? (
          <div className="mt-5">
            <h3 className="mb-3 text-sm font-semibold text-ink">Received by event</h3>
            <TopCategories
              items={giftEvents.slice(0, 6).map((e) => ({ category: e.event, amount: e.cash + e.itemValue }))}
              colors={eventColorMap(giftEvents)}
              total={giftSum.cash + giftSum.itemValue}
            />
          </div>
        ) : null}
      </Section>

      <div className="grid gap-6 xl:grid-cols-2">
        <Section
          title="Goal progress"
          description="Saved against the future cost of each goal."
          action={
            <button type="button" className="btn-secondary px-3 py-2 text-sm" onClick={() => onOpen("goals")}>
              Edit goals
            </button>
          }
        >
          <div className="space-y-5">
            <GoalBar label="Education (all classes)" saved={edu.saved} required={edu.required} color={GOAL_COLORS.education} />
            {firstGoal ? (
              <GoalBar
                label={`${firstGoal.goal.label} at ${firstGoal.goal.atAge}`}
                saved={firstGoal.saved}
                required={firstGoal.required}
                color={GOAL_COLORS.marriage}
                note={`${compactINR(firstGoal.goal.targetToday)} today`}
              />
            ) : null}
            {otherGoals.length ? (
              <GoalBar
                label={otherGoals.length === 1 ? otherGoals[0].goal.label : `Other goals (${otherGoals.length})`}
                saved={other.saved}
                required={other.required}
                color={GOAL_COLORS.other}
              />
            ) : null}
            <GoalBar
              label={`Retirement in ${plan.retirement.yearsFromNow} yrs`}
              saved={retirement.saved}
              required={retirement.corpus}
              color={GOAL_COLORS.retirement}
              note={`${compactINR(plan.retirement.monthlyToday)}/month today = ${compactINR(retirement.monthlyThen)}/month then`}
            />
          </div>
        </Section>

        <Section title="Monthly saving plan" description="How this month's investment splits across goals.">
          <MonthlyPlanBar slices={slices} />
          <div className="mt-5 border-t border-line pt-4">
            <h3 className="mb-3 text-sm font-semibold text-ink">Protection</h3>
            <div className="space-y-4">
              <GoalBar label="Health cover" saved={protection.healthCover} required={plan.protection.healthTargetToday} color={GOAL_COLORS.education} />
              <GoalBar label="Term life cover" saved={protection.termCover} required={plan.protection.termTargetToday} color={GOAL_COLORS.retirement} />
            </div>
          </div>
        </Section>
      </div>

      <Section
        title="Education fund by class"
        description={`Future cost of each class at ${plan.education.inflationPct}% inflation. ${activeStages.filter((s) => s.status === "free").length} of ${activeStages.length} marked freedom.`}
        action={
          <button type="button" className="btn-secondary px-3 py-2 text-sm" onClick={() => onOpen("education")}>
            Edit classes
          </button>
        }
      >
        <EducationTimeline results={stages} age={age} dob={details.dob} />
      </Section>

      <div className="grid gap-6 xl:grid-cols-2">
        <Section title="Coming up">
          <ul className="divide-y divide-line/70 text-sm">
            <li className="flex items-center justify-between gap-3 py-2.5">
              <span className="min-w-0">
                <span className="block text-ink">Next class to fund</span>
                <span className="block text-xs text-ink-soft">
                  {nextClass
                    ? `${nextClass.stage.label} in ${nextClass.yearsToStart.toFixed(1)} yrs${
                        yearAtAge(details.dob, nextClass.stage.startAge) ? ` (${yearAtAge(details.dob, nextClass.stage.startAge)})` : ""
                      }`
                    : "Every upcoming class is funded"}
                </span>
              </span>
              {nextClass ? <span className="font-mono text-ink">{compactINR(nextClass.gap)} left</span> : <Badge tone="safe">✓ Done</Badge>}
            </li>
            <li className="flex items-center justify-between gap-3 py-2.5">
              <span className="min-w-0">
                <span className="block text-ink">Next vaccine</span>
                <span className="block text-xs text-ink-soft">{nextVaccine ? nextVaccine.label : "All given"}</span>
              </span>
              {nextVaccineState ? <Badge tone={nextVaccineState.tone}>{nextVaccineState.label}</Badge> : <Badge tone="safe">✓ Done</Badge>}
            </li>
            {overdue > 1 ? (
              <li className="flex items-center justify-between gap-3 py-2.5">
                <span className="text-ink">Overdue vaccines</span>
                <Badge tone="debt">{overdue} overdue</Badge>
              </li>
            ) : null}
            <li className="flex items-center justify-between gap-3 py-2.5">
              <span className="min-w-0">
                <span className="block text-ink">Next policy renewal</span>
                <span className="block text-xs text-ink-soft">
                  {protection.nextRenewal
                    ? `${protection.nextRenewal.insurer || "Policy"} on ${protection.nextRenewal.renewalDate}`
                    : "No renewal dates added"}
                </span>
              </span>
              {renewDays !== null ? <Badge tone={renewDays <= 30 ? "tight" : "neutral"}>in {renewDays} days</Badge> : null}
            </li>
            <li className="flex items-center justify-between gap-3 py-2.5">
              <span className="min-w-0">
                <span className="block text-ink">Documents</span>
                <span className="block text-xs text-ink-soft">
                  {docsPending.length ? `Pending: ${docsPending.map((d) => d.label).join(", ")}` : "All documents done"}
                </span>
              </span>
              <Badge tone={docsPending.length ? "tight" : "safe"}>
                {CHILD_DOCUMENTS.length - docsPending.length}/{CHILD_DOCUMENTS.length}
              </Badge>
            </li>
          </ul>
        </Section>

        <Section title="How to work this plan" description="Worked out from your numbers. Returns and inflation are assumptions, not guarantees.">
          <ol className="list-decimal space-y-2 pl-5 text-sm text-ink">
            {insights.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ol>
        </Section>
      </div>
    </div>
  );
}
