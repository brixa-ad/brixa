"use client";

import { useState, useTransition } from "react";
import { Check, Loader2, RotateCcw, Save } from "lucide-react";
import { savePlan } from "@/app/(app)/plan/actions";
import { useI18n } from "@/components/I18nProvider";
import { buttonClass, inputClass } from "@/components/ui/form";
import { formatNumber, formatPrice } from "@/lib/format";
import { CATCH_UP_DAYS, RATE_LIMITS, catchUpDeals, planNumbers, type PlanRates, type RateSource } from "@/lib/game";
import { fmt } from "@/lib/i18n/dictionaries";

type Inputs = {
  goal: number | null;
  managerTarget: number;
  bigWhy: string | null;
  /** my part of the commission, % */
  share: number;
  /** the whole commission of my deals this year */
  commissions: number;
  /** the agency's usual commission for a sale, % */
  salePercent: number;
  /** my hot and warm clients now */
  activeClients: number;
  rates: Record<keyof PlanRates, { value: number; source: RateSource }>;
  workDaysLeft: number;
  yearWorkDays: number;
};

const STEP: Record<keyof PlanRates, number> = { avgCommission: 100, viewingsPerDeal: 0.5, callsPerViewing: 1, listingsPerDeal: 0.1, monthsToClose: 0.5, clientLoss: 5 };
const RATE_KEYS: (keyof PlanRates)[] = ["avgCommission", "viewingsPerDeal", "callsPerViewing", "monthsToClose", "clientLoss", "listingsPerDeal"];

/**
 * The business plan as a simulator: what the broker wants to earn a year (their own share of the commissions)
 * worked backwards into deals, viewings and calls a month, a week and a day (from their own rates), with sliders to try "what if I got better at…".
 */
