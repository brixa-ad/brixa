"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { CheckCircle2, UserPlus } from "lucide-react";
import { useI18n } from "@/components/I18nProvider";
import { buttonClass } from "@/components/ui/form";
import { Modal } from "@/components/ui/Modal";
import { fmt } from "@/lib/i18n/dictionaries";
import { ContactFields, contactInput } from "./ContactFields";

/**
 * Somebody new in the phone book (`search`: what was looked for and not found). Quick: on Home, a wide
 * button on the phone, and a word that the person is saved — there is no list there to show it.
 */
export function NewContact({ search = "", quick = false }: { search?: string; quick?: boolean }) {
  const { t } = useI18n();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [saved, setSaved] = useState<string | null>(null);
  const changed = useRef(false);
  const number = /^[\d\s+()./-]{3,}$/.test(search);

  const button = (
    <button
      type="button"
      onClick={() => {
        changed.current = false;
        setSaved(null);
        setOpen(true);
      }}
      className={`${buttonClass.primary} ${quick ? "min-h-12 w-full touch-manipulation text-base! lg:min-h-0 lg:w-auto lg:shrink-0 lg:text-sm!" : ""}`}
    >
      <UserPlus className="size-4" />
      {t.phonebook.add}
    </button>
  );

  return (
    <>
      {quick ? (
        <div className="space-y-2 lg:flex lg:min-w-0 lg:flex-row-reverse lg:items-center lg:gap-3 lg:space-y-0">
          {button}
          <p role="status" className="flex min-w-0 items-center gap-1.5 text-sm text-fg-2 empty:hidden">
            {saved && (
              <>
                <CheckCircle2 className="size-4 shrink-0 text-success" />
                <span className="min-w-0 truncate">{fmt(t.phonebook.saved, { name: saved })}</span>
                <Link href={`/phonebook?q=${encodeURIComponent(saved)}`} className="shrink-0 font-semibold text-accent-fg hover:underline">
                  {t.phonebook.savedOpen}
                </Link>
              </>
            )}
          </p>
        </div>
      ) : (
        button
      )}
      {open && (
        <Modal title={t.phonebook.add} onClose={() => (!changed.current || window.confirm(t.phonebook.discard)) && setOpen(false)} wide>
          <ContactFields
            id={null}
            onChanged={() => (changed.current = true)}
            initial={contactInput(number ? { phone: search } : { full_name: search })}
            onDone={(name) => {
              setOpen(false);
              setSaved(name ?? null);
              router.refresh();
            }}
          />
        </Modal>
      )}
    </>
  );
}
