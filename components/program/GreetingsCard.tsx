import Link from "next/link";
import { Cake, PartyPopper } from "lucide-react";
import type { Greeting } from "@/lib/greetings-server";
import { fmt, type Dictionary } from "@/lib/i18n/dictionaries";
import { MessageSender } from "./MessageSender";

const SHOWN = 8;

/** Today's name days and birthdays among my clients and contacts, each with a greeting to send in one tap. */
export function GreetingsList({ greetings, t }: { greetings: Greeting[]; t: Dictionary }) {
  const more = greetings.length - SHOWN;
  return (
    <ul className="space-y-3">
      {greetings.slice(0, SHOWN).map((g) => (
        <li key={`${g.key}-${g.reason}`} className="rounded-xl bg-raised/50 p-3">
          <div className="flex items-center gap-2">
            {g.reason === "birthday" ? <Cake className="size-4 shrink-0 text-warning" /> : <PartyPopper className="size-4 shrink-0 text-brand-cyan" />}
            <Link href={g.href} className="min-w-0 flex-1 truncate text-sm font-semibold hover:text-accent-fg">
              {g.name}
            </Link>
            <span className="shrink-0 text-xs text-muted">
              {g.reason === "birthday" ? t.programs.birthday : g.feast ? fmt(t.programs.nameDay, { feast: g.feast }) : t.programs.nameDayLabel}
            </span>
          </div>
          <div className="mt-2">
            <MessageSender text={g.text} phone={g.phone} email={g.email} compact />
          </div>
        </li>
      ))}
      {/* on a big name day the whole phone book may celebrate */}
      {more > 0 && (
        <li>
          <Link href="/phonebook" className="text-sm font-semibold text-accent-fg hover:underline">
            {fmt(t.phonebook.moreCelebrate, { n: more })}
          </Link>
        </li>
      )}
    </ul>
  );
}
