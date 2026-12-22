"use client";

import { useOptimistic, useTransition } from "react";
import { setClientSellerStage, setClientStage } from "@/app/(app)/clients/actions";
import { useI18n } from "@/components/I18nProvider";
import { inputClass } from "@/components/ui/form";
import { isOffering, isSeeking } from "@/lib/client-validation";
import { CLIENT_STAGES, SELLER_STAGES } from "@/lib/options";

/** The client's stage; a seller or landlord has the seller's stages, one who buys and sells has both. */
export function ClientStageSelect({ clientId, stage, sellerStage, types }: { clientId: string; stage: string; sellerStage: string | null; types: readonly string[] }) {
  const { t } = useI18n();
  const offering = isOffering(types) || sellerStage !== null;
  const seeking = isSeeking(types) || !offering;
  return (
    <>
      {seeking && (
        <StageSelect
          label={offering ? t.clients.stageBuyer : t.clients.stage}
          value={stage}
          options={CLIENT_STAGES.map((code) => [code, t.options.stage[code]])}
          save={(next) => setClientStage(clientId, next)}
        />
      )}
      {offering && (
        <StageSelect
          label={seeking ? t.clients.stageSeller : t.clients.stage}
          value={sellerStage ?? "new_contact"}
          options={SELLER_STAGES.map((code) => [code, t.options.sellerStage[code]])}
          save={(next) => setClientSellerStage(clientId, next)}
        />
      )}
    </>
  );
}

function StageSelect({ label, value, options, save }: { label: string; value: string; options: [string, string][]; save: (next: string) => Promise<unknown> }) {
  const [pending, startTransition] = useTransition();
  const [optimistic, setOptimistic] = useOptimistic(value);
  return (
    <select
      aria-label={label}
      title={label}
      value={optimistic}
      disabled={pending}
      onChange={(event) => {
        const next = event.target.value;
        startTransition(async () => {
          setOptimistic(next);
          await save(next);
        });
      }}
      className={`${inputClass} w-auto font-medium`}
    >
      {options.map(([code, text]) => (
        <option key={code} value={code}>
          {text}
        </option>
      ))}
    </select>
  );
}
