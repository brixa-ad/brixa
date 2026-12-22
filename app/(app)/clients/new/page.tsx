import type { Metadata } from "next";
import { ClientForm } from "@/components/client/ClientForm";
import { PageHeader } from "@/components/PageHeader";
import { emptyFinancing, emptyOffer, emptySearch } from "@/lib/client-validation";
import { getClientFormLookups } from "@/lib/clients";
import { getI18n } from "@/lib/i18n/server";
import { getSession } from "@/lib/session";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.clients.newClient };
}

export default async function NewClientPage({ searchParams }: PageProps<"/clients/new">) {
  const free = (await searchParams).free === "1";
  const session = (await getSession())!;
  const [{ t }, lookups] = await Promise.all([getI18n(), getClientFormLookups()]);

  return (
    <>
      <PageHeader
        backHref="/clients"
        backLabel={t.clients.title}
        title={t.clients.newClient}
        subtitle={t.clients.newSubtitle}
      />
      <ClientForm
        mode="create"
        lookups={lookups}
        canAssignBroker={session.isManager}
        initial={{
          fullName: "",
          phone: "",
          email: "",
          types: ["buyer"],
          clientClass: "C",
          source: null,
          referrer: "",
          birthDay: null,
          birthMonth: null,
          since: "",
          egn: "",
          idCard: "",
          stage: "new_contact",
          sellerStage: "new_contact",
          notes: "",
          // "Нов свободен контакт" opens this with ?free=1 (managers)
          brokerId: session.isManager && free ? "free" : session.userId,
          search: emptySearch(),
          offer: emptyOffer(),
          financing: emptyFinancing(),
          timeline: null,
          decider: null,
          motive: "",
        }}
      />
    </>
  );
}
