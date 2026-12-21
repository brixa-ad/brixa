"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { ArrowRight, CheckCircle2, Loader2, Pencil } from "lucide-react";
import { makeClient, setContactCategory } from "@/app/(app)/phonebook/actions";
import { Avatar } from "@/components/Avatar";
import { useI18n } from "@/components/I18nProvider";
import { buttonClass } from "@/components/ui/form";
import { Modal } from "@/components/ui/Modal";
import { fmt } from "@/lib/i18n/dictionaries";
import { CONTACT_CATEGORIES, CONTACT_CLIENT_TYPES, type ContactCategory, type ContactClientType, type Person } from "@/lib/phonebook";
import { ContactFields, contactInput } from "./ContactFields";
import { PersonFacts } from "./PersonFacts";
import { PersonPhoto } from "./PersonPhoto";
import { ReachButtons } from "./ReachButtons";

const chip = (on: boolean) =>
  `rounded-full border px-3.5 py-2 text-sm font-medium transition disabled:opacity-60 ${
    on ? "border-accent bg-accent-soft text-accent-fg" : "border-line-strong text-fg-2 hover:bg-raised"
  }`;

/** One person of the phone book: the photo, the phone, and every way to reach them in one tap; a client or a colleague opens their card, a contact — who they are. */
export function PersonRow({ person }: { person: Person }) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const T = t.phonebook;

  const tags =
    person.source === "client"
      ? [T.client, ...(person.types ?? []).map((type) => t.options.clientType[type])]
      : person.source === "partner"
        ? [T.partner, ...(person.company ? [person.company] : [])]
        : person.category
          ? [T.categories[person.category]]
          : [];
  if (person.source === "contact" && (person.company || person.job)) tags.push([person.job, person.company].filter(Boolean).join(", "));
  const main = (
    <>
      <Avatar url={person.photo_url} name={person.full_name} className="size-12!" />
      <span className="min-w-0 flex-1">
        <span className="block truncate font-medium">{person.full_name}</span>
        <span className="mt-0.5 flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted">
          <span className="text-sm tabular-nums text-fg-2">{person.phone ?? person.phone2 ?? person.chat_phone ?? person.email}</span>
          {tags.map((tag, i) => (
            <span key={tag} className={`max-w-40 truncate rounded-md px-1.5 py-0.5 ${person.source === "client" && i === 0 ? "bg-accent-soft font-semibold text-accent-fg" : "bg-raised text-fg-2"}`}>
              {tag}
            </span>
          ))}
        </span>
      </span>
    </>
  );
  const mainClass = "flex min-w-0 flex-1 items-center gap-3 text-left";

  return (
    <li className="px-3 py-3 transition hover:bg-raised sm:flex sm:items-center sm:gap-3 sm:px-5">
      {person.source === "contact" ? (
        <button type="button" onClick={() => setOpen(true)} className={`${mainClass} w-full`}>
          {main}
        </button>
      ) : (
        <Link href={person.source === "client" ? `/clients/${person.id}` : `/partners/${person.id}`} className={mainClass}>
          {main}
        </Link>
      )}
      {/* on the phone: one line under the name; on a computer the phone's buttons stand in a column at the end */}
      <div className="flex flex-wrap gap-2 pl-15 pt-2 *:contents sm:shrink-0 sm:flex-row-reverse sm:p-0 sm:*:flex">
        <ReachButtons person={person} group="phone" icons />
        <ReachButtons person={person} group="social" icons />
      </div>
      {open && <ContactDialog person={person} onClose={() => setOpen(false)} />}
    </li>
  );
}

/** Who this person is: call them, make them a client, say what kind they are — or change their details. */
function ContactDialog({ person, onClose }: { person: Person; onClose: () => void }) {
  const { t } = useI18n();
  const T = t.phonebook;
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const changed = useRef(false);
  const [category, setCategory] = useState<ContactCategory | null>(person.category ?? null);
  const [photoUrl, setPhotoUrl] = useState(person.photo_url ?? null);
  const [clientId, setClientId] = useState<string | null>(null);
  const [busy, setBusy] = useState<ContactClientType | null>(null);
  const [failed, setFailed] = useState(false);
  const [pending, startTransition] = useTransition();

  // the list is brought up to date on closing: a person leaving it would take this window along
  function close() {
    onClose();
    router.refresh();
  }

  function become(type: ContactClientType) {
    setFailed(false);
    setBusy(type);
    startTransition(async () => {
      const result = await makeClient(person.id, type);
      setBusy(null);
      if (result.ok) setClientId(result.clientId);
      else setFailed(true);
    });
  }

  function choose(next: ContactCategory) {
    const value = next === category ? null : next;
    const before = category;
    setFailed(false);
    setCategory(value);
    startTransition(async () => {
      if (!(await setContactCategory(person.id, value)).ok) {
        setCategory(before);
        setFailed(true);
      }
    });
  }

  if (editing) {
    return (
      <Modal title={T.editTitle} onClose={() => (!changed.current || window.confirm(T.discard)) && close()} wide>
        <ContactFields
          id={person.id}
          onChanged={() => (changed.current = true)}
          initial={contactInput({ ...person, category })}
          photoUrl={photoUrl}
          onDone={() => close()}
        />
      </Modal>
    );
  }

  return (
    <Modal title={person.full_name} onClose={close} wide>
      <div className="space-y-5">
        <PersonPhoto source="contact" id={person.id} name={person.full_name} url={photoUrl} onSaved={setPhotoUrl} />
        <p className="text-sm text-muted">{[person.phone, person.email].filter(Boolean).join(" · ")}</p>
        <ReachButtons person={person} />
        <PersonFacts person={person} />
        {person.notes && <p className="whitespace-pre-line rounded-xl bg-raised/60 p-3 text-sm text-fg-2">{person.notes}</p>}
        <button type="button" onClick={() => setEditing(true)} className={`${buttonClass.secondary} w-full`}>
          <Pencil className="size-4" />
          {T.editMore}
        </button>

        {clientId ? (
          <div className="rounded-xl border border-success/30 bg-success/10 p-4">
            <p className="flex items-center gap-2 font-semibold text-success">
              <CheckCircle2 className="size-5 shrink-0" />
              {fmt(T.becameClient, { name: person.full_name })}
            </p>
            <Link href={`/clients/${clientId}`} className={`${buttonClass.primary} mt-3 w-full`}>
              {T.openCard}
              <ArrowRight className="size-4" />
            </Link>
          </div>
        ) : (
          <>
            <div>
              <p className="text-sm font-semibold">{T.makeClient}</p>
              <p className="mt-0.5 text-xs text-muted">{T.makeClientHint}</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {CONTACT_CLIENT_TYPES.map((type) => (
                  <button key={type} type="button" disabled={pending} onClick={() => become(type)} className={chip(false)}>
                    {busy === type && <Loader2 className="mr-1.5 inline size-4 animate-spin" />}
                    {t.options.clientType[type]}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <p className="text-sm font-semibold">{T.orKind}</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {CONTACT_CATEGORIES.map((c) => (
                  <button key={c} type="button" disabled={pending} aria-pressed={category === c} onClick={() => choose(c)} className={chip(category === c)}>
                    {T.categories[c]}
                  </button>
                ))}
              </div>
            </div>
            {failed && (
              <p className="text-sm text-danger" role="alert">
                {t.errors.generic}
              </p>
            )}
          </>
        )}
      </div>
    </Modal>
  );
}
