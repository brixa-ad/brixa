"use client";

import { useState, useTransition } from "react";
import { setPersonPhoto } from "@/app/(app)/phonebook/actions";
import { useI18n } from "@/components/I18nProvider";
import { photoForm } from "@/lib/contact-photo";
import { PhotoPicker } from "./PhotoPicker";

/** The photo on a contact's or a client's card: a new one is saved at once. */
export function PersonPhoto({
  source,
  id,
  name,
  url,
  onSaved,
}: {
  source: "contact" | "client";
  id: string;
  name: string;
  url: string | null;
  onSaved?: (url: string | null) => void;
}) {
  const { t } = useI18n();
  const [shown, setShown] = useState(url);
  const [failed, setFailed] = useState(false);
  const [pending, startTransition] = useTransition();

  function save(photo: Blob | null) {
    setFailed(false);
    startTransition(async () => {
      if ((await setPersonPhoto(source, id, photo && photoForm(photo))).ok) {
        const next = photo && URL.createObjectURL(photo);
        setShown(next);
        onSaved?.(next);
      } else setFailed(true);
    });
  }

  return <PhotoPicker name={name} url={shown} busy={pending} problem={failed ? t.phonebook.problems.photo : null} onChange={save} />;
}
