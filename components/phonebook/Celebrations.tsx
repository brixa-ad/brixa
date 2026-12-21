import Link from "next/link";
import { Cake, ChevronDown, PartyPopper } from "lucide-react";
import { MessageSender } from "@/components/program/MessageSender";
import { addDays } from "@/lib/dates";
import { fmt, type Dictionary } from "@/lib/i18n/dictionaries";
import { nameDayOn } from "@/lib/namedays";
import type { Celebration } from "@/lib/phonebook";
import { firstName } from "@/lib/programs";

/** Who has a birthday or a name day today and in the next days: today's with a greeting to send in one tap. */
export function Celebrations({ people, today, broker, lang, t }: { people: Celebration[]; today: string; broker: string; lang: string; t: Dictionary }) {
  if (people.length === 0) return null;
  const T = t.phonebook;
  const now = people.filter((p) => p.day === today);
  const later = people.filter((p) => p.day !== today);
  const dayName = (day: string) =>
    day === addDays(today, 1)
      ? T.tomorrow
      : new Intl.DateTimeFormat(lang === "en" ? "en-GB" : "bg-BG", { weekday: "short", day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(`${day}T00:00:00Z`));
  const href = (p: Celebration) => (p.source === "client" ? `/clients/${p.id}` : p.source === "partner" ? `/partners/${p.id}` : `/phonebook?q=${encodeURIComponent(p.full_name)}`);
  const line = (p: Celebration, when: string | null) => (
    <div className="flex items-center gap-2">
      {p.reason === "birthday" ? <Cake className="size-4 shrink-0 text-warning" /> : <PartyPopper className="size-4 shrink-0 text-brand-cyan" />}
      <Link href={href(p)} className="min-w-0 flex-1 truncate text-sm font-semibold hover:text-accent-fg">
        {p.full_name}
      </Link>
      <span className="shrink-0 text-right text-xs text-muted">
        {p.reason === "birthday"
          ? p.age && p.age > 0
            ? fmt(T.turns, { n: p.age })
            : t.programs.birthday
          : nameDayOn(firstName(p.full_name), p.day) ?? t.programs.nameDayLabel}
        {when && <span className="block font-medium text-fg-2">{when}</span>}
      </span>
    </div>
  );

  return (
    <details className="group mt-4 rounded-2xl border border-line bg-surface shadow-xs" open={now.length > 0 && now.length <= 3}>
      <summary className="flex cursor-pointer list-none items-center gap-2 px-4 py-3 text-sm font-semibold sm:px-5 [&::-webkit-details-marker]:hidden">
        <PartyPopper className="size-4 text-brand-cyan" />
        <span className="min-w-0 flex-1">
          {T.celebrate}{" "}
          <span className="font-normal text-muted">
            {[now.length > 0 ? fmt(T.celebrateToday, { n: now.length }) : null, later.length > 0 ? fmt(T.celebrateSoon, { n: later.length }) : null].filter(Boolean).join(" · ")}
          </span>
        </span>
        <ChevronDown className="size-4 text-muted transition group-open:rotate-180" />
      </summary>
      <ul className="space-y-3 border-t border-line-soft px-4 py-3 sm:px-5">
        {now.map((p) => (
          <li key={`${p.id}-${p.reason}`} className="rounded-xl bg-raised/50 p-3">
            {line(p, null)}
            <div className="mt-2">
              <MessageSender
                text={fmt(p.reason === "birthday" ? t.programs.birthdayText : t.programs.nameDayText, { name: firstName(p.full_name), broker })}
                phone={p.chat_phone ?? p.phone}
                email={p.email}
                compact
              />
            </div>
          </li>
        ))}
        {later.map((p) => (
          <li key={`${p.id}-${p.reason}-${p.day}`}>{line(p, dayName(p.day))}</li>
        ))}
      </ul>
    </details>
  );
}
