"use server";

import { revalidatePath } from "next/cache";
import { normalizePhone } from "@/lib/phone";
import { CONTACT_CATEGORIES, CONTACT_CLIENT_TYPES, type ContactCategory, type ContactClientType, type ContactInput } from "@/lib/phonebook";
import { getSession } from "@/lib/session";
import { createClient } from "@/lib/supabase/server";

export type ContactSaved =
  | { ok: true; id: string }
  | { ok: false; error: "name" | "phone" | "duplicate" | "generic" }
  /** already a client or a colleague: where they are */
  | { ok: false; error: "client" | "partner"; href: string };

const clean = (value: string, max: number) => value.trim().slice(0, max) || null;

/** Add somebody to the phone book, or change them. */
export async function saveContact(id: string | null, input: ContactInput): Promise<ContactSaved> {
  const session = await getSession();
  if (!session) return { ok: false, error: "generic" };
  const name = input.full_name.trim();
  if (name.length < 2 || name.length > 120) return { ok: false, error: "name" };
  const phone = normalizePhone(input.phone);
  if (!phone && !input.email.trim()) return { ok: false, error: "phone" };
  if (input.category && !CONTACT_CATEGORIES.includes(input.category)) return { ok: false, error: "generic" };
  const supabase = await createClient();

  if (!id && phone) {
    const [{ data: client }, { data: partner }] = await Promise.all([
      supabase.from("clients").select("id").eq("organization_id", session.organizationId).eq("phone_normalized", phone).maybeSingle(),
      supabase.from("partners").select("id").eq("organization_id", session.organizationId).eq("phone_normalized", phone).maybeSingle(),
    ]);
    if (client) return { ok: false, error: "client", href: `/clients/${client.id}` };
    if (partner) return { ok: false, error: "partner", href: `/partners/${partner.id}` };
  }

  const row = {
    full_name: name,
    phone: clean(input.phone, 40),
    email: clean(input.email, 200),
    category: input.category,
    notes: clean(input.notes, 2000),
  };
  const { data, error } = id
    ? await supabase.from("phonebook").update(row).eq("id", id).select("id").single()
    : await supabase
        .from("phonebook")
        .insert({ ...row, organization_id: session.organizationId, created_by: session.userId })
        .select("id")
        .single();
  if (error || !data) {
    if (error?.code === "23505") return { ok: false, error: "duplicate" };
    console.error("Saving a contact failed:", error?.message ?? "no row");
    return { ok: false, error: "generic" };
  }
  revalidatePath("/phonebook");
  return { ok: true, id: data.id };
}

/** What kind of person it is (null: none). */
export async function setContactCategory(id: string, category: ContactCategory | null): Promise<{ ok: boolean }> {
  if (category && !CONTACT_CATEGORIES.includes(category)) return { ok: false };
  const supabase = await createClient();
  const { data, error } = await supabase.from("phonebook").update({ category }).eq("id", id).select("id");
  // no revalidatePath: the person may leave the open list, and their window with it (it refreshes the list on closing)
  return { ok: !error && Boolean(data?.length) };
}

export async function deleteContact(id: string): Promise<{ ok: boolean }> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("phonebook").delete().eq("id", id).select("id");
  if (error || !data?.length) return { ok: false };
  revalidatePath("/phonebook");
  return { ok: true };
}

/** The contact becomes a client: a buyer, a seller… */
export async function makeClient(id: string, type: ContactClientType): Promise<{ ok: true; clientId: string } | { ok: false }> {
  if (!CONTACT_CLIENT_TYPES.includes(type)) return { ok: false };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("contact_to_client", { contact: id, client_type: type });
  if (error || !data) {
    console.error("Making a contact a client failed:", error?.message ?? "no id");
    return { ok: false };
  }
  // the list is refreshed when the window closes (see above)
  return { ok: true, clientId: data as string };
}
