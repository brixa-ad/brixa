"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { UserPlus } from "lucide-react";
import { useI18n } from "@/components/I18nProvider";
import { buttonClass } from "@/components/ui/form";
import { Modal } from "@/components/ui/Modal";
import { ContactFields, contactInput } from "./ContactFields";

/** Somebody new in the phone book (`search`: what was looked for and not found). */
export function NewContact({ search = "" }: { search?: string }) {
  const { t } = useI18n();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const changed = useRef(false);
  const number = /^[\d\s+()./-]{3,}$/.test(search);

  return (
    <>
      <button
        type="button"
        onClick={() => {
          changed.current = false;
          setOpen(true);
        }}
        className={buttonClass.primary}
      >
        <UserPlus className="size-4" />
        {t.phonebook.add}
      </button>
      {open && (
        <Modal title={t.phonebook.add} onClose={() => (!changed.current || window.confirm(t.phonebook.discard)) && setOpen(false)} wide>
          <ContactFields
            id={null}
            onChanged={() => (changed.current = true)}
            initial={contactInput(number ? { phone: search } : { full_name: search })}
            onDone={() => {
              setOpen(false);
              router.refresh();
            }}
          />
        </Modal>
      )}
    </>
  );
}
