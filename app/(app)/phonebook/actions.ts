"use server";

import { revalidatePath } from "next/cache";
import type { PhotoChange } from "@/lib/contact-photo";
import { dropContactPhoto, storeContactPhoto } from "@/lib/contact-photos-server";
import { normalizePhone } from "@/lib/phone";
import {
  CONTACT_CATEGORIES,
  CONTACT_CLIENT_TYPES,
  CONTACT_TEXTS,
  isMonthDay,
  type ContactCategory,
  type ContactClientType,
  type ContactInput,
  type ContactText,
} from "@/lib/phonebook";
import { hasSocials, socialsFrom, type PersonSocial, type SocialDraft } from "@/lib/reach";
import { getSession } from "@/lib/session";
import type { Socials } from "@/lib/socials";
import { createClient } from "@/lib/supabase/server";
import { parseEgn } from "@/lib/egn";
import { isValidEmail } from "@/lib/validation";

export type ContactSaved =
  | { ok: true; id: string }
  | { ok: false; error: "name" | "phone" | "email" | "birthday" | "nameday" | "eik" | "egn" | "duplicate" | "photo" | "generic" }
  /** a network whose text isn't a link or a name */
  | { ok: false; error: "link"; network: PersonSocial }
  /** already a client or a colleague: where they are */
  | { ok: false; error: "client" | "partner"; href: string };

const clean = (value: string, max: number) => value.trim().slice(0, max) || null;

/** Add somebody to the phone book, or change them (with their photo). */
export async function saveContact(id: string | null, input: ContactInput, photo?: PhotoChange): Promise<ContactSaved> {
  const session = await getSession();
  if (!session) return { ok: false, error: "generic" };
  const name = input.full_name.trim();
  if (name.length < 2 || name.length > 120) return { ok: false, error: "name" };
  const phone = normalizePhone(input.phone);
  if (input.email.trim() && !isValidEmail(input.email.trim())) return { ok: false, error: "email" };
  const links = socialsFrom(input.socials);
  if ("wrong" in links) return { ok: false, error: "link", network: links.wrong };
  if (!phone && !normalizePhone(input.phone2) && !normalizePhone(input.chat_phone) && !input.email.trim() && !hasSocials(links.socials)) {
    return { ok: false, error: "phone" };
  }
  const { birth_day, birth_month, birth_year, name_day, name_month } = input;
  const noBirthday = birth_day === null && birth_month === null;
  if (noBirthday ? birth_year !== null : birth_day === null || birth_month === null || !isMonthDay(birth_day, birth_month)) return { ok: false, error: "birthday" };
  if (birth_year !== null && (!Number.isInteger(birth_year) || birth_year < 1900 || birth_year > new Date().getFullYear())) return { ok: false, error: "birthday" };
  if (!(name_day === null && name_month === null) && (name_day === null || name_month === null || !isMonthDay(name_day, name_month))) {
    return { ok: false, error: "nameday" };
  }
  if (input.category && !CONTACT_CATEGORIES.includes(input.category)) return { ok: false, error: "generic" };
  const eik = input.eik.replace(/\s/g, "");
  if (eik && !/^\d{9}(\d{4})?$/.test(eik)) return { ok: false, error: "eik" };
  const repEgn = input.rep_egn.replace(/\s/g, "");
  if (repEgn && !parseEgn(repEgn)) return { ok: false, error: "egn" };
  const supabase = await createClient();

  if (!id && phone) {
    const [{ data: client }, { data: partner }] = await Promise.all([
      supabase.from("clients").select("id").eq("organization_id", session.organizationId).eq("phone_normalized", phone).maybeSingle(),
      supabase.from("partners").select("id").eq("organization_id", session.organizationId).eq("phone_normalized", phone).maybeSingle(),
    ]);
    if (client) return { ok: false, error: "client", href: `/clients/${client.id}` };
    if (partner) return { ok: false, error: "partner", href: `/partners/${partner.id}` };
  }

  // the photo they had goes once the new one (or none) is written
  const { data: before } = id && photo !== undefined ? await supabase.from("phonebook").select("photo_path").eq("id", id).maybeSingle() : { data: null };
  const newPhoto = photo ? await storeContactPhoto(supabase, session.userId, photo) : null;
  if (photo && !newPhoto) return { ok: false, error: "photo" };

  const row = {
    ...(photo !== undefined && { photo_path: newPhoto }),
    full_name: name,
    phone: clean(input.phone, 40),
    phone2: clean(input.phone2, 40),
    chat_phone: clean(input.chat_phone, 40),
    email: clean(input.email, 200),
    socials: links.socials,
    category: input.category,
    birth_day,
    birth_month,
    birth_year,
    name_day,
    name_month,
    ...(Object.fromEntries((Object.keys(CONTACT_TEXTS) as ContactText[]).map((key) => [key, clean(input[key], CONTACT_TEXTS[key])])) as Record<
      ContactText,
      string | null
    >),
    eik: eik || null,
    rep_egn: repEgn || null,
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
    await dropContactPhoto(supabase, newPhoto);
    if (error?.code === "23505") return { ok: false, error: "duplicate" };
    console.error("Saving a contact failed:", error?.message ?? "no row");
    return { ok: false, error: "generic" };
  }
  await dropContactPhoto(supabase, before?.photo_path);
  revalidatePath("/phonebook");
  return { ok: true, id: data.id };
}

