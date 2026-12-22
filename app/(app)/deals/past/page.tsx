import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/PageHeader";
import { PastDealForm } from "@/components/deal/PastDealForm";
import { getAgency } from "@/lib/agency";
import { sofiaToday } from "@/lib/dates";
import { getI18n } from "@/lib/i18n/server";
import type { PastDid } from "@/lib/options";
import { getSession } from "@/lib/session";
import { createClient } from "@/lib/supabase/server";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.deals.pastDeal };
}

export default async function PastDealPage({ searchParams }: PageProps<"/deals/past">) {
  const params = await searchParams;
  const clientId = typeof params.client === "string" ? params.client : "";
  const session = (await getSession())!;
  const supabase = await createClient();
  const [{ t }, { data: client }, agency] = await Promise.all([
    getI18n(),
    clientId
      ? supabase.from("clients").select("id, full_name, types").eq("id", clientId).not("responsible_broker_id", "is", null).maybeSingle()
      : Promise.resolve({ data: null }),
    getAgency(session.organizationId),
  ]);
  if (!client) notFound();
  const types: string[] = client.types ?? [];
  // what the client most likely did, from what they are
  const did: PastDid = types.includes("buyer") || types.includes("investor")
    ? "bought"
    : types.includes("seller") ? "sold" : types.includes("tenant") ? "rented" : types.includes("landlord") ? "let" : "bought";

  return (
    <>
      <PageHeader backHref={`/clients/${client.id}`} backLabel={client.full_name} title={`${t.deals.pastDeal} · ${client.full_name}`} />
      <PastDealForm clientId={client.id} did={did} currency={agency?.defaultCurrency ?? "EUR"} today={sofiaToday()} />
    </>
  );
}