export function PlanSimulator({ inputs }: { inputs: Inputs }) {
  const { t, lang } = useI18n();
  const real = Object.fromEntries(RATE_KEYS.map((k) => [k, inputs.rates[k].value])) as PlanRates;
  const [goalText, setGoalText] = useState(inputs.goal === null ? "" : String(Math.round(inputs.goal)));
  const [shareText, setShareText] = useState(String(inputs.share));
  const [why, setWhy] = useState(inputs.bigWhy ?? "");
  const [rates, setRates] = useState<PlanRates>(real);
  const [saved, setSaved] = useState<"idle" | "ok" | "error">("idle");
  const [pending, startTransition] = useTransition();

  const parsed = Number(goalText.replace(/[\s,.]/g, ""));
  const goal = goalText.trim() && Number.isFinite(parsed) && parsed >= 0 ? parsed : null;
  const parsedShare = Number(shareText.replace(",", "."));
  const shareOk = shareText.trim() !== "" && Number.isFinite(parsedShare) && parsedShare > 0 && parsedShare <= 100;
  const share = shareOk ? parsedShare : inputs.share;
  const earned = (inputs.commissions * share) / 100;
  const plan = goal !== null && goal > 0 ? planNumbers(goal, rates, share, inputs.yearWorkDays) : null;
  const reached = goal !== null && earned >= goal;
  const catchUp = plan && goal !== null ? catchUpDeals(goal, earned, plan, inputs.workDaysLeft) : null;
  const changed = RATE_KEYS.some((k) => rates[k] !== real[k]);
  const euro = (n: number) => formatPrice(n, "EUR", lang) ?? "0";
  const num = (n: number, digits = 0) => formatNumber(n, lang, digits) ?? "0";
  const sliderMax = Math.max(300_000, (goal ?? 0) * 1.5);

  const sourceLabel: Record<RateSource, string> = {
    own: t.game.sourceOwn,
    agency: t.game.sourceAgency,
    default: t.game.sourceDefault,
  };
  const rateLabel: Record<keyof PlanRates, string> = {
    avgCommission: t.game.rateAvgCommission,
    viewingsPerDeal: t.game.rateViewingsPerDeal,
    callsPerViewing: t.game.rateCallsPerViewing,
    listingsPerDeal: t.game.rateListingsPerDeal,
    monthsToClose: t.game.rateMonthsToClose,
    clientLoss: t.game.rateClientLoss,
  };
  const rateText = (k: keyof PlanRates, v: number) => (k === "avgCommission" ? euro(v) : k === "clientLoss" ? `${num(v)}%` : num(v, 1));

  function save() {
    if (!shareOk) return;
    setSaved("idle");
    startTransition(async () => {
      const result = await savePlan(goal, why, share);
      setSaved(result.ok ? "ok" : "error");
    });
  }

  // the funnel, widest first: calls → viewings → clients in work → deals → the money; the pace in big, the year's total under the name
  const funnel = plan
    ? [
        { label: t.game.needCalls, value: num(plan.perDay.calls), unit: t.game.unitDay, hint: fmt(t.game.perYear, { n: num(plan.calls) }) },
        { label: t.game.needViewings, value: num(plan.perDay.viewings, 1), unit: t.game.unitDay, hint: fmt(t.game.perWeekYear, { week: num(plan.perWeek.viewings), n: num(plan.viewings) }) },
        { label: t.game.needClients, value: num(plan.clients), unit: t.game.unitAlways, hint: t.game.clientsKind },
        { label: t.game.needDeals, value: num(plan.perMonth.deals, 1), unit: t.game.unitMonth, hint: fmt(t.game.perYear, { n: num(plan.deals) }) },
        { label: t.game.needIncome, value: euro(plan.perMonth.income), unit: t.game.unitMonth, hint: null },
      ]
    : [];

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
      {/* ---- the goal ---- */}
      <section className="rounded-2xl border border-line bg-surface p-5 shadow-xs sm:p-6">
        <h2 className="text-base font-semibold">{t.game.planTitle}</h2>
        <p className="mt-1 text-sm text-muted">{t.game.planHint}</p>

        <label className="mt-5 block">
          <span className="mb-1.5 block text-sm font-medium text-fg-2">{t.game.goal}</span>
          <input
            inputMode="numeric"
            value={goalText}
            onChange={(e) => {
              setGoalText(e.target.value.replace(/[^\d\s]/g, ""));
              setSaved("idle");
            }}
            placeholder="60 000"
            className={`${inputClass} text-lg font-bold tabular-nums`}
          />
        </label>
        <input
          type="range"
          min={0}
          max={sliderMax}
          step={1000}
          value={goal ?? 0}
          onChange={(e) => {
            setGoalText(e.target.value);
            setSaved("idle");
          }}
          aria-label={t.game.goal}
          className="mt-3 w-full accent-accent"
        />
        {goal !== null && goal > 0 && <p className="mt-1 text-sm font-semibold tabular-nums">{fmt(t.game.goalMonthly, { amount: euro(goal / 12) })}</p>}
        {inputs.managerTarget > 0 && (
          <p className="mt-1 text-xs text-muted">
            {fmt(t.game.goalManager, { amount: euro(inputs.managerTarget), mine: euro((inputs.managerTarget * share) / 100) })}
          </p>
        )}

        <label className="mt-5 block">
          <span className="mb-1.5 block text-sm font-medium text-fg-2">{t.business.share}</span>
          <input
            inputMode="decimal"
            value={shareText}
            onChange={(e) => {
              setShareText(e.target.value.replace(/[^\d.,]/g, ""));
              setSaved("idle");
            }}
            aria-invalid={!shareOk}
            className={`${inputClass} tabular-nums`}
          />
          <span className={`mt-1 block text-xs ${shareOk ? "text-muted" : "font-medium text-danger"}`}>
            {shareOk ? t.game.shareHint : t.game.shareInvalid}
          </span>
        </label>

        <label className="mt-5 block">
          <span className="mb-1.5 block text-sm font-medium text-fg-2">{t.game.why}</span>
          <textarea
            value={why}
            onChange={(e) => {
              setWhy(e.target.value);
              setSaved("idle");
            }}
            rows={2}
            maxLength={500}
            placeholder={t.game.whyPlaceholder}
            className={inputClass}
          />
        </label>

        <div className="mt-4 flex flex-wrap items-center gap-3">
          <button type="button" onClick={save} disabled={pending || !shareOk} className={buttonClass.primary}>
            {pending ? <Loader2 className="size-4 animate-spin" /> : <Save className="size-4" />}
            {t.game.save}
          </button>
          {saved === "ok" && (
            <span className="inline-flex items-center gap-1 text-sm font-medium text-success">
              <Check className="size-4" />
              {t.game.saved}
            </span>
          )}
          {saved === "error" && <span className="text-sm font-medium text-danger">{t.errors.generic}</span>}
        </div>
      </section>

      {/* ---- what it takes ---- */}
      <section className="rounded-2xl border border-line bg-surface p-5 shadow-xs sm:p-6">
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="text-base font-semibold">{t.game.earned}</h2>
          <span className="text-lg font-bold tabular-nums">{euro(earned)}</span>
        </div>
        {inputs.commissions > 0 && share < 100 && (
          <p className="text-right text-xs text-muted">{fmt(t.game.earnedHint, { share: num(share, 2), amount: euro(inputs.commissions) })}</p>
        )}
        {goal !== null && goal > 0 && (
          <>
            <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-raised">
              <div
                className={`h-full rounded-full ${reached ? "bg-success" : "bg-gradient-to-r from-accent to-brand-cyan"}`}
                style={{ width: `${Math.min(100, (earned / goal) * 100)}%` }}
              />
            </div>
            <p className="mt-1.5 text-xs text-muted">
              {reached ? t.game.goalReached : fmt(t.game.remaining, { amount: euro(goal - earned) })}
            </p>
          </>
        )}

        {!plan ? (
          <p className="mt-6 rounded-xl border border-dashed border-line-strong px-4 py-8 text-center text-sm text-muted">{t.game.noGoal}</p>
        ) : !reached ? (
          <>
            <p className="mb-3 mt-6 text-xs font-semibold uppercase tracking-wide text-subtle">{t.game.needTitle}</p>
            <ol className="space-y-1.5">
              {funnel.map((step, i) => (
                <li key={step.label} className="flex justify-center">
                  <div
                    className="flex items-center justify-between gap-3 rounded-xl bg-gradient-to-r from-accent/20 to-brand-cyan/20 px-4 py-2.5 ring-1 ring-accent/25"
                    style={{ width: `${100 - i * 9}%` }}
                  >
                    <span className="min-w-0">
                      <span className="block text-sm font-semibold leading-tight">{step.label}</span>
                      {step.hint !== null && <span className="block text-[11px] leading-snug text-muted">{step.hint}</span>}
                    </span>
                    <span className="shrink-0 text-right">
                      <span className="block text-lg font-bold leading-tight tabular-nums">{step.value}</span>
                      <span className="block text-[11px] text-muted">{step.unit}</span>
                    </span>
                  </div>
                </li>
              ))}
            </ol>
            <p className={`mt-3 rounded-xl px-4 py-2.5 text-sm ${inputs.activeClients >= plan.clients ? "bg-success/10 text-success" : "bg-warning/10 text-fg-2"}`}>
              {fmt(t.game.clientsNow, { n: num(inputs.activeClients) })}{" "}
              <span className="font-semibold">
                {inputs.activeClients >= plan.clients ? t.game.clientsEnough : fmt(t.game.clientsMissing, { n: num(plan.clients - inputs.activeClients), need: num(plan.clients) })}
              </span>
            </p>
            <div className="mt-3 grid grid-cols-2 gap-3">
              {[
                { label: t.game.needNewClients, value: plan.perMonth.newClients },
                { label: t.game.needListings, value: plan.perMonth.listings },
              ].map((x) => (
                <div key={x.label} className="rounded-xl bg-raised/60 px-4 py-2.5">
                  <span className="block text-sm font-semibold">{x.label}</span>
                  <span className="mt-0.5 block text-lg font-bold leading-tight tabular-nums">{num(x.value, 1)}</span>
                  <span className="block text-[11px] text-muted">{t.game.unitMonth}</span>
                </div>
              ))}
            </div>

            <div className="mt-5 border-t border-line-soft pt-4 text-sm text-fg-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-subtle">{t.game.howTitle}</p>
              <ul className="mt-2 space-y-1.5 tabular-nums">
                <li>{fmt(t.game.howDeal, { commission: euro(rates.avgCommission), share: num(share, 2), mine: euro(plan.perDeal) })}</li>
                <li>
                  {fmt(t.game.howDeals, { goal: euro(goal ?? 0), mine: euro(plan.perDeal), deals: num(plan.deals), month: num(plan.perMonth.deals, 1) })}
                </li>
                <li>
                  {fmt(t.game.howClients, {
                    deals: num(plan.perMonth.deals, 1),
                    months: num(rates.monthsToClose, 1),
                    loss: num(rates.clientLoss),
                    n: num(plan.clients),
                  })}
                </li>
                <li>
                  {fmt(t.game.howViewings, { deals: num(plan.deals), rate: num(rates.viewingsPerDeal, 1), year: num(plan.viewings), n: num(plan.perDay.viewings, 1) })}
                </li>
                <li>{fmt(t.game.howCalls, { viewings: num(plan.viewings), rate: num(rates.callsPerViewing, 1), year: num(plan.calls), n: num(plan.perDay.calls) })}</li>
                {inputs.salePercent > 0 && (
                  <li>
                    {fmt(t.game.howSales, {
                      amount: euro(Math.round((plan.perMonth.deals * rates.avgCommission) / (inputs.salePercent / 100) / 1000) * 1000),
                      percent: num(inputs.salePercent, 2),
                    })}
                  </li>
                )}
              </ul>
            </div>
            {catchUp !== null && <p className="mt-3 text-xs text-muted">{fmt(t.game.catchUp, { n: num(catchUp, 1) })}</p>}
            {inputs.workDaysLeft < CATCH_UP_DAYS && <p className="mt-3 text-xs text-muted">{fmt(t.game.yearEnd, { n: inputs.workDaysLeft })}</p>}
          </>
        ) : (
          <p className="mt-6 rounded-xl bg-success/10 px-4 py-6 text-center text-sm font-semibold text-success">{t.game.goalReached}</p>
        )}
      </section>

      {/* ---- the rates: try "what if" ---- */}
      <section className="rounded-2xl border border-line bg-surface p-5 shadow-xs sm:p-6 lg:col-span-2">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold">{t.game.ratesTitle}</h2>
            <p className="mt-1 text-sm text-muted">{t.game.ratesHint}</p>
          </div>
          {changed && (
            <button type="button" onClick={() => setRates(real)} className={buttonClass.ghost}>
              <RotateCcw className="size-4" />
              {t.game.reset}
            </button>
          )}
        </div>
        <div className="mt-5 grid grid-cols-1 gap-5 sm:grid-cols-2">
          {RATE_KEYS.map((k) => (
            <label key={k} className="block">
              <span className="flex items-baseline justify-between gap-3 text-sm">
                <span className="font-medium text-fg-2">{rateLabel[k]}</span>
                <span className={`font-bold tabular-nums ${rates[k] !== real[k] ? "text-accent-fg" : ""}`}>{rateText(k, rates[k])}</span>
              </span>
              <input
                type="range"
                min={RATE_LIMITS[k][0]}
                max={k === "avgCommission" ? Math.max(20_000, real[k] * 3) : RATE_LIMITS[k][1]}
                step={STEP[k]}
                value={rates[k]}
                onChange={(e) => setRates((prev) => ({ ...prev, [k]: Number(e.target.value) }))}
                className="mt-2 w-full accent-accent"
              />
              <span className="text-[11px] text-subtle">
                {rateText(k, real[k])} · {sourceLabel[inputs.rates[k].source]}
              </span>
            </label>
          ))}
        </div>
      </section>
    </div>
  );
}
