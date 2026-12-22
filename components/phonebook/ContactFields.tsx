"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { Loader2, Trash2 } from "lucide-react";
import { deleteContact, saveContact, type ContactSaved } from "@/app/(app)/phonebook/actions";
import { useI18n } from "@/components/I18nProvider";
import { NoteArea } from "@/components/ui/Dictate";
import { buttonClass, inputClass } from "@/components/ui/form";
import { photoForm } from "@/lib/contact-photo";
import { fmt } from "@/lib/i18n/dictionaries";
import { nameDayIn } from "@/lib/namedays";
import { COMPANY_TEXTS, CONTACT_CATEGORIES, CONTACT_TEXTS, type ContactCategory, type ContactInput, type ContactText, type Person } from "@/lib/phonebook";
import { firstName } from "@/lib/programs";
import { socialDraft } from "@/lib/reach";
import { SOCIAL_LABEL } from "@/lib/socials";
import { PhotoPicker } from "./PhotoPicker";
import { SocialFields } from "./SocialFields";

export function contactInput(person: Partial<Person> = {}): ContactInput {
  return {
    full_name: person.full_name ?? "",
    phone: person.phone ?? "",
    phone2: person.phone2 ?? "",
    chat_phone: person.chat_phone ?? "",
    email: person.email ?? "",
    category: person.category ?? null,
    socials: socialDraft(person.socials),
    birth_day: person.birth_day ?? null,
    birth_month: person.birth_month ?? null,
    birth_year: person.birth_year ?? null,
    name_day: person.name_day ?? null,
    name_month: person.name_month ?? null,
    company: person.company ?? "",
    job: person.job ?? "",
    address: person.address ?? "",
    family: person.family ?? "",
    interests: person.interests ?? "",
    met: person.met ?? "",
    eik: person.eik ?? "",
    rep_name: person.rep_name ?? "",
    rep_egn: person.rep_egn ?? "",
    rep_phone: person.rep_phone ?? "",
    notes: person.notes ?? "",
  };
}

const labelClass = "mb-1.5 block text-sm font-medium text-fg-2";
const numberOrNull = (value: string) => (value ? Number(value) : null);

