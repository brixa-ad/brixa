import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

const BUCKET = "contact-photos";
const MAX_BYTES = 1024 * 1024;
const SIGNED_URL_SECONDS = 60 * 60;
/** how many links are asked for at once */
const BATCH = 200;

/** Keeps a photo the browser has made small; its path, or null when it isn't a photo or can't be kept. */
export async function storeContactPhoto(supabase: SupabaseClient, userId: string, form: FormData): Promise<string | null> {
  const file = form.get("photo");
  if (!(file instanceof Blob) || file.size === 0 || file.size > MAX_BYTES) return null;
  const bytes = new Uint8Array(await file.arrayBuffer());
  // a JPEG begins with FF D8 FF
  if (bytes[0] !== 0xff || bytes[1] !== 0xd8 || bytes[2] !== 0xff) return null;
  const path = `${userId}/${crypto.randomUUID()}.jpg`;
  // kept by browsers and the network no longer than a link to it works: a deleted photo doesn't stay around
  const { error } = await supabase.storage.from(BUCKET).upload(path, bytes, { contentType: "image/jpeg", cacheControl: String(SIGNED_URL_SECONDS) });
  if (error) {
    console.error("Keeping a contact's photo failed:", error.message);
    return null;
  }
  return path;
}

/** Deletes a photo nobody has any more (a contact who became a client shares one with them). */
export async function dropContactPhoto(supabase: SupabaseClient, path: string | null | undefined) {
  if (!path) return;
  const used = await Promise.all(
    (["phonebook", "clients"] as const).map((table) => supabase.from(table).select("id", { count: "exact", head: true }).eq("photo_path", path))
  );
  if (used.some(({ error, count }) => error || count !== 0)) return;
  const { error } = await supabase.storage.from(BUCKET).remove([path]);
  if (error) console.error("Deleting a contact's photo failed:", error.message);
}

/** Temporary links to the photos, by path (the files aren't public). */
export async function signContactPhotos(supabase: SupabaseClient, paths: (string | null | undefined)[]): Promise<Map<string, string>> {
  const wanted = [...new Set(paths.filter((p): p is string => Boolean(p)))];
  const urls = new Map<string, string>();
  const batches = Array.from({ length: Math.ceil(wanted.length / BATCH) }, (_, i) => wanted.slice(i * BATCH, (i + 1) * BATCH));
  const answers = await Promise.all(batches.map((batch) => supabase.storage.from(BUCKET).createSignedUrls(batch, SIGNED_URL_SECONDS)));
  for (const { data, error } of answers) {
    if (error) console.error("Signing the contacts' photos failed:", error.message);
    for (const item of data ?? []) if (item.path && item.signedUrl) urls.set(item.path, item.signedUrl);
  }
  return urls;
}
