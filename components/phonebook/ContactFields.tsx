"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { Loader2, Trash2 } from "lucide-react";
import { deleteContact, saveContact, type ContactSaved } from "@/app/(app)/phonebook/actions";
import { useI18n } from "@/components/I18nProvider";
import { NoteArea } from "@/components/ui/Dictate";
import { buttonClass, inputClass } from "@/components/ui/form";
import { CONTACT_CATEGORIES, type ContactCategory, type ContactInput } from "@/lib/phonebook";

/** A person's name, phone, e-mail, kind and note — a new one, or one from the phone book. */
export function ContactFields({ id, initial, onDone }: { id: string | null; initial: ContactInput; onDone: () => void }) {
  const { t } = useI18n();
  const T = t.phonebook;
  const [draft, setDraft] = useState<ContactInput>(initial);
  const [problem, setProblem] = useState<Extract<ContactSaved, { ok: false }> | null>(null);
  const [pending, startTransition] = useTransition();

  function save() {
    setProblem(null);
    startTransition(async () => {
      const result = await saveContact(id, draft);
      if (result.ok) onDone();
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

  const field = (key: "full_name" | "phone" | "email", label: string, props: React.InputHTMLAttributes<HTMLInputElement>) => (
    <div>
      <label className="mb-1.5 block text-sm font-medium text-fg-2" htmlFor={`contact-${key}`}>
        {label}
      </label>
      <input id={`contact-${key}`} value={draft[key]} onChange={(e) => setDraft({ ...draft, [key]: e.target.value })} className={inputClass} {...props} />
    </div>
  );

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
      className="space-y-4"
    >
      {field("full_name", T.name, { maxLength: 120, autoFocus: !id, autoComplete: "off" })}
      {field("phone", T.phone, { maxLength: 40, inputMode: "tel", type: "tel", autoComplete: "off" })}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {field("email", T.email, { maxLength: 200, type: "email", autoComplete: "off" })}
        <div>
          <label className="mb-1.5 block text-sm font-medium text-fg-2" htmlFor="contact-category">
            {T.category}
          </label>
          <select
            id="contact-category"
            value={draft.category ?? ""}
            onChange={(e) => setDraft({ ...draft, category: (e.target.value || null) as ContactCategory | null })}
            className={inputClass}
          >
            <option value="">{T.noCategory}</option>
            {CONTACT_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {T.categories[c]}
              </option>
            ))}
          </select>
        </div>
      </div>
      <div>
        <label className="mb-1.5 block text-sm font-medium text-fg-2" htmlFor="contact-notes">
          {T.notes}
        </label>
        <NoteArea id="contact-notes" rows={3} maxLength={2000} value={draft.notes} onChange={(notes) => setDraft((d) => ({ ...d, notes }))} />
      </div>
      {problem && (
        <p className="text-sm text-danger" role="alert">
          {problem.error === "generic" ? t.errors.generic : T.problems[problem.error]}{" "}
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
    </form>
  );
}
