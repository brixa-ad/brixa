import "server-only";
import { getCelebrations } from "./celebrations-server";
import { fmt, type Dictionary } from "./i18n/dictionaries";
import { nameDayOn } from "./namedays";
import { firstName } from "./programs";
import type { SessionContext } from "./session";
import { createClient } from "./supabase/server";

export type Greeting = {
  /** the client, or the contact / colleague of the phone book */
  key: string;
  href: string;
  name: string;
  phone: string | null;
  email: string | null;
  reason: "nameday" | "birthday";
  feast: string | null;
  text: string;
};

const isLeap = (year: number) => new Date(Date.UTC(year, 1, 29)).getUTCMonth() === 1;

/** My clients (and the phone book's people) with a name day today, each with a ready greeting. */
export async function getGreetings(session: SessionContext, today: string, t: Dictionary): Promise<Greeting[]> {
  const supabase = await createClient();
  const others = getCelebrations(session, today, 1);
  const { data, error } = await supabase
    .from("clients")
    .select("id, full_name, phone, email, birth_day, birth_month")
    .eq("organization_id", session.organizationId)
    .eq("responsible_broker_id", session.userId)
    .limit(5000);
  if (error) {
    console.error("Loading the greetings failed:", error.message);
    return [];
  }

  const [year, month, day] = today.split("-").map(Number);
  const broker = session.fullName || session.email;
  const out: Greeting[] = [];
  for (const c of data ?? []) {
    const first = firstName(c.full_name);
    const vars = { name: first, broker };
    // birthdays come as tasks every morning (with their greeting); a name day on the birthday isn't repeated
    const birthday =
      c.birth_month === month && (c.birth_day === day || (c.birth_day === 29 && month === 2 && day === 28 && !isLeap(year)));
    if (birthday) continue;
    const feast = nameDayOn(first, today);
    if (feast) {
      out.push({ key: c.id, href: `/clients/${c.id}`, name: c.full_name, phone: c.phone, email: c.email, reason: "nameday", feast, text: fmt(t.programs.nameDayText, vars) });
    }
  }
  out.sort((a, b) => a.name.localeCompare(b.name, "bg"));
  // after the clients: the contacts and the colleagues (their birthdays, too, come as tasks)
  const people = (await others).filter((p) => p.source !== "client");
  const born = new Set(people.filter((p) => p.reason === "birthday").map((p) => p.id));
  for (const p of people) {
    if (p.reason !== "nameday" || born.has(p.id)) continue;
    const first = firstName(p.full_name);
    out.push({
      key: p.id,
      href: p.source === "partner" ? `/partners/${p.id}` : `/phonebook?q=${encodeURIComponent(p.full_name)}`,
      name: p.full_name,
      phone: p.chat_phone ?? p.phone,
      email: p.email,
      reason: "nameday",
      feast: nameDayOn(first, today),
      text: fmt(t.programs.nameDayText, { name: first, broker }),
    });
  }
  return out;
}
