/** The kinds of people in the phone book (a client or a colleague isn't one of them). */
export const CONTACT_CATEGORIES = ["owner", "builder", "craftsman", "lawyer", "bank", "service", "friend", "other"] as const;
export type ContactCategory = (typeof CONTACT_CATEGORIES)[number];

/** The phone book's filters: everybody, those with no kind yet, the clients, the colleagues, or one kind. */
export const DIRECTORY_KINDS = ["all", "none", "clients", "partners", ...CONTACT_CATEGORIES] as const;
export type DirectoryKind = (typeof DIRECTORY_KINDS)[number];

export const CONTACT_CLIENT_TYPES = ["buyer", "seller", "tenant", "landlord", "investor"] as const;
export type ContactClientType = (typeof CONTACT_CLIENT_TYPES)[number];

/** Somebody to call, as the database's phone_directory gives them. */
export type Person = {
  source: "contact" | "client" | "partner";
  id: string;
  full_name: string;
  phone: string | null;
  email: string | null;
  category: ContactCategory | null;
  company: string | null;
  notes: string | null;
  types: ContactClientType[] | null;
  client_class: "A" | "B" | "C" | null;
};

export type Directory = { total: number; counts: Partial<Record<Exclude<DirectoryKind, "all">, number>>; rows: Person[] };

export type ContactInput = { full_name: string; phone: string; email: string; category: ContactCategory | null; notes: string };