/** Everything about a person: how to reach them, their days, their work and family — a new one, or one from the phone book. */
export function ContactFields({
  id,
  initial,
  photoUrl = null,
  onDone,
  onChanged,
}: {
  id: string | null;
  initial: ContactInput;
  /** the photo they have */
  photoUrl?: string | null;
  /** saved (with the name it has now) or deleted */
  onDone: (name?: string) => void;
  /** something was typed: closing the window would lose it */
  onChanged: () => void;
}) {
  const { t, lang } = useI18n();
  const T = t.phonebook;
  const [draft, setDraft] = useState<ContactInput>(initial);
  const [isCompany, setIsCompany] = useState(COMPANY_TEXTS.some((key) => initial[key]));
  // `change`: a new photo, or null — none; not there: as it is
  const [photo, setPhoto] = useState<{ url: string | null; change?: Blob | null }>({ url: photoUrl });
  const [problem, setProblem] = useState<Extract<ContactSaved, { ok: false }> | null>(null);
  const [pending, startTransition] = useTransition();
  const set = <K extends keyof ContactInput>(key: K, value: ContactInput[K]) => setDraft((d) => ({ ...d, [key]: value }));

  function save() {
    setProblem(null);
    startTransition(async () => {
      const result = await saveContact(id, draft, photo.change ? photoForm(photo.change) : photo.change);
      if (result.ok) onDone(draft.full_name.trim());
      else setProblem(result);
    });
  }

  function remove() {
    if (!id || !window.confirm(T.deleteConfirm)) return;
    startTransition(async () => {
      if ((await deleteContact(id)).ok) onDone();
      else setProblem({ ok: false, error: "generic" });
    });
  }

  const field = (key: "full_name" | "phone" | "phone2" | "chat_phone" | "email" | ContactText, label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <div>
      <label className={labelClass} htmlFor={`contact-${key}`}>
        {label}
      </label>
      <input
        id={`contact-${key}`}
        value={draft[key]}
        onChange={(e) => set(key, e.target.value)}
        autoComplete="off"
        maxLength={key in CONTACT_TEXTS ? CONTACT_TEXTS[key as ContactText] : undefined}
        className={inputClass}
        {...props}
      />
    </div>
  );
  const phoneProps = { maxLength: 40, inputMode: "tel", type: "tel" } as const;

  const monthName = (m: number) => new Intl.DateTimeFormat(lang === "en" ? "en-GB" : "bg-BG", { month: "long", timeZone: "UTC" }).format(new Date(Date.UTC(2000, m - 1, 15)));
  const dayMonth = (day: "birth_day" | "name_day", month: "birth_month" | "name_month", label: string) => (
    <>
      <select value={draft[day] ?? ""} onChange={(e) => set(day, numberOrNull(e.target.value))} aria-label={`${label}: ${t.programs.dayPlaceholder}`} className={`${inputClass} !w-20 shrink-0`}>
        <option value="">{t.programs.dayPlaceholder}</option>
        {Array.from({ length: 31 }, (_, i) => i + 1).map((d) => (
          <option key={d} value={d}>
            {d}
          </option>
        ))}
      </select>
      <select value={draft[month] ?? ""} onChange={(e) => set(month, numberOrNull(e.target.value))} aria-label={`${label}: ${t.programs.monthPlaceholder}`} className={`${inputClass} min-w-0 flex-1`}>
        <option value="">{t.programs.monthPlaceholder}</option>
        {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
          <option key={m} value={m}>
            {monthName(m)}
          </option>
        ))}
      </select>
    </>
  );
  // the name day the first name says (it needn't be written)
  const known = draft.full_name.trim() ? nameDayIn(firstName(draft.full_name), new Date().getFullYear()) : null;
  const heading = "border-t border-line-soft pt-4 text-sm font-semibold";

  return (
    <form
      onChange={onChanged}
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
      className="mt-3 space-y-4"
    >
      <PhotoPicker
        name={draft.full_name}
        url={photo.url}
        onChange={(change) => {
          setPhoto({ url: change && URL.createObjectURL(change), change });
          onChanged();
        }}
      />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      {field("full_name", T.name, { maxLength: 120, autoFocus: !id })}
      {field("phone", T.phone, phoneProps)}
      {field("email", T.email, { maxLength: 200, type: "email" })}
      <div>
        <label className={labelClass} htmlFor="contact-category">
          {T.category}
        </label>
        <select id="contact-category" value={draft.category ?? ""} onChange={(e) => set("category", (e.target.value || null) as ContactCategory | null)} className={inputClass}>
          <option value="">{T.noCategory}</option>
          {CONTACT_CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {T.categories[c]}
            </option>
          ))}
        </select>
      </div>
      </div>
      <label className="flex items-center gap-2 text-sm font-medium text-fg-2">
        <input
          type="checkbox"
          checked={isCompany}
          onChange={(e) => {
            setIsCompany(e.target.checked);
            // not a company: its fields go
            if (!e.target.checked) setDraft((d) => ({ ...d, eik: "", rep_name: "", rep_egn: "", rep_phone: "" }));
          }}
          className="size-4 accent-[var(--accent)]"
        />
        {T.isCompany}
      </label>
      {isCompany && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {field("eik", T.eik, { inputMode: "numeric", placeholder: T.eikHint })}
          {field("rep_name", T.repName)}
          {field("rep_egn", T.repEgn, { inputMode: "numeric" })}
          {field("rep_phone", T.repPhone, phoneProps)}
        </div>
      )}

      <p className={heading}>{T.sectionReach}</p>
      <SocialFields value={draft.socials} onChange={(socials) => set("socials", socials)} wrong={problem?.error === "link" ? problem.network : null} />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {field("phone2", T.phone2, phoneProps)}
        {field("chat_phone", T.chatPhone, { ...phoneProps, placeholder: T.chatPhoneHint })}
      </div>

      <p className={heading}>{T.sectionAbout}</p>
      <div>
        <p className={labelClass}>{t.programs.birthdayLabel}</p>
        <div className="flex gap-2">
          {dayMonth("birth_day", "birth_month", t.programs.birthdayLabel)}
          <input
            type="number"
            inputMode="numeric"
            min={1900}
            max={new Date().getFullYear()}
            value={draft.birth_year ?? ""}
            onChange={(e) => set("birth_year", numberOrNull(e.target.value))}
            placeholder={T.year}
            aria-label={`${t.programs.birthdayLabel}: ${T.year}`}
            className={`${inputClass} !w-24 shrink-0`}
          />
        </div>
      </div>
      <div>
        <p className={labelClass}>{t.programs.nameDayLabel}</p>
        <div className="flex gap-2">{dayMonth("name_day", "name_month", t.programs.nameDayLabel)}</div>
        <p className="mt-1.5 text-xs text-muted">
          {known
            ? fmt(T.nameDayKnown, { date: `${Number(known.day.slice(8))} ${monthName(Number(known.day.slice(5, 7)))}`, feast: known.feast })
            : T.nameDayUnknown}
        </p>
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {field("company", T.company)}
        {field("job", T.job)}
      </div>
      {field("address", T.address)}
      {field("family", T.family, { placeholder: T.familyHint })}
      {field("interests", T.interests, { placeholder: T.interestsHint })}
      {field("met", T.met, { placeholder: T.metHint })}
      <div>
        <label className={labelClass} htmlFor="contact-notes">
          {T.notes}
        </label>
        <NoteArea id="contact-notes" rows={3} maxLength={2000} value={draft.notes} onChange={(notes) => set("notes", notes)} />
      </div>

      {/* always in reach: a quick contact needs only the first fields */}
      <div className="sticky -bottom-[calc(1.25rem+env(safe-area-inset-bottom))] z-10 -mx-5 -mb-[calc(1.25rem+env(safe-area-inset-bottom))] space-y-2 border-t border-line bg-surface px-5 pb-[calc(1rem+env(safe-area-inset-bottom))] pt-3 sm:-bottom-5 sm:-mb-5 sm:pb-4">
        {problem && (
          <p className="text-sm text-danger" role="alert">
            {problem.error === "generic" ? t.errors.generic : problem.error === "link" ? fmt(T.problems.link, { network: SOCIAL_LABEL[problem.network] }) : T.problems[problem.error]}{" "}
            {"href" in problem && (
              <Link href={problem.href} className="font-semibold underline">
                {T.openCard}
              </Link>
            )}
          </p>
        )}
        <div className="flex items-center gap-2">
          <button type="submit" disabled={pending} className={`${buttonClass.primary} flex-1`}>
            {pending && <Loader2 className="size-4 animate-spin" />}
            {t.common.save}
          </button>
          {id && (
            <button type="button" onClick={remove} disabled={pending} className={`${buttonClass.ghost} text-danger`} aria-label={T.delete} title={T.delete}>
              <Trash2 className="size-4" />
            </button>
          )}
        </div>
      </div>
    </form>
  );
}
