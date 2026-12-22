import "server-only";
import { toEuro } from "./commission";
import { addDays, sofiaDay } from "./dates";
import { HOURS_PER_DAY, workingDays } from "./workdays";
import type { DealKind } from "./options";
import type { SessionContext } from "./session";
import { createClient } from "./supabase/server";
import { STARTED_ON } from "./personal";

export type Goals = {
  dailyCalls: number;
  dailyViewings: number;
  dailyListings: number;
  monthlyTarget: number;
  yearlyTarget: number;
  monthlyBonus: string | null;
  yearlyBonus: string | null;
};

export type BoardRow = {
  profileId: string;
  name: string;
  avatarPath: string | null;
  commission: number;
  deals: number;
  points: number;
};

/** The agency's teams and offices, and where each person sits — for the teams' and offices' ranking. */
export type BoardGroups = {
  teams: { id: string; name: string }[];
  offices: { id: string; name: string }[];
  placeOf: Record<string, { teamId: string | null; officeId: string | null }>;
};

/** A broker's own numbers for the home screen. Only confirmed commission counts. */
export async function getMyNumbers(session: SessionContext, today: string) {
  const supabase = await createClient();
  const me = session.userId;
  const org = session.organizationId;
  const yearStart = `${today.slice(0, 4)}-01-01`;
  const yearEnd = `${today.slice(0, 4)}-12-31`;
  const monthStart = `${today.slice(0, 7)}-01`;
  const yearAgo = addDays(today, -365);
  const since = new Date(Date.now() - 36 * 3_600_000).toISOString();

  const [won, listings, buyers, goals, acts, listedLately] = await Promise.all([
    supabase
      .from("deals")
      .select("commission:net_commission, closed_on, confirmed_at, price, currency")
      .eq("broker_id", me)
      .eq("status", "won")
      .gte("closed_on", yearAgo < yearStart ? yearAgo : yearStart),
    supabase
      .from("properties")
      .select("id", { count: "exact", head: true })
      .eq("organization_id", org)
      .eq("responsible_broker_id", me)
      .eq("status", "active")
      .in("operation_type", ["sale", "rent"]),
    supabase
      .from("clients")
      .select("id", { count: "exact", head: true })
      .eq("organization_id", org)
      .eq("responsible_broker_id", me)
      .overlaps("types", ["buyer", "tenant", "investor"])
      .not("stage", "in", "(deal,lost)"),
    supabase.from("broker_goals").select("*").eq("organization_id", org).eq("profile_id", me).maybeSingle(),
    supabase.from("activities").select("type, occurred_at").eq("profile_id", me).gte("occurred_at", since),
    supabase
      .from("properties")
      .select("created_at")
      .eq("organization_id", org)
      .eq("responsible_broker_id", me)
      .in("operation_type", ["sale", "rent"])
      .gte("created_at", since),
  ]);

  const deals = (won.data ?? []).map((d) => ({
    amount: Number(d.commission ?? 0),
    // the sale price in euro (USD can't be converted — left out)
    volume: d.price === null ? 0 : (toEuro(Number(d.price), d.currency) ?? 0),
    day: d.closed_on as string,
    confirmed: Boolean(d.confirmed_at),
  }));
  const sum = (list: typeof deals) => list.reduce((total, d) => total + d.amount, 0);
  const confirmed = deals.filter((d) => d.confirmed);
  const thisYear = confirmed.filter((d) => d.day >= yearStart);

  const g = goals.data;
  const target: Goals = {
    dailyCalls: g?.daily_calls ?? 0,
    dailyViewings: g?.daily_viewings ?? 0,
    dailyListings: g?.daily_listings ?? 0,
    monthlyTarget: Number(g?.monthly_target ?? 0),
    yearlyTarget: Number(g?.yearly_target ?? 0),
    monthlyBonus: g?.monthly_bonus ?? null,
    yearlyBonus: g?.yearly_bonus ?? null,
  };

  // What an hour is worth, on a yearly basis: commission over the last 12 months
  // ÷ every working day in those 12 months × 8 hours — but none from before BRIXA came into use.
  const from = STARTED_ON > addDays(yearAgo, 1) ? STARTED_ON : addDays(yearAgo, 1);
  const yearHours = workingDays(from, today) * HOURS_PER_DAY;
  const last12 = sum(confirmed.filter((d) => d.day >= from));
  const hourValue = last12 > 0 && yearHours > 0 ? last12 / yearHours : null;

  // …and what each working hour left this year has to bring in for the yearly target.
  const ytd = sum(thisYear);
  const hoursLeft = Math.max(HOURS_PER_DAY, workingDays(today, yearEnd) * HOURS_PER_DAY);
  const needPerHour = target.yearlyTarget > 0 ? Math.max(0, target.yearlyTarget - ytd) / hoursLeft : null;

  const todays = (acts.data ?? []).filter((a) => sofiaDay(a.occurred_at) === today);

  return {
    ytdDeals: thisYear.length,
    ytdCommission: ytd,
    ytdTurnover: thisYear.reduce((total, d) => total + d.volume, 0),
    pendingTurnover: deals.filter((d) => !d.confirmed && d.day >= yearStart).reduce((total, d) => total + d.volume, 0),
    pendingCommission: sum(deals.filter((d) => !d.confirmed && d.day >= yearStart)),
    monthCommission: sum(confirmed.filter((d) => d.day >= monthStart)),
    activeListings: listings.count ?? 0,
    activeBuyers: buyers.count ?? 0,
    goals: target,
    hourValue,
    yearHours,
    needPerHour,
    today: {
      calls: todays.filter((a) => a.type === "call").length,
      viewings: todays.filter((a) => a.type === "viewing").length,
      listings: (listedLately.data ?? []).filter((p) => sofiaDay(p.created_at) === today).length,
    },
  };
}

