"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { Loader2, Search } from "lucide-react";
import { useI18n } from "@/components/I18nProvider";
import { inputClass } from "@/components/ui/form";

/** Search the colleagues by name, agency or phone (or the phone book: its own words); the open filter stays. */
export function PartnerSearch({ placeholder }: { placeholder?: string }) {
  const { t } = useI18n();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [q, setQ] = useState(searchParams.get("q") ?? "");
  const [pending, startTransition] = useTransition();
  const label = placeholder ?? t.partners.search;
  const debounce = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(debounce.current), []);

  return (
    <div className="relative rounded-2xl border border-line bg-surface p-3 shadow-xs sm:max-w-[27.5rem]">
      <Search className="pointer-events-none absolute left-6 top-1/2 size-4 -translate-y-1/2 text-subtle" />
      <input
        type="search"
        value={q}
        onChange={(event) => {
          setQ(event.target.value);
          clearTimeout(debounce.current);
          const value = event.target.value.trim();
          debounce.current = setTimeout(() => {
            const query = new URLSearchParams(window.location.search);
            query.delete("n");
            if (value) query.set("q", value);
            else query.delete("q");
            startTransition(() => router.replace(query.size > 0 ? `${pathname}?${query}` : pathname, { scroll: false }));
          }, 300);
        }}
        placeholder={label}
        aria-label={label}
        className={`${inputClass} pl-9`}
      />
      {pending && <Loader2 className="absolute right-6 top-1/2 size-4 -translate-y-1/2 animate-spin text-accent-fg" />}
    </div>
  );
}