/** The social networks of a client or a colleague (a contact's are saved with the contact). */
export async function savePersonSocials(
  source: "client" | "partner",
  id: string,
  draft: SocialDraft
): Promise<{ ok: true; socials: Socials } | { ok: false; network: PersonSocial | null }> {
  if (source !== "client" && source !== "partner") return { ok: false, network: null };
  const links = socialsFrom(draft);
  if ("wrong" in links) return { ok: false, network: links.wrong };
  const supabase = await createClient();
  const { data, error } = await supabase
    .from(source === "client" ? "clients" : "partners")
    .update({ socials: links.socials })
    .eq("id", id)
    .select("id");
  if (error || !data?.length) {
    console.error("Saving the social networks failed:", error?.message ?? "no row");
    return { ok: false, network: null };
  }
  revalidatePath(source === "client" ? `/clients/${id}` : `/partners/${id}`);
  revalidatePath("/phonebook");
  return { ok: true, socials: links.socials };
}

/** What kind of person it is (null: none). */
export async function setContactCategory(id: string, category: ContactCategory | null): Promise<{ ok: boolean }> {
  if (category && !CONTACT_CATEGORIES.includes(category)) return { ok: false };
  const supabase = await createClient();
  const { data, error } = await supabase.from("phonebook").update({ category }).eq("id", id).select("id");
  // no revalidatePath: the person may leave the open list, and their window with it (it refreshes the list on closing)
  return { ok: !error && Boolean(data?.length) };
}

/** A new photo of a contact or a client, or none; the contact a client was made from has the same one. */
export async function setPersonPhoto(source: "contact" | "client", id: string, photo: FormData | null): Promise<{ ok: boolean }> {
  const session = await getSession();
  if (!session || (source !== "contact" && source !== "client")) return { ok: false };
  const supabase = await createClient();
  const table = source === "client" ? "clients" : "phonebook";
  const { data: before } = await supabase.from(table).select("photo_path").eq("id", id).maybeSingle();
  if (!before) return { ok: false };
  const path = photo ? await storeContactPhoto(supabase, session.userId, photo) : null;
  if (photo && !path) return { ok: false };
  const { data, error } = await supabase.from(table).update({ photo_path: path }).eq("id", id).select("id");
  if (error || !data?.length) {
    console.error("Saving a person's photo failed:", error?.message ?? "no row");
    await dropContactPhoto(supabase, path);
    return { ok: false };
  }
  const old = new Set<string | null>([before.photo_path]);
  if (source === "client") {
    const { data: contacts } = await supabase.from("phonebook").select("photo_path").eq("client_id", id);
    for (const contact of contacts ?? []) old.add(contact.photo_path);
    await supabase.from("phonebook").update({ photo_path: path }).eq("client_id", id);
    revalidatePath(`/clients/${id}`);
  }
  await Promise.all([...old].map((gone) => dropContactPhoto(supabase, gone)));
  return { ok: true };
}

export async function deleteContact(id: string): Promise<{ ok: boolean }> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("phonebook").delete().eq("id", id).select("id, photo_path");
  if (error || !data?.length) return { ok: false };
  await dropContactPhoto(supabase, data[0].photo_path);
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
