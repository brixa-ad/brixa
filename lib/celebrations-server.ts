import "server-only";
import { addDays } from "./dates";
import { nameDayNames } from "./namedays";
import type { Celebration } from "./phonebook";
import type { SessionContext } from "./session";
import { createClient } from "./supabase/server";

/** Who of the phone book (contacts, clients, colleagues) has a birthday or a name day from `from` on, `days` days. */
export async function getCelebrations(session: SessionContext, from: string, days: number): Promise<Celebration[]> {
  const supabase = await createClient();
  const asked = Array.from({ length: days }, (_, i) => addDays(from, i)).map((day) => ({ day, names: nameDayNames(day) }));
  const { data, error } = await supabase.rpc("celebrations", { target_org: session.organizationId, days: asked });
  if (error) {
    console.error("Loading the celebrations failed:", error.message);
    return [];
  }
  return (data as Celebration[] | null) ?? [];
}
