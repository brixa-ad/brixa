"use client";

import { useEffect, useState } from "react";
import { RotateCcw, Sparkles } from "lucide-react";
import { useI18n } from "./I18nProvider";

/** How often an open page asks, and the least time between two questions. */
const EVERY_MS = 5 * 60_000;
const AT_LEAST_MS = 30_000;

/** A page left open while a new version of BRIXA was published says so, on coming back to it or while it's looked at. */
export function NewVersion({ version }: { version: string }) {
  const { t } = useI18n();
  const [newer, setNewer] = useState(false);

  useEffect(() => {
    if (newer) return;
    let asked = Date.now();
    const ask = async () => {
      if (document.visibilityState !== "visible" || Date.now() - asked < AT_LEAST_MS) return;
      asked = Date.now();
      try {
        const answer = await fetch("/api/version", { cache: "no-store" });
        // signed out meanwhile: the answer is the sign-in page
        if (!answer.ok || answer.redirected) return;
        const published = (await answer.json()).version;
        if (published && published !== version) setNewer(true);
      } catch {
        // no connection: asked again later
      }
    };
    const timer = setInterval(ask, EVERY_MS);
    document.addEventListener("visibilitychange", ask);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", ask);
    };
  }, [newer, version]);

  if (!newer) return null;
  return (
    <div role="status" className="sticky top-[calc(4rem+env(safe-area-inset-top))] z-20 border-b border-line bg-accent-soft print:hidden">
      <div className="mx-auto flex max-w-7xl items-center gap-3 px-4 py-2 text-sm sm:px-6">
        <Sparkles className="size-4 shrink-0 text-accent-fg" />
        <p className="min-w-0 flex-1 leading-snug">
          <span className="font-semibold">{t.version.newer}</span> <span className="text-fg-2">{t.version.saveFirst}</span>
        </p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-lg bg-accent px-3 font-semibold text-on-accent transition hover:bg-accent-hover"
        >
          <RotateCcw className="size-3.5" />
          {t.version.refresh}
        </button>
      </div>
    </div>
  );
}