const STEP_COLUMNS = ["viewing_on", "offer_on", "deposit_on", "preliminary_on", "notary_on"] as const;
const STEPS = ["viewing", "offer", "deposit", "preliminary", "notary"] as const;

export type UpcomingStep = {
  dealId: string;
  title: string;
  kind: DealKind;
  stage: (typeof STEPS)[number];
  day: string;
  /** HH:MM, when scheduled at a set time */
  time: string | null;
  brokerName: string | null;
};

/** Scheduled deal steps in the next two weeks (own deals; managers: the whole agency). */
export async function getUpcomingSteps(session: SessionContext, today: string): Promise<UpcomingStep[]> {
  const supabase = await createClient();
  const until = addDays(today, 14);
  let query = supabase
    .from("deals")
    .select(
      `id, kind, stage, broker_id, ${STEP_COLUMNS.join(", ")}, ${STEPS.map((s) => `${s}_time`).join(", ")},
      property:properties(title), client:clients(full_name), broker:profiles!deals_broker_id_fkey(full_name, email)`
    )
    .eq("organization_id", session.organizationId)
    .eq("status", "open")
    .or(STEP_COLUMNS.map((c) => `and(${c}.gte.${today},${c}.lte.${until})`).join(","));
  if (!session.isManager) query = query.eq("broker_id", session.userId);
  const { data, error } = await query;
  if (error) {
    console.error("Loading upcoming deal steps failed:", error.message);
    return [];
  }

  const steps: UpcomingStep[] = [];
  for (const row of (data ?? []) as unknown as Record<string, unknown>[]) {
    const current = STEPS.indexOf(row.stage as (typeof STEPS)[number]);
    STEPS.forEach((stage, index) => {
      const day = row[STEP_COLUMNS[index]] as string | null;
      if (!day || day < today || day > until) return;
      // Only steps still ahead (the viewing / the notary while the deal waits at it).
      if (index < current || (index === current && stage !== "viewing" && stage !== "notary")) return;
      const property = row.property as { title: string } | null;
      const client = row.client as { full_name: string } | null;
      const broker = row.broker as { full_name: string | null; email: string } | null;
      steps.push({
        dealId: row.id as string,
        title: property?.title ?? client?.full_name ?? "",
        kind: row.kind as DealKind,
        stage,
        day,
        time: (row[`${stage}_time`] as string | null)?.slice(0, 5) ?? null,
        brokerName: row.broker_id === session.userId ? null : (broker?.full_name || broker?.email || null),
      });
    });
  }
  return steps.sort((a, b) => a.day.localeCompare(b.day) || (a.time ?? "99").localeCompare(b.time ?? "99"));
}

