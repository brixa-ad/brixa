import "server-only";
import { getAgency } from "./agency";
import { avatarUrl } from "./avatar";
import { formatNumber, formatPrice } from "./format";
import { fmt, localName } from "./i18n/dictionaries";
import { getI18n } from "./i18n/server";
import { getOpenHouse, hhmm, placeOf, qrSvg, siteOrigin, weekdayDate } from "./open-houses";
import { signPhotoUrls } from "./photos-server";
import { getProperty } from "./properties";
import { createClient } from "./supabase/server";
import { excerpt } from "./excerpt";
import { personName } from "./tasks";

export const MATERIALS = ["entrance", "flyer", "neighbors", "social"] as const;
export type MaterialKind = (typeof MATERIALS)[number];

/** Everything the four open-house materials show — from the listing, the open house and the agency, nothing written by AI. */
export type Materials = {
  agency: { name: string; logoUrl: string | null };
  /** signed, the cover first (at most 4) */
  photos: string[];
  title: string;
  /** "Двустаен апартамент" */
  kind: string;
  /** "Двустаен апартамент · продава се" */
  kindLine: string;
  /** neighbourhood and town — never the street */
  place: string;
  /** "бл. 12 · вх. А · ет. 3 · ап. 12" — only for the building's entrance and the neighbours */
  where: string;
  price: string | null;
  /** "65 м²", "2 стаи", "ет. 3 от 8" */
  facts: string[];
  details: { label: string; value: string }[];
  extras: string[];
  excerpt: string | null;
  /** "събота, 10 януари" */
  day: string;
  from: string;
  to: string;
  host: { name: string; title: string | null; phone: string | null; email: string | null; avatarUrl: string | null };
  /** the QR code (SVG) of the sign-in page */
  qr: string;
  signUrl: string;
};

export async function loadMaterials(id: string): Promise<Materials | null> {
  const house = await getOpenHouse(id);
  if (!house?.property) return null;
  const supabase = await createClient();
  const [{ t, lang }, property, agency, origin] = await Promise.all([
    getI18n(),
    getProperty(house.property_id),
    getAgency(house.organization_id),
    siteOrigin(),
  ]);
  if (!property) return null;

  const paths = property.photos.slice(0, 4).map((photo) => photo.storage_path);
  const signed = await signPhotoUrls(supabase, paths);
  const signUrl = `${origin}/o/${house.token}`;
  const p = property;
  const option = <T extends Record<string, string>>(labels: T, code: string | null) => (code ? (labels[code as keyof T] ?? null) : null);
  const o = t.openHouses;

  const kind = p.subtype ? localName(p.subtype, lang) : p.category ? localName(p.category, lang) : "";
  const deal = p.operation_type === "rent" ? o.matRent : o.matSale;
  const floor =
    p.floor !== null ? (p.total_floors !== null ? fmt(t.share.floorOf, { floor: p.floor, total: p.total_floors }) : String(p.floor)) : null;
  const details = [
    { label: t.form.construction, value: option(t.options.construction, p.construction_type) },
    { label: t.form.condition, value: option(t.options.condition, p.condition) },
    { label: t.form.heating, value: option(t.options.heating, p.heating) },
    { label: t.form.furnishing, value: option(t.options.furnishing, p.furnishing) },
    { label: t.form.exposure, value: (p.exposures ?? []).map((e) => option(t.options.exposure, e)).filter(Boolean).join(", ") || null },
  ].filter((d): d is { label: string; value: string } => Boolean(d.value));

  return {
    agency: { name: agency?.name ?? "", logoUrl: agency?.logoUrl ?? null },
    photos: paths.map((path) => signed.get(path)).filter((url): url is string => Boolean(url)),
    title: p.title,
    kind,
    kindLine: [kind, deal].filter(Boolean).join(" · "),
    place: placeOf(house.property),
    where: [
      p.block ? `${o.matBlock} ${p.block}` : null,
      p.entrance ? `${o.matEntranceShort} ${p.entrance}` : null,
      p.floor !== null ? `${o.matFloor} ${p.floor}` : null,
      p.apartment ? `${o.matApartment} ${p.apartment}` : null,
    ]
      .filter(Boolean)
      .join(" · "),
    price: formatPrice(p.current_price, p.currency, lang) ?? null,
    facts: [
      p.area ? `${formatNumber(p.area, lang)} ${t.units.sqm}` : null,
      p.rooms !== null ? `${p.rooms} ${t.share.rooms.toLowerCase()}` : null,
      p.bedrooms !== null ? `${p.bedrooms} ${t.share.bedrooms.toLowerCase()}` : null,
      floor ? `${o.matFloor} ${floor}` : null,
    ].filter((f): f is string => Boolean(f)),
    details,
    extras: p.features.slice(0, 8).map((f) => localName(f, lang)),
    excerpt: excerpt(p.description, 420),
    day: weekdayDate(house.day, lang),
    from: hhmm(house.starts_at),
    to: hhmm(house.ends_at),
    host: {
      name: personName(house.host),
      title: house.host?.job_title ?? null,
      phone: house.host?.phone ?? null,
      email: house.host?.email ?? null,
      avatarUrl: avatarUrl(house.host?.avatar_path) ?? null,
    },
    qr: await qrSvg(signUrl),
    signUrl,
  };
}
