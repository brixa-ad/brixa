import type { SocialDraft } from "./reach";
import type { Socials } from "./socials";

/** The kinds of people in the phone book (a client or a colleague isn't one of them). */
export const CONTACT_CATEGORIES = ["owner", "builder", "craftsman", "lawyer", "bank", "service", "friend", "other"] as const;
export type ContactCategory = (typeof CONTACT_CATEGORIES)[number];

/** The phone book's filters: everybody, those with no kind yet, the clients, the colleagues, or one kind. */
export const DIRECTORY_KINDS = ["all", "none", "clients", "partners", ...CONTACT_CATEGORIES] as const;
export type DirectoryKind = (typeof DIRECTORY_KINDS)[number];

export const CONTACT_CLIENT_TYPES = ["buyer", "seller", "tenant", "landlord", "investor"] as const;
export type ContactClientType = (typeof CONTACT_CLIENT_TYPES)[number];

/** What's written about a contact in words, and how long it may be. */
export const CONTACT_TEXTS = { company: 120, job: 120, address: 200, family: 500, interests: 500, met: 300, eik: 13, rep_name: 120, rep_egn: 10, rep_phone: 40 } as const;
/** a company's fields: shown when the contact is a company */
export const COMPANY_TEXTS = ["eik", "rep_name", "rep_egn", "rep_phone"] as const;
export type ContactText = keyof typeof CONTACT_TEXTS;

type Dates = {
  birth_day: number | null;
  birth_month: number | null;
  birth_year: number | null;
  /** only when it isn't the one the first name says */
  name_day: number | null;
  name_month: number | null;
};

/** Somebody to call, as the database's phone_directory gives them. */
export type Person = {
  source: "contact" | "client" | "partner";
  id: string;
  full_name: string;
  phone: string | null;
  phone2?: string | null;
  /** the number with Viber and WhatsApp, when it isn't the first */
  chat_phone?: string | null;
  email: string | null;
  socials?: Socials | null;
  category?: ContactCategory | null;
  notes?: string | null;
  types?: ContactClientType[] | null;
  client_class?: "A" | "B" | "C" | null;
  /** the photo's file, and a temporary link to it (the page adds it) */
  photo_path?: string | null;
  photo_url?: string | null;
} & Partial<Dates> &
  Partial<Record<ContactText, string | null>>;

export type Directory = { total: number; counts: Partial<Record<Exclude<DirectoryKind, "all">, number>>; rows: Person[] };

export type ContactInput = {
  full_name: string;
  phone: string;
  phone2: string;
  chat_phone: string;
  email: string;
  category: ContactCategory | null;
  socials: SocialDraft;
  notes: string;
} & Dates &
  Record<ContactText, string>;

/** Somebody with a birthday or a name day in the days asked about. */
export type Celebration = {
  day: string;
  reason: "birthday" | "nameday";
  age: number | null;
  source: Person["source"];
  id: string;
  full_name: string;
  phone: string | null;
  chat_phone: string | null;
  email: string | null;
  socials: Socials | null;
};

/** A day of a month that exists (29 February, too). */
export const isMonthDay = (day: number, month: number) =>
  Number.isInteger(day) && Number.isInteger(month) && month >= 1 && month <= 12 && day >= 1 && day <= new Date(Date.UTC(2000, month, 0)).getUTCDate();
