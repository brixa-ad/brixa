"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { UserPlus } from "lucide-react";
import { useI18n } from "@/components/I18nProvider";
import { buttonClass } from "@/components/ui/form";
import { Modal } from "@/components/ui/Modal";
import { ContactFields } from "./ContactFields";

/** Somebody new in the phone book (`search`: what was looked for and not found). */
export function NewContact({ search = "" }: { search?: string }) {
  const { t } = useI18n();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const number = /^[\d\s+()./-]{3,}$/.test(search);

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={buttonClass.primary}>
        <UserPlus className="size-4" />
        {t.phonebook.add}
      </button>
      {open && (
        <Modal title={t.phonebook.add} onClose={() => setOpen(false)}>
          <ContactFields
            id={null}
            initial={{ full_name: number ? "" : search, phone: number ? search : "", email: "", category: null, notes: "" }}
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
