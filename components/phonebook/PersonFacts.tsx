"use client";

import { Briefcase, Cake, Handshake, Heart, House, MapPin, PartyPopper, Phone } from "lucide-react";
import { useI18n } from "@/components/I18nProvider";
import { fmt } from "@/lib/i18n/dictionaries";
import { nameDayIn } from "@/lib/namedays";
import type { Person } from "@/lib/phonebook";
import { telHref } from "@/lib/phone";
import { firstName } from "@/lib/programs";

/** What's known about a contact, a line each (nothing for what isn't). */
export function PersonFacts({ person }: { person: Person }) {
  const { t, lang } = useI18n();
  const T = t.phonebook;
  const date = (day: number, month: number, year?: number | null) =>
    new Intl.DateTimeFormat(lang === "en" ? "en-GB" : "bg-BG", { day: "numeric", month: "long", ...(year ? { year: "numeric" } : {}), timeZone: "UTC" }).format(
      new Date(Date.UTC(year ?? 2000, month - 1, day))
    );
  const known = nameDayIn(firstName(person.full_name), new Date().getFullYear());
  const nameDay = person.name_day && person.name_month ? date(person.name_day, person.name_month) : known ? `${date(Number(known.day.slice(8)), Number(known.day.slice(5, 7)))} · ${known.feast}` : null;

  const facts: { icon: typeof Cake; label: string; value: React.ReactNode }[] = [];
  const add = (icon: typeof Cake, label: string, value: React.ReactNode) => value && facts.push({ icon, label, value });
  add(Phone, T.phone2, person.phone2 && (
    <a href={telHref(person.phone2)} className="text-accent-fg hover:underline">
      {person.phone2}
    </a>
  ));
  add(Cake, t.programs.birthdayLabel, person.birth_day && person.birth_month && date(person.birth_day, person.birth_month, person.birth_year));
  add(PartyPopper, t.programs.nameDayLabel, nameDay);
  add(Briefcase, T.work, [person.job, person.company].filter(Boolean).join(", "));
  add(Briefcase, T.eik, person.eik);
  add(Briefcase, T.repName, [person.rep_name, person.rep_phone].filter(Boolean).join(", "));
  add(MapPin, T.address, person.address && (
    <a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(person.address)}`} target="_blank" rel="noopener noreferrer" className="text-accent-fg hover:underline">
      {person.address}
    </a>
  ));
  add(House, T.family, person.family);
  add(Heart, T.interests, person.interests);
  add(Handshake, T.met, person.met);
  if (facts.length === 0) return <p className="text-sm text-muted">{fmt(T.nothingKnown, { name: firstName(person.full_name) })}</p>;

  return (
    <dl className="space-y-2.5 text-sm">
      {facts.map(({ icon: Icon, label, value }) => (
        <div key={label} className="flex gap-3">
          <Icon className="mt-0.5 size-4 shrink-0 text-accent-fg" />
          <div className="min-w-0">
            <dt className="text-xs text-muted">{label}</dt>
            <dd className="break-words font-medium">{value}</dd>
          </div>
        </div>
      ))}
    </dl>
  );
}
