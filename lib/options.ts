// Fixed option lists. Codes are stored in the database; labels live in the dictionaries.

export const OPERATION_TYPES = ["sale", "rent", "buy", "wanted"] as const;
export const STATUSES = ["active", "reserved", "sold", "rented", "withdrawn", "sold_elsewhere"] as const;
export const CURRENCIES = ["EUR", "BGN", "USD"] as const;

export const CONDITIONS = [
  "under_construction",
  "act14",
  "act15",
  "act16",
  "new",
  "renovated",
  "good",
  "needs_renovation",
] as const;

export const CONSTRUCTION_TYPES = [
  "brick",
  "panel",
  "epk",
  "pk",
  "monolithic",
  "beam",
  "wood",
  "prefab",
] as const;

export const EXPOSURES = [
  "south",
  "north",
  "east",
  "west",
  "south_east",
  "south_west",
  "north_east",
  "north_west",
  "east_west",
  "south_north",
  "multiple",
] as const;

export const FURNISHINGS = ["unfurnished", "partly", "furnished", "luxury"] as const;

export const HEATINGS = [
  "central",
  "gas",
  "electric",
  "air_conditioning",
  "heat_pump",
  "solid_fuel",
  "none",
] as const;

export type OperationType = (typeof OPERATION_TYPES)[number];
export type Status = (typeof STATUSES)[number];
export type Currency = (typeof CURRENCIES)[number];
export type Condition = (typeof CONDITIONS)[number];
export type ConstructionType = (typeof CONSTRUCTION_TYPES)[number];
export type Exposure = (typeof EXPOSURES)[number];
/** Directions a property can face — several can be picked. */
export const EXPOSURE_DIRECTIONS = ["south", "north", "east", "west", "south_east", "south_west", "north_east", "north_west"] as const;
export type ExposureDirection = (typeof EXPOSURE_DIRECTIONS)[number];
export type Furnishing = (typeof FURNISHINGS)[number];
export type Heating = (typeof HEATINGS)[number];

export function isOneOf<T extends string>(list: readonly T[], value: unknown): value is T {
  return typeof value === "string" && (list as readonly string[]).includes(value);
}

// ---- Clients ----
export const CLIENT_TYPES = ["buyer", "seller", "tenant", "landlord", "investor"] as const;
export const CLIENT_CLASSES = ["A", "B", "C"] as const;
/** What the client did in a past deal (one with no listing in BRIXA). */
export const PAST_DID = ["bought", "sold", "rented", "let"] as const;
/** who made a past deal: the broker, another agency, or the client alone (then it isn't the broker's deal) */
export const PAST_BY = ["us", "agency", "self"] as const;
export type PastBy = (typeof PAST_BY)[number];
export type PastDid = (typeof PAST_DID)[number];
export const CLIENT_SOURCES = [
  "personal",
  "referral",
  "cold",
  "agency",
  "email",
  "google",
  "facebook",
  "instagram",
  "tiktok",
  "realistimo",
  "billboard",
  "flyers",
  "banner",
  "open_house",
  "website",
  "form",
] as const;
/** The register of closed deals. */
export const CLOSED_SIDES = ["sale", "purchase"] as const;
export const CLOSED_CONDITIONS = [
  "needs_renovation",
  "good",
  "renovated",
  "furnished",
  "unfurnished",
  "bds",
  "under_construction",
  "act14",
  "act15",
  "act16",
  "new",
] as const;
export type ClosedSide = (typeof CLOSED_SIDES)[number];
export type ClosedCondition = (typeof CLOSED_CONDITIONS)[number];
export const ACTIVITY_OUTCOMES = ["positive", "neutral", "negative"] as const;
export type ActivityOutcome = (typeof ACTIVITY_OUTCOMES)[number];
export const CLIENT_STAGES = [
  "new_contact",
  "called",
  "presentation",
  "viewing",
  "negotiation",
  "deposit",
  "deal",
  "lost",
  "correspondence",
] as const;
/** A seller's or landlord's road, in order; "lost" is apart. */
export const SELLER_STAGES = [
  "new_contact",
  "called",
  "meeting",
  "valuation",
  "signed",
  "exclusive",
  "listed",
  "viewings",
  "offer",
  "deposit",
  "preliminary",
  "deal",
  "lost",
] as const;

export type ClientType = (typeof CLIENT_TYPES)[number];
export type ClientClass = (typeof CLIENT_CLASSES)[number];
export type ClientSource = (typeof CLIENT_SOURCES)[number];
export type ClientStage = (typeof CLIENT_STAGES)[number];
export type SellerStage = (typeof SELLER_STAGES)[number];

/** Client types that look for a property (and so get a search + matches). */
export const SEEKING_TYPES: readonly ClientType[] = ["buyer", "tenant", "investor"];
/** Clients who have something to sell or let. */
export const OFFERING_TYPES: readonly ClientType[] = ["seller", "landlord"];
/** Client types that can own a listed property. */
export const OWNER_TYPES: readonly ClientType[] = ["seller", "landlord"];

// ---- Tasks & activity log ----
export const TASK_TYPES = ["call", "email", "message", "meeting", "viewing", "other"] as const;
export const ACTIVITY_TYPES = ["call", "email", "message", "meeting", "viewing", "note", "task"] as const;

export type TaskType = (typeof TASK_TYPES)[number];
export type ActivityType = (typeof ACTIVITY_TYPES)[number];

// ---- Deals ----
export const DEAL_KINDS = ["sale", "rent"] as const;
export const DEAL_STAGES = ["viewing", "offer", "deposit", "preliminary", "notary"] as const;
export const DEAL_STATUSES = ["open", "won", "lost"] as const;

export type DealKind = (typeof DEAL_KINDS)[number];
export type DealStage = (typeof DEAL_STAGES)[number];
export type DealStatus = (typeof DEAL_STATUSES)[number];

/** A lease has no preliminary contract. */
export function dealStages(kind: DealKind): readonly DealStage[] {
  return kind === "rent" ? DEAL_STAGES.filter((stage) => stage !== "preliminary") : DEAL_STAGES;
}
