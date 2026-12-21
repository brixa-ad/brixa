/** Ways to reach a person beyond a call: the chat itself (Messenger, Instagram) from a profile's link. */
import { SOCIAL_KEYS, socialLink, type SocialKey, type Socials } from "./socials";

/** The networks kept for a contact, a client or a colleague. */
export const PERSON_SOCIALS = ["facebook", "instagram", "tiktok", "linkedin"] as const satisfies readonly SocialKey[];
export type PersonSocial = (typeof PERSON_SOCIALS)[number];
export type SocialDraft = Record<PersonSocial, string>;

const NOT_PEOPLE = new Set(["share", "groups", "events", "watch", "story.php", "reel", "p", "pages", "photo", "photo.php", "permalink.php", "marketplace", "stories", "explore", "reels", "tv"]);

function parts(url: string) {
  try {
    const u = new URL(url);
    return { host: u.hostname.replace(/^(www|m|web|bg-bg|l)\.(?=[^.]+\.)/i, "").toLowerCase(), path: u.pathname.split("/").filter(Boolean), query: u.searchParams };
  } catch {
    return null;
  }
}

/** The Messenger chat with a Facebook profile — null when the link doesn't say who it is (a "share" link). */
export function messengerLink(facebook: string | undefined): string | null {
  const u = facebook ? parts(facebook) : null;
  if (!u) return null;
  if (u.host === "m.me" || u.host === "messenger.com") return facebook!;
  if (!/(^|\.)(facebook|fb)\.com$/.test(u.host)) return null;
  const [first, , third] = u.path;
  const who = first === "profile.php" ? u.query.get("id") : first === "people" ? third : first;
  return who && !NOT_PEOPLE.has(who.toLowerCase()) && /^[A-Za-z0-9.]{1,80}$/.test(who) ? `https://m.me/${who}` : null;
}

/** The Instagram chat with a profile (the app opens it; a computer's browser wants the profile). */
export function instagramChatLink(instagram: string | undefined): string | null {
  const u = instagram ? parts(instagram) : null;
  if (!u || !/(^|\.)instagram\.com$/.test(u.host)) return null;
  const who = u.path[0];
  return who && !NOT_PEOPLE.has(who.toLowerCase()) && /^[A-Za-z0-9._]{1,40}$/.test(who) ? `https://ig.me/m/${who}` : null;
}

/** What was typed, as links; or the network whose text isn't a link or a name. */
export function socialsFrom(draft: Partial<SocialDraft>): { socials: Socials } | { wrong: PersonSocial } {
  const socials: Socials = {};
  for (const key of PERSON_SOCIALS) {
    const typed = (draft[key] ?? "").trim();
    if (!typed) continue;
    const link = /[а-я]/i.test(typed) && !/^https?:/i.test(typed) ? null : socialLink(key, typed);
    if (!link) return { wrong: key };
    socials[key] = link;
  }
  return { socials };
}

export const socialDraft = (socials: Socials | null | undefined): SocialDraft => ({
  facebook: socials?.facebook ?? "",
  instagram: socials?.instagram ?? "",
  tiktok: socials?.tiktok ?? "",
  linkedin: socials?.linkedin ?? "",
});

export const hasSocials = (socials: Socials | null | undefined) => SOCIAL_KEYS.some((key) => socials?.[key]);
