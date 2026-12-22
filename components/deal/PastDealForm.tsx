"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { savePastDeal, type PastDealErrors } from "@/app/(app)/deals/actions";
import { useI18n } from "@/components/I18nProvider";
import { Card, Field, buttonClass, inputClass } from "@/components/ui/form";
import { CURRENCIES, PAST_BY, PAST_DID, type PastBy, type PastDid } from "@/lib/options";

const money = (text: string) => (text.trim() === "" ? null : Number(text.replace(",", ".").replace(/\s/g, "")));

/** A deal already done, entered from the client's card: what the client did, the property in words, the dates. */
export function PastDealForm({ clientId, did: firstDid, currency: firstCurrency, today }: {
  clientId: string;
  did: PastDid;
  currency: string;
  today: string;
}) {
  const { t } = useI18n();
  const T = t.deals;
  const router = useRouter();
  const [did, setDid] = useState<PastDid>(firstDid);
  const [by, setBy] = useState<PastBy>("us");
  const [city, setCity] = useState("Варна");
  const [quarter, setQuarter] = useState("");
  const [street, setStreet] = useState("");
  const [propertyKind, setPropertyKind] = useState("");
  const [area, setArea] = useState("");
  const [preliminaryOn, setPreliminaryOn] = useState("");
  const [notaryOn, setNotaryOn] = useState("");
  const [price, setPrice] = useState("");
  const [currency, setCurrency] = useState(firstCurrency);
  const [commission, setCommission] = useState("");
  const [notes, setNotes] = useState("");
  const [errors, setErrors] = useState<PastDealErrors>({});
  const [failed, setFailed] = useState(false);
  const [pending, startTransition] = useTransition();

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        setFailed(false);
        setErrors({});
        startTransition(async () => {
          const result = await savePastDeal({
            clientId, did, by, city, quarter, street, propertyKind, area: money(area), preliminaryOn, notaryOn, price: money(price), currency, commission: money(commission), notes,
          });
          if (result.ok) router.push(`/clients/${clientId}`);
          else if (result.errors) setErrors(result.errors);
          else setFailed(true);
        });
      }}
    >
      <Card description={T.pastHint}>
        <div className="space-y-4">
          <div className="field-row">
            <Field label={T.pastDid} required>
              {(p) => (
                <select {...p} value={did} onChange={(e) => setDid(e.target.value as PastDid)} className={inputClass}>
                  {PAST_DID.map((d) => (
                    <option key={d} value={d}>{T.pastDidOptions[d]}</option>
                  ))}
                </select>
              )}
            </Field>
            <Field label={T.pastBy} required>
              {(p) => (
                <select {...p} value={by} onChange={(e) => setBy(e.target.value as PastBy)} className={inputClass}>
                  {PAST_BY.map((b) => (
                    <option key={b} value={b}>{T.pastByOptions[b]}</option>
                  ))}
                </select>
              )}
            </Field>
          </div>
          {by !== "us" && <p className="text-sm text-muted">{T.pastByHint}</p>}
          <p className="border-t border-line-soft pt-4 text-sm font-semibold">{T.pastProperty}</p>
          <div className="field-row">
            <Field label={T.pastCity}>
              {(p) => <input {...p} maxLength={80} value={city} onChange={(e) => setCity(e.target.value)} className={inputClass} />}
            </Field>
            <Field label={T.pastQuarter}>
              {(p) => <input {...p} maxLength={80} value={quarter} onChange={(e) => setQuarter(e.target.value)} className={inputClass} />}
            </Field>
            <Field label={T.pastStreet}>
              {(p) => <input {...p} maxLength={80} placeholder={T.pastStreetHint} value={street} onChange={(e) => setStreet(e.target.value)} className={inputClass} />}
            </Field>
          </div>
          <div className="field-row">
            <Field label={T.pastKind}>
              {(p) => (
                <>
                  <input {...p} maxLength={80} list="past-kinds" value={propertyKind} onChange={(e) => setPropertyKind(e.target.value)} className={inputClass} />
                  <datalist id="past-kinds">
                    {T.pastKinds.map((k) => (
                      <option key={k} value={k} />
                    ))}
                  </datalist>
                </>
              )}
            </Field>
            <Field label={T.pastArea} error={errors.area && T.pastErrAmount}>
              {(p) => <input {...p} inputMode="decimal" value={area} onChange={(e) => setArea(e.target.value)} className={`${inputClass} tabular-nums sm:max-w-32`} />}
            </Field>
          </div>
          <p className="border-t border-line-soft pt-4 text-sm font-semibold">{T.pastDeal}</p>
          <div className="field-row">
            <Field label={T.pastPreliminary} error={errors.preliminaryOn && T.pastErrPreliminary}>
              {(p) => <input {...p} type="date" max={notaryOn || today} value={preliminaryOn} onChange={(e) => setPreliminaryOn(e.target.value)} className={inputClass} />}
            </Field>
            <Field label={T.pastNotary} required error={errors.notaryOn && T.pastErrNotary}>
              {(p) => <input {...p} type="date" required max={today} value={notaryOn} onChange={(e) => setNotaryOn(e.target.value)} className={inputClass} />}
            </Field>
          </div>
          <div className="field-row">
            <Field label={T.pastPrice} error={errors.price && T.pastErrAmount}>
              {(p) => <input {...p} inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} className={`${inputClass} tabular-nums sm:max-w-40`} />}
            </Field>
            <Field label={t.form.currency}>
              {(p) => (
                <select {...p} value={currency} onChange={(e) => setCurrency(e.target.value)} className={`${inputClass} sm:max-w-28`}>
                  {CURRENCIES.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              )}
            </Field>
            {by === "us" && (
            <Field label={T.pastCommission} hint={T.pastCommissionHint} error={errors.commission && T.pastErrAmount}>
              {(p) => <input {...p} inputMode="decimal" value={commission} onChange={(e) => setCommission(e.target.value)} className={`${inputClass} tabular-nums sm:max-w-40`} />}
            </Field>
            )}
          </div>
          <Field label={T.pastNotes}>
            {(p) => <textarea {...p} rows={3} maxLength={5000} value={notes} onChange={(e) => setNotes(e.target.value)} className={`${inputClass} sm:max-w-xl`} />}
          </Field>
          <div className="flex items-center gap-3">
            <button type="submit" disabled={pending || !notaryOn} className={buttonClass.primary}>
              {pending && <Loader2 className="size-4 animate-spin" />}
              {T.pastSave}
            </button>
            {failed && <span className="text-sm font-medium text-danger">{t.errors.generic}</span>}
          </div>
        </div>
      </Card>
    </form>
  );
}
