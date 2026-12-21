"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Loader2, Pencil, Plus } from "lucide-react";
import { savePersonSocials } from "@/app/(app)/phonebook/actions";
import { useI18n } from "@/components/I18nProvider";
import { buttonClass } from "@/components/ui/form";
import { Modal } from "@/components/ui/Modal";
import { fmt } from "@/lib/i18n/dictionaries";
import { hasSocials, socialDraft, type PersonSocial, type SocialDraft } from "@/lib/reach";
import { SOCIAL_LABEL, type Socials } from "@/lib/socials";
import { ReachButtons } from "./ReachButtons";
import { SocialFields } from "./SocialFields";

/** On a client's or a colleague's card: WhatsApp and their social networks to write in, and where they're added. */
export function PersonSocials({
  source,
  id,
  phone,
  socials,
  canEdit,
}: {
  source: "client" | "partner";
  id: string;
  phone: string | null;
  socials: Socials | null;
  canEdit: boolean;
}) {
  const { t } = useI18n();
  const T = t.phonebook;
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<SocialDraft>(socialDraft(socials));
  const [wrong, setWrong] = useState<PersonSocial | "generic" | null>(null);
  const [pending, startTransition] = useTransition();
  const some = hasSocials(socials);
  if (!phone && !some && !canEdit) return null;

  function save() {
    setWrong(null);
    startTransition(async () => {
      const result = await savePersonSocials(source, id, draft);
      if (result.ok) {
        setOpen(false);
        router.refresh();
      } else setWrong(result.network ?? "generic");
    });
  }

  return (
    <div className="mt-2 flex flex-wrap items-center gap-2">
      <ReachButtons person={{ phone, email: null, socials }} icons skip={["call", "viber"]} />
      {canEdit && (
        <button
          type="button"
          onClick={() => {
            setDraft(socialDraft(socials));
            setWrong(null);
            setOpen(true);
          }}
          aria-label={some ? T.editSocials : undefined}
          title={some ? T.editSocials : undefined}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg px-2 text-xs font-semibold text-muted transition hover:bg-raised hover:text-fg"
        >
          {some ? <Pencil className="size-3.5" /> : <Plus className="size-3.5" />}
          {!some && T.addSocials}
        </button>
      )}
      {open && (
        <Modal title={T.socialsTitle} onClose={() => setOpen(false)} wide>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              save();
            }}
            className="mt-3 space-y-4"
          >
            <p className="text-sm text-muted">{T.socialsHint}</p>
            <SocialFields value={draft} onChange={setDraft} wrong={wrong === "generic" ? null : wrong} />
            {wrong && (
              <p className="text-sm text-danger" role="alert">
                {wrong === "generic" ? t.errors.generic : fmt(T.problems.link, { network: SOCIAL_LABEL[wrong] })}
              </p>
            )}
            <button type="submit" disabled={pending} className={`${buttonClass.primary} w-full`}>
              {pending && <Loader2 className="size-4 animate-spin" />}
              {t.common.save}
            </button>
          </form>
        </Modal>
      )}
    </div>
  );
}
