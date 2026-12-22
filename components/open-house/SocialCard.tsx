"use client";

import { useRef, useState } from "react";
import { Check, Copy, Download, Loader2, Share2 } from "lucide-react";
import { useI18n } from "@/components/I18nProvider";
import { buttonClass } from "@/components/ui/form";
import { fmt } from "@/lib/i18n/dictionaries";
import type { Materials } from "@/lib/open-house-materials";
import { BLUE, NAVY, capital } from "./Sheets";

// a transparent pixel, when an image can't be read into the picture
const BLANK = "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7";

/** The square picture for Facebook and Instagram (1080×1080) and the post's text — never the street or the apartment. */
export function SocialCard({ m, fileName }: { m: Materials; fileName: string }) {
  const { t } = useI18n();
  const o = t.openHouses;
  const node = useRef<HTMLDivElement>(null);
  const [busy, setBusy] = useState<"share" | "download" | null>(null);
  const [copied, setCopied] = useState(false);
  const hours = fmt(o.matHours, { from: m.from, to: m.to });
  const photo = m.photos[0];

  const post = [
    `🏠 ${o.flyerBadge.toUpperCase()} · ${m.title}`,
    `📅 ${capital(m.day)}, ${hours}`,
    m.place && `📍 ${m.place}`,
    m.price && `💶 ${m.price}`,
    m.facts.length > 0 && `📐 ${m.facts.join(" · ")}`,
    m.excerpt && `\n${m.excerpt}`,
    m.extras.length > 0 && `\n✨ ${m.extras.join(", ")}`,
    `\n${o.matPostInvite}`,
    m.host.phone && fmt(o.matPostCall, { name: m.host.name, phone: m.host.phone }),
  ]
    .filter(Boolean)
    .join("\n");

  async function image() {
    const { toBlob } = await import("html-to-image");
    const el = node.current!;
    // 1080 px wide whatever the screen: the size Instagram and Facebook take
    const blob = await toBlob(el, { pixelRatio: 1080 / el.offsetWidth, skipFonts: true, imagePlaceholder: BLANK, backgroundColor: NAVY });
    if (!blob) throw new Error("no image");
    return new File([blob], `${fileName}.png`, { type: "image/png" });
  }

  async function run(kind: "share" | "download") {
    setBusy(kind);
    try {
      const file = await image();
      if (kind === "share" && navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], text: post }).catch(() => {});
      } else {
        const url = URL.createObjectURL(file);
        const a = document.createElement("a");
        a.href = url;
        a.download = file.name;
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 5000);
      }
    } catch (error) {
      console.error("Making the open-house picture failed:", error);
      window.alert(t.errors.generic);
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="mx-auto w-full max-w-[540px] space-y-4">
      <div
        ref={node}
        className="relative aspect-square w-full overflow-hidden rounded-2xl [container-type:inline-size]"
        style={{ background: `radial-gradient(60% 50% at 100% 0%, rgba(37,99,255,0.55), transparent 70%), ${NAVY}`, color: "#fff" }}
      >
        {photo && <img src={photo} crossOrigin="anonymous" alt="" className="absolute inset-0 h-full w-full object-cover" />}
        {photo && (
          <div className="absolute inset-0" style={{ background: "linear-gradient(to top, rgba(4,9,21,0.94) 0%, rgba(4,9,21,0.6) 40%, rgba(4,9,21,0) 66%)" }} />
        )}
        <div className="absolute inset-x-0 top-0 flex items-start justify-between" style={{ padding: "5cqw", gap: "3cqw" }}>
          <span style={{ background: BLUE, borderRadius: "99px", padding: "1.4cqw 3.4cqw", fontSize: "3.6cqw", fontWeight: 800, letterSpacing: "0.05em", textTransform: "uppercase" }}>
            {o.flyerBadge}
          </span>
          {m.agency.logoUrl && (
            <img src={m.agency.logoUrl} crossOrigin="anonymous" alt="" style={{ height: "8cqw", maxWidth: "36cqw", objectFit: "contain", background: "#fff", borderRadius: "1.5cqw", padding: "0.8cqw" }} />
          )}
        </div>
        <div className="absolute inset-x-0 bottom-0" style={{ padding: "5cqw" }}>
          <p style={{ fontSize: "4.6cqw", fontWeight: 800, color: "#9cc0ff" }}>
            {capital(m.day)} · {hours}
          </p>
          <p className="line-clamp-2" style={{ marginTop: "0.8cqw", fontSize: "6.6cqw", fontWeight: 900, lineHeight: 1.1 }}>
            {m.title}
          </p>
          {m.place && <p style={{ marginTop: "0.8cqw", fontSize: "3.6cqw", opacity: 0.85 }}>{m.place}</p>}
          {(m.price || m.facts.length > 0) && (
            <div className="flex flex-wrap items-baseline justify-between" style={{ marginTop: "2cqw", gap: "1cqw 3cqw" }}>
              {m.price && <span style={{ fontSize: "6.4cqw", fontWeight: 900 }}>{m.price}</span>}
              {m.facts.length > 0 && <span style={{ fontSize: "3.4cqw", opacity: 0.9 }}>{m.facts.join(" · ")}</span>}
            </div>
          )}
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={() => run("share")} disabled={busy !== null} className={`${buttonClass.primary} sm:hidden`}>
          {busy === "share" ? <Loader2 className="size-4 animate-spin" /> : <Share2 className="size-4" />}
          {o.matShare}
        </button>
        <button type="button" onClick={() => run("download")} disabled={busy !== null} className={buttonClass.secondary}>
          {busy === "download" ? <Loader2 className="size-4 animate-spin" /> : <Download className="size-4" />}
          {o.matDownload}
        </button>
      </div>

      <div className="space-y-2">
        <p className="text-sm font-semibold">{o.matPostTitle}</p>
        <textarea readOnly value={post} rows={Math.min(14, post.split("\n").length + 2)} className="w-full rounded-xl border border-line bg-surface p-3 text-sm" onFocus={(e) => e.currentTarget.select()} />
        <button
          type="button"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(post);
              setCopied(true);
              setTimeout(() => setCopied(false), 2500);
            } catch {}
          }}
          className={buttonClass.secondary}
        >
          {copied ? <Check className="size-4" /> : <Copy className="size-4" />}
          {copied ? o.matCopied : o.matCopy}
        </button>
      </div>
    </div>
  );
}
