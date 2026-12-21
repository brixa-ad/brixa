/**
 * The game: levels from experience (the activity points of all time), streaks of good days,
 * badges in tiers, and the business plan worked backwards from the goal (The Millionaire
 * Real Estate Agent's economic model: goal → deals → viewings → calls).
 * Pure functions — used on the server and in the plan's simulator.
 */
import { addDays } from "./dates";
import { isWorkingDay } from "./workdays";

// ---------------------------------------------------------------------------
// Levels
// ---------------------------------------------------------------------------

/** Experience needed for each level (the titles are in the dictionary, game.levels). */
export const LEVEL_XP = [0, 300, 1000, 2500, 5000, 10000, 20000, 40000] as const;

export type Level = {
  /** 0-based */
  index: number;
  xp: number;
  /** where this level starts and the next one begins (null at the top) */
  from: number;
  to: number | null;
  /** 0–1 of the way to the next level */
  progress: number;
};

export function levelFor(xp: number): Level {
  const points = Math.max(0, Math.floor(xp));
  let index = 0;
  while (index + 1 < LEVEL_XP.length && points >= LEVEL_XP[index + 1]) index++;
  const from = LEVEL_XP[index];
  const to = index + 1 < LEVEL_XP.length ? LEVEL_XP[index + 1] : null;
  return { index, xp: points, from, to, progress: to === null ? 1 : (points - from) / (to - from) };
}

// ---------------------------------------------------------------------------
// Streaks
// ---------------------------------------------------------------------------

/** A good day: at least this many activity points (20 calls, or 4 viewings, or 2 listings…). */
export const STREAK_POINTS = 20;

/**
 * Good days in a row, counted back from today. Weekends and holidays don't break a streak
 * (a good one still counts); today doesn't break it while it's still going.
 */
export function streaks(points: Map<string, number>, today: string, lookBack = 400) {
  const good = (day: string) => (points.get(day) ?? 0) >= STREAK_POINTS;

  let current = 0;
  for (let i = 0, day = today; i < lookBack; i++, day = addDays(day, -1)) {
    if (good(day)) current++;
    else if (day !== today && isWorkingDay(day)) break;
  }

  let best = current;
  let run = 0;
  for (let i = lookBack - 1; i >= 0; i--) {
    const day = addDays(today, -i);
    if (good(day)) best = Math.max(best, ++run);
    else if (isWorkingDay(day) && day !== today) run = 0;
  }
  return { current, best, today: points.get(today) ?? 0 };
}

// ---------------------------------------------------------------------------
// Badges: each area has five tiers (bronze → diamond)
// ---------------------------------------------------------------------------

export const BADGES = {
  deals: [1, 10, 25, 50, 100],
  commission: [10_000, 50_000, 100_000, 250_000, 500_000],
  listings: [1, 10, 50, 100, 250],
  exclusives: [1, 5, 15, 30, 60],
  viewings: [10, 100, 250, 500, 1000],
  calls: [100, 500, 1000, 2500, 5000],
  clients: [10, 50, 100, 250, 500],
  streak: [5, 10, 20, 40, 60],
} as const;

export type BadgeKey = keyof typeof BADGES;
export const BADGE_KEYS = Object.keys(BADGES) as BadgeKey[];
export type BadgeStats = Record<BadgeKey, number>;

/** -1 = not yet; 0–4 = bronze, silver, gold, platinum, diamond. */
export function badgeTier(key: BadgeKey, value: number) {
  const tiers = BADGES[key];
  let tier = -1;
  while (tier + 1 < tiers.length && value >= tiers[tier + 1]) tier++;
  return { tier, next: tier + 1 < tiers.length ? tiers[tier + 1] : null };
}

export const badgeCount = (stats: BadgeStats) => BADGE_KEYS.reduce((n, key) => n + badgeTier(key, stats[key]).tier + 1, 0);

// ---------------------------------------------------------------------------
// The business plan, worked backwards from the goal
// ---------------------------------------------------------------------------

export type RateSource = "own" | "agency" | "default";
export type PlanRates = {
  /** the whole commission of one deal (net of outside brokers, €) — the broker's share comes out of it */
  avgCommission: number;
  viewingsPerDeal: number;
  callsPerViewing: number;
  listingsPerDeal: number;
  /** from the first contact to the deal: a buyer finds a home, a well-priced home finds its buyer */
  monthsToClose: number;
  /** of every hundred clients, how many give up or go to another broker */
  clientLoss: number;
};

