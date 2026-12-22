import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { EntranceSign, Flyer, NeighborsInvite } from "@/components/open-house/Sheets";
import { SocialCard } from "@/components/open-house/SocialCard";
import { PrintButton } from "@/components/PublicPageTools";
import { getI18n } from "@/lib/i18n/server";
import { loadMaterials, MATERIALS } from "@/lib/open-house-materials";
import { getSession } from "@/lib/session";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.openHouses.flyer };
}

// the sheet alone on its A4 page, edge to edge, without the app around it
const PRINT = `@page { size: A4; margin: 0 }
@media print {
  html, body { height: 297mm; overflow: hidden; }
  body * { visibility: hidden; }
  .oh-sheet, .oh-sheet * { visibility: visible; }
  .oh-sheet { position: absolute; left: 0; top: 0; width: 210mm; }
}`;

const SHEETS = { entrance: EntranceSign, flyer: Flyer, neighbors: NeighborsInvite };

/** The open house's marketing materials, made from the listing: a sign for the entrance, the flyer, the neighbours' invitation, the social picture. */
export default async function MaterialsPage({ params, searchParams }: PageProps<"/open-houses/[id]/flyer">) {
  const [{ id }, query] = await Promise.all([params, searchParams]);
  const [session, m, { t }] = await Promise.all([getSession(), loadMaterials(id), getI18n()]);
  if (!session || !m) notFound();
  const kind = MATERIALS.find((k) => k === query.m) ?? "flyer";
  const o = t.openHouses;
  const Sheet = kind === "social" ? null : SHEETS[kind];

  return (
    <div className="stats-page">
      <div className="mb-4 flex items-center justify-between gap-3 print:hidden">
        <Link href={`/open-houses/${id}`} className="inline-flex items-center gap-1.5 text-sm font-medium text-muted hover:text-fg">
          <ArrowLeft className="size-4" />
          {o.title}
        </Link>
        {Sheet && <PrintButton label={o.print} />}
      </div>

      <nav className="mb-3 flex gap-1 overflow-x-auto rounded-xl border border-line bg-surface p-1 print:hidden" aria-label={o.flyer}>
        {MATERIALS.map((k) => (
          <Link
            key={k}
            href={`/open-houses/${id}/flyer?m=${k}`}
            replace
            scroll={false}
            aria-current={k === kind ? "page" : undefined}
            className={`flex-1 whitespace-nowrap rounded-lg px-3 py-2 text-center text-sm font-medium transition ${k === kind ? "bg-accent text-on-accent" : "text-muted hover:text-fg"}`}
          >
            {o.matTabs[k]}
          </Link>
        ))}
      </nav>
      <p className="mb-4 text-sm text-muted print:hidden">{o.matHints[kind]}</p>

      {Sheet ? (
        <>
          <style>{PRINT}</style>
          <Sheet m={m} t={t} />
        </>
      ) : (
        <SocialCard m={m} fileName={`open-house-${id.slice(0, 8)}`} />
      )}
    </div>
  );
}
