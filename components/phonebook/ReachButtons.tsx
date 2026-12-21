"use client";

import { Mail, Phone } from "lucide-react";
import { useI18n } from "@/components/I18nProvider";
import { buttonClass } from "@/components/ui/form";
import { mailHref, telHref, viberHref, whatsappHref } from "@/lib/phone";
import { instagramChatLink, messengerLink } from "@/lib/reach";
import type { Socials } from "@/lib/socials";
import { BrandIcon, type BrandKey } from "./BrandIcons";

export type Reachable = { phone: string | null; phone2?: string | null; chat_phone?: string | null; email: string | null; socials?: Socials | null };

type Way = { key: string; label: string; href: string; icon: React.ReactNode; web?: boolean; /** what a phone's app opens instead */ app?: string | null };

/** Call and the phone's chats; then the social networks and the e-mail. */
function useWays(person: Reachable, group?: "phone" | "social"): Way[] {
  const { t } = useI18n();
  const T = t.phonebook.reach;
  const brand = (key: BrandKey) => <BrandIcon brand={key} />;
  const { phone, email, socials } = person;
  const call = phone ?? person.phone2 ?? person.chat_phone;
  const chat = person.chat_phone ?? phone ?? person.phone2;
  const ways: Way[] = [];
  if (group !== "social") {
    if (call) ways.push({ key: "call", label: T.call, href: telHref(call), icon: <Phone className="size-4" /> });
    if (chat) ways.push({ key: "viber", label: "Viber", href: viberHref(chat), icon: brand("viber") });
    if (chat) ways.push({ key: "whatsapp", label: "WhatsApp", href: whatsappHref(chat), icon: brand("whatsapp"), web: true });
  }
  if (group !== "phone") {
    const messenger = messengerLink(socials?.facebook);
    if (messenger) ways.push({ key: "messenger", label: "Messenger", href: messenger, icon: brand("messenger"), web: true });
    if (socials?.facebook) ways.push({ key: "facebook", label: "Facebook", href: socials.facebook, icon: brand("facebook"), web: true });
    // the app opens the chat; a computer's browser — the profile, with its "Message" button
    if (socials?.instagram) ways.push({ key: "instagram", label: "Instagram", href: socials.instagram, app: instagramChatLink(socials.instagram), icon: brand("instagram"), web: true });
    if (socials?.tiktok) ways.push({ key: "tiktok", label: "TikTok", href: socials.tiktok, icon: brand("tiktok"), web: true });
    if (socials?.linkedin) ways.push({ key: "linkedin", label: "LinkedIn", href: socials.linkedin, icon: brand("linkedin"), web: true });
    if (email) ways.push({ key: "email", label: T.email, href: mailHref(email), icon: <Mail className="size-4" /> });
  }
  return ways;
}

/** Every way to reach a person, in one tap: small icons (a row of the list), or buttons with names. */
export function ReachButtons({
  person,
  group,
  icons = false,
  skip = [],
}: {
  person: Reachable;
  /** only the phone's, or only the networks and the e-mail */
  group?: "phone" | "social";
  icons?: boolean;
  skip?: string[];
}) {
  const ways = useWays(person, group).filter((w) => !skip.includes(w.key));
  if (ways.length === 0) return null;
  return (
    <div className={icons ? "flex flex-wrap gap-2" : "grid grid-cols-2 gap-2 sm:grid-cols-3"}>
      {ways.map((w) => (
        <a
          key={w.key}
          href={w.href}
          target={w.web ? "_blank" : undefined}
          rel={w.web ? "noopener noreferrer" : undefined}
          title={w.label}
          aria-label={icons ? w.label : undefined}
          onClick={(e) => {
            if (w.app && window.matchMedia("(pointer: coarse)").matches) e.currentTarget.href = w.app;
          }}
          className={
            icons
              ? "grid size-9 place-items-center rounded-lg border border-line bg-surface text-accent-fg transition hover:bg-raised"
              : w.key === "call"
                ? `${buttonClass.primary} col-span-full`
                : `${buttonClass.secondary} min-w-0 !px-3`
          }
        >
          {w.icon}
          {!icons && <span className="truncate">{w.label}</span>}
        </a>
      ))}
    </div>
  );
}
