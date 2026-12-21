"use client"; // Error boundaries must be Client Components

import { unstable_isUnrecognizedActionError as isUnrecognizedAction } from "next/navigation";
import { useEffect } from "react";
import { AlertTriangle, RotateCcw } from "lucide-react";
import { useI18n } from "@/components/I18nProvider";
import { buttonClass } from "@/components/ui/form";

/** The page is from an older version: what it asks for is no longer there, and only opening it anew helps. */
const isOldPage = (error: Error) => error.name === "ChunkLoadError" || isUnrecognizedAction(error);

export default function AppError({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  const { t } = useI18n();
  const old = isOldPage(error);

  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="mx-auto max-w-md py-20 text-center">
      <span className="mx-auto grid size-12 place-items-center rounded-full bg-danger/10 text-danger">
        <AlertTriangle className="size-6" />
      </span>
      <h1 className="mt-4 text-xl font-bold tracking-tight">{old ? t.version.oldPage : t.errors.pageTitle}</h1>
      <p className="mt-2 text-sm text-muted">{old ? t.version.oldPageHint : t.errors.pageHint}</p>
      {error.digest && <p className="mt-2 font-mono text-xs text-subtle">#{error.digest}</p>}
      <button type="button" onClick={() => (old ? window.location.reload() : retry())} className={`${buttonClass.primary} mt-6`}>
        <RotateCcw className="size-4" />
        {old ? t.version.refresh : t.common.retry}
      </button>
    </div>
  );
}