/**
 * To start with, from the owner's practice: 3% of a home for 150 000 €; about 50 calls for a viewing and at least
 * 10 viewings for a deal; three months to a deal, one client in ten lost. Half the deals are with the seller,
 * so 0.6 new listings a deal (one in ten of them lost too).
 */
export const DEFAULT_RATES: PlanRates = { avgCommission: 4500, viewingsPerDeal: 10, callsPerViewing: 50, listingsPerDeal: 0.6, monthsToClose: 3, clientLoss: 10 };

/** Sensible bounds, so thin data can't produce nonsense. */
export const RATE_LIMITS: Record<keyof PlanRates, [number, number]> = {
  avgCommission: [100, 100_000],
  viewingsPerDeal: [1, 50],
  callsPerViewing: [1, 150],
  listingsPerDeal: [0.2, 10],
  monthsToClose: [1, 12],
  clientLoss: [0, 60],
};

/** Fewer than this and the calls or the viewings just weren't written down in BRIXA. */
const LEAST_LOGGED: Partial<Record<keyof PlanRates, number>> = { viewingsPerDeal: 3, callsPerViewing: 10 };

/** A rate from what's written in BRIXA, or null when there's none or too little is written to believe it. */
export const loggedRate = (key: keyof PlanRates, value: number | null) =>
  value !== null && Number.isFinite(value) && value > 0 && value >= (LEAST_LOGGED[key] ?? 0) ? value : null;

export const clampRate = (key: keyof PlanRates, value: number) =>
  Math.min(RATE_LIMITS[key][1], Math.max(RATE_LIMITS[key][0], value));

/**
 * From the goal to what it takes, at a steady pace over twelve months. The goal is the broker's own
 * income; a deal brings them their share (%) of its commission. The pace doesn't depend on today's date:
 * a year's goal squeezed into the days left of December asked for 14 deals a month and 117 viewings a week.
 */
export function planNumbers(goal: number, rates: PlanRates, share: number, yearWorkDays: number) {
  const perDeal = (rates.avgCommission * Math.min(100, Math.max(1, share))) / 100;
  const deals = Math.ceil(goal / perDeal);
  // up to the next whole one (without the computer's 18.000000000000004)
  const up = (n: number) => Math.max(0, Math.ceil(n - 1e-9));
  const viewings = up(deals * rates.viewingsPerDeal);
  const calls = up(viewings * rates.callsPerViewing);
  const listings = up(deals * rates.listingsPerDeal);
  // clients in work at any time = deals a month × months to a deal, and more for those who drop out
  const kept = 1 - Math.min(90, Math.max(0, rates.clientLoss)) / 100;
  const newClients = deals / 12 / kept;
  const clients = up(newClients * rates.monthsToClose);
  const days = Math.max(1, yearWorkDays);
  const weeks = days / 5;
  // to the nearest whole one: 6.02 viewings a week are 6, not 7
  const pace = (n: number) => (n > 0 ? Math.max(1, Math.round(n)) : 0);
  return {
    /** what one deal brings the broker */
    perDeal,
    deals,
    viewings,
    calls,
    listings,
    /** buyers and sellers in work at any time */
    clients,
    perDay: { calls: pace(calls / days), viewings: viewings / days },
    perWeek: { viewings: pace(viewings / weeks), listings: pace(listings / weeks) },
    perMonth: { income: goal / 12, deals: deals / 12, listings: listings / 12, newClients },
  };
}

/** Fewer working days than this left (three months) and the year's goal can't be caught up any more. */
export const CATCH_UP_DAYS = 63;

/** Behind the goal with time left to catch up: the deals a month from now to the end of the year. Otherwise null. */
export function catchUpDeals(goal: number, earned: number, plan: { perDeal: number; perMonth: { deals: number } }, workDaysLeft: number) {
  if (workDaysLeft < CATCH_UP_DAYS || earned >= goal) return null;
  const perMonth = Math.ceil((goal - earned) / plan.perDeal) / (workDaysLeft / 21);
  return perMonth >= plan.perMonth.deals + 0.5 ? perMonth : null;
}

export type PlanNumbers = ReturnType<typeof planNumbers>;

/** Missions when there's nothing else to go by. */
export const DEFAULT_MISSIONS = { dailyCalls: 10, weeklyViewings: 3, weeklyListings: 1 };