/** The agency's ranking for this month and this year (commission + activity points). */
export async function getLeaderboards(organizationId: string) {
  const supabase = await createClient();
  const [[month, year], { data: teams }, { data: offices }, { data: places }] = await Promise.all([
    Promise.all((["month", "year"] as const).map((period) => supabase.rpc("leaderboard", { target_org: organizationId, period }))),
    supabase.from("teams").select("id, name, office_id").eq("organization_id", organizationId).order("name"),
    supabase.from("offices").select("id, name").eq("organization_id", organizationId).order("created_at"),
    supabase.from("organization_members").select("profile_id, office_id, team_id").eq("organization_id", organizationId),
  ]);
  const rows = (data: unknown): BoardRow[] =>
    ((data ?? []) as {
      profile_id: string;
      full_name: string | null;
      email: string;
      avatar_path: string | null;
      commission: number | string;
      deals: number;
      points: number;
    }[]).map((r) => ({
      profileId: r.profile_id,
      name: r.full_name || r.email,
      avatarPath: r.avatar_path,
      commission: Number(r.commission),
      deals: r.deals,
      points: r.points,
    }));
  if (month.error) console.error("Loading the ranking failed:", month.error.message);
  // a person's team decides their office
  const teamOffice = new Map((teams ?? []).map((tm) => [tm.id as string, tm.office_id as string | null]));
  const groups: BoardGroups = {
    teams: (teams ?? []).map((tm) => ({ id: tm.id, name: tm.name })),
    offices: offices ?? [],
    placeOf: Object.fromEntries(
      (places ?? []).map((p) => [
        p.profile_id,
        { teamId: p.team_id, officeId: (p.team_id && teamOffice.get(p.team_id)) || p.office_id },
      ])
    ),
  };
  return { month: rows(month.data), year: rows(year.data), groups };
}

export type StaleDeal = { id: string; title: string; kind: DealKind; stage: string; days: number; broker: string | null };

/** Managers: open deals with no stage change for over two weeks, the longest first. */
export async function getStaleDeals(session: SessionContext, today: string, limit = 6): Promise<StaleDeal[]> {
  const supabase = await createClient();
  const { data: deals } = await supabase
    .from("deals")
    .select("id, kind, stage, created_at, property:properties(title), client:clients(full_name), broker:profiles!deals_broker_id_fkey(full_name, email)")
    .eq("organization_id", session.organizationId)
    .eq("status", "open")
    .limit(500);
  const rows = (deals ?? []) as unknown as {
    id: string;
    kind: DealKind;
    stage: string;
    created_at: string;
    property: { title: string } | null;
    client: { full_name: string } | null;
    broker: { full_name: string | null; email: string } | null;
  }[];
  if (rows.length === 0) return [];
  const { data: log } = await supabase
    .from("deal_stage_log")
    .select("deal_id, changed_at")
    .in("deal_id", rows.map((d) => d.id))
    .order("changed_at", { ascending: false });
  const last = new Map<string, string>();
  for (const row of log ?? []) if (!last.has(row.deal_id)) last.set(row.deal_id, row.changed_at);
  const dayMs = 86_400_000;
  return rows
    .map((d) => ({
      id: d.id,
      title: d.property?.title ?? d.client?.full_name ?? "",
      kind: d.kind,
      stage: d.stage,
      days: Math.floor((Date.parse(`${today}T12:00:00Z`) - Date.parse(`${sofiaDay(last.get(d.id) ?? d.created_at)}T12:00:00Z`)) / dayMs),
      broker: d.broker?.full_name || d.broker?.email || null,
    }))
    .filter((d) => d.days > 14)
    .sort((a, b) => b.days - a.days)
    .slice(0, limit);
}
