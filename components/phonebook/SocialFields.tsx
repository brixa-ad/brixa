"use client";

import { useI18n } from "@/components/I18nProvider";
import { inputClass } from "@/components/ui/form";
import { PERSON_SOCIALS, type PersonSocial, type SocialDraft } from "@/lib/reach";
import { SOCIAL_LABEL } from "@/lib/socials";
import { BrandIcon } from "./BrandIcons";

/** Facebook, Instagram, TikTok, LinkedIn: a link, or the name in the network. */
export function SocialFields({ value, onChange, wrong }: { value: SocialDraft; onChange: (next: SocialDraft) => void; wrong?: PersonSocial | null }) {
  const { t } = useI18n();
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      {PERSON_SOCIALS.map((key) => (
        <label key={key} className="relative block">
          <span className="sr-only">{SOCIAL_LABEL[key]}</span>
          <BrandIcon brand={key} className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2" />
          <input
            value={value[key]}
            onChange={(e) => onChange({ ...value, [key]: e.target.value })}
            maxLength={300}
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            aria-invalid={wrong === key || undefined}
            placeholder={`${SOCIAL_LABEL[key]}: ${t.phonebook.linkOrName}`}
            className={`${inputClass} !pl-9 ${wrong === key ? "!border-danger" : ""}`}
          />
        </label>
      ))}
    </div>
  );
}
