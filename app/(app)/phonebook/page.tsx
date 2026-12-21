import type { Metadata } from "next";
import Link from "next/link";
import { BookUser, FileUp } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { PartnerSearch } from "@/components/partners/PartnerSearch";
import { Celebrations } from "@/components/phonebook/Celebrations";
import { NewContact } from "@/components/phonebook/NewContact";
import { PersonRow } from "@/components/phonebook/PersonRow";
import { buttonClass } from "@/components/ui/form";
import { getCelebrations } from "@/lib/celebrations-server";
import { signContactPhotos } from "@/lib/contact-photos-server";
import { sofiaToday } from "@/lib/dates";
import { fmt } from "@/lib/i18n/dictionaries";
import { getI18n } from "@/lib/i18n/server";
import { CONTACT_CATEGORIES, DIRECTORY_KINDS, type Directory, type DirectoryKind } from "@/lib/phonebook";
import { getSession } from "@/lib/session";
import { createClient } from "@/lib/supabase/server";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.phonebook.title };
}

const PAGE = 100;
const MAX = 3000;

/** The phone book: everybody to call — the contacts (not clients), the clients and the colleagues, by name. */
export default async function PhonebookPage({ searchParams }: PageProps<"/phonebook">) {
  const params = await searchParams;
  const q = typeof params.q === "string" ? params.q.trim().slice(0, 100) : "";
  const kind: DirectoryKind = DIRECTORY_KINDS.find((k) => k === params.kind) ?? "all";
  const asked = Number(params.n);
  const size = Number.isInteger(asked) && asked > PAGE ? Math.min(asked, MAX) : PAGE;
  const session = (await getSession())!;
  const supabase = await createClient();
  const today = sofiaToday();
  const [{ t, lang }, celebrations, { data, error }] = await Promise.all([
    getI18n(),
    // while looking somebody up, only the list
    q || kind !== "all" ? [] : getCelebrations(session, today, 8),
    supabase.rpc("phone_directory", { target_org: session.organizationId, search: q || null, kind, page_size: size }),
  ]);
  if (error) console.error("Loading the phone book failed:", error.message);
  const T = t.phonebook;
  const { total, counts, rows } = (data as Directory | null) ?? { total: 0, counts: {}, rows: [] };
  const photos = await signContactPhotos(supabase, rows.map((person) => person.photo_path));
  const everybody = Object.values(counts).reduce((sum, n) => sum + n, 0);

  const href = (next: { kind?: DirectoryKind; n?: number }) => {
    const query = new URLSearchParams();
    if (q) query.set("q", q);
    const k = next.kind ?? kind;
    if (k !== "all") query.set("kind", k);
    if (next.n) query.set("n", String(next.n));
    const text = query.toString();
    return text ? `/phonebook?${text}` : "/phonebook";
  };
  // the kinds nobody is of stay out of the way (but the open one)
  const filters: { key: DirectoryKind; label: string; count: number }[] = [
    { key: "all" as const, label: T.filters.all, count: everybody },
    { key: "none" as const, label: T.filters.none, count: counts.none ?? 0 },
    { key: "clients" as const, label: T.filters.clients, count: counts.clients ?? 0 },
    { key: "partners" as const, label: T.filters.partners, count: counts.partners ?? 0 },
    ...CONTACT_CATEGORIES.map((c) => ({ key: c, label: T.categories[c], count: counts[c] ?? 0 })),
  ].filter((f) => f.key === "all" || f.key === kind || f.count > 0);

  return (
    <>
      <PageHeader
        title={T.title}
        subtitle={T.subtitle}
        actions={
          <>
            <Link href="/import?what=contacts" className={buttonClass.secondary}>
              <FileUp className="size-4" />
              {T.import}
            </Link>
            <NewContact />
          </>
        }
      />
      <PartnerSearch placeholder={T.search} />
      <Celebrations people={celebrations} today={today} broker={session.fullName || session.email} lang={lang} t={t} />
      {filters.length > 1 && (
        <nav className="mt-4 flex gap-1.5 overflow-x-auto pb-0.5" aria-label={T.title}>
          {filters.map((f) => (
            <Link
              key={f.key}
              href={href({ kind: f.key })}
              aria-current={f.key === kind ? "page" : undefined}
              className={`whitespace-nowrap rounded-full border px-3.5 py-1.5 text-sm font-medium transition ${
                f.key === kind ? "border-accent bg-accent-soft text-accent-fg" : "border-line text-muted hover:border-line-strong hover:text-fg"
              }`}
            >
              {f.label} <span className="tabular-nums opacity-70">{f.count}</span>
            </Link>
          ))}
        </nav>
      )}

      {rows.length === 0 ? (
        <div className="mt-6 rounded-2xl border border-dashed border-line-strong bg-surface px-6 py-14 text-center">
          <BookUser className="mx-auto size-10 text-faint" />
          {error ? (
            <p className="mt-3 text-sm text-danger">{t.errors.generic}</p>
          ) : q || kind !== "all" ? (
            <>
              <p className="mt-3 text-sm text-muted">{q ? fmt(T.noResults, { q }) : T.noneOfKind}</p>
              {q && (
                <div className="mt-4">
                  <NewContact key={q} search={q} />
                </div>
              )}
            </>
          ) : (
            <>
              <p className="mt-3 font-semibold">{T.emptyTitle}</p>
              <p className="mx-auto mt-1 max-w-md text-sm text-muted">{T.emptyHint}</p>
            </>
          )}
        </div>
      ) : (
        <>
          <ul className="mt-4 divide-y divide-line-soft overflow-hidden rounded-2xl border border-line bg-surface shadow-xs">
            {rows.map((person) => (
              <PersonRow key={`${person.source}-${person.id}`} person={{ ...person, photo_url: person.photo_path ? photos.get(person.photo_path) : null }} />
            ))}
          </ul>
          {total > rows.length && (
            <div className="mt-4 text-center">
              <p className="text-xs text-muted">{fmt(T.shown, { n: rows.length, total })}</p>
              {size < MAX && (
                <Link href={href({ n: Math.min(size + 300, MAX) })} scroll={false} className={`${buttonClass.secondary} mt-2`}>
                  {T.more}
                </Link>
              )}
            </div>
          )}
        </>
      )}
    </>
  );
}
