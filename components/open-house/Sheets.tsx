import type { ReactNode } from "react";
import { ArrowRight, CalendarDays, Check, Mail, MapPin, Phone, Scissors } from "lucide-react";
import { fmt, type Dictionary } from "@/lib/i18n/dictionaries";
import type { Materials } from "@/lib/open-house-materials";

// fixed colours (not the app's theme): the paper looks the same in dark mode
export const NAVY = "#0b1a3a";
export const BLUE = "#2563eb";
const SOFT = "#eaf1ff";
const INK = "#0b1530";
const MUTED = "#5b6785";

type Props = { m: Materials; t: Dictionary };

export const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** One A4 sheet: drawn in container units (cqw), so the preview on the screen and the paper match. */
function Sheet({ children }: { children: ReactNode }) {
  return (
    <div className="oh-sheet mx-auto w-full max-w-[640px] shadow-lg ring-1 ring-black/5 print:max-w-none print:shadow-none print:ring-0">
      <div className="relative aspect-[210/297] w-full overflow-hidden bg-white [container-type:inline-size] [print-color-adjust:exact]" style={{ color: INK }}>
        {children}
      </div>
    </div>
  );
}

function Logo({ m, height, light = false }: { m: Materials; height: string; light?: boolean }) {
  return m.agency.logoUrl ? (
    <img src={m.agency.logoUrl} alt={m.agency.name} style={{ height, maxWidth: "42cqw", objectFit: "contain", background: "#fff", borderRadius: "1cqw", padding: "0.6cqw" }} />
  ) : (
    <span style={{ fontSize: "3.4cqw", fontWeight: 800, color: light ? "#fff" : INK }}>{m.agency.name}</span>
  );
}

function Qr({ m, size }: { m: Materials; size: string }) {
  return (
    <div
      className="shrink-0 bg-white [&_svg]:block [&_svg]:h-auto [&_svg]:w-full"
      style={{ width: size, padding: "0.5cqw" }}
      dangerouslySetInnerHTML={{ __html: m.qr }}
    />
  );
}

/** For the building's entrance: few, very big words to read from a distance, and where to go. */
export function EntranceSign({ m, t }: Props) {
  const o = t.openHouses;
  return (
    <Sheet>
      <div className="flex h-full flex-col">
        <header className="flex items-center justify-between" style={{ background: NAVY, color: "#fff", padding: "2.8cqw 5cqw", gap: "3cqw" }}>
          <Logo m={m} height="7cqw" light />
          {m.host.phone && <span style={{ fontSize: "4.4cqw", fontWeight: 800, whiteSpace: "nowrap" }}>{m.host.phone}</span>}
        </header>

        <div className="flex min-h-0 flex-1 flex-col items-center text-center" style={{ padding: "3.5cqw 6cqw 0" }}>
          <p style={{ fontSize: "13cqw", fontWeight: 900, lineHeight: 0.92, letterSpacing: "-0.02em", color: BLUE, textTransform: "uppercase" }}>
            {o.flyerBadge}
          </p>
          {m.kindLine && <p style={{ marginTop: "2.2cqw", fontSize: "4.6cqw", fontWeight: 700 }}>{capital(m.kindLine)}</p>}

          <div style={{ marginTop: "3cqw", background: NAVY, color: "#fff", borderRadius: "3cqw", padding: "2.4cqw 7cqw" }}>
            <p style={{ fontSize: "5cqw", fontWeight: 700 }}>{capital(m.day)}</p>
            <p style={{ fontSize: "8.5cqw", fontWeight: 900, lineHeight: 1.05 }}>{fmt(o.matHours, { from: m.from, to: m.to })}</p>
          </div>

          {m.photos[0] ? (
            <img src={m.photos[0]} alt="" className="min-h-0 w-full flex-1 object-cover" style={{ marginTop: "3cqw", borderRadius: "2.5cqw" }} />
          ) : (
            <div className="flex-1" />
          )}

          <p className="flex items-center justify-center" style={{ marginTop: "3cqw", gap: "2.5cqw", fontSize: "5.6cqw", fontWeight: 900 }}>
            <span>{m.where || o.matWelcome}</span>
            <ArrowRight style={{ width: "8cqw", height: "8cqw", color: BLUE, flexShrink: 0 }} strokeWidth={3} />
          </p>
          <p style={{ marginTop: "0.8cqw", fontSize: "3.3cqw", color: MUTED }}>{o.matFreeEntry}</p>
        </div>

        <footer className="flex items-center" style={{ gap: "4cqw", padding: "3cqw 6cqw 4.5cqw", marginTop: "3cqw", borderTop: "0.35cqw solid #e3e8f2" }}>
          <Qr m={m} size="22cqw" />
          <div className="min-w-0">
            <p style={{ fontSize: "4cqw", fontWeight: 800, color: BLUE }}>{o.matScanSign}</p>
            <p style={{ marginTop: "1.2cqw", fontSize: "4.2cqw", fontWeight: 800 }}>{m.host.name}</p>
            {m.host.phone && <p style={{ fontSize: "5.6cqw", fontWeight: 900 }}>{m.host.phone}</p>}
          </div>
        </footer>
      </div>
    </Sheet>
  );
}

/** For inside the home and to hand out: the photos, everything about it, who to call, the QR code. */
export function Flyer({ m, t }: Props) {
  const o = t.openHouses;
  const thumbs = m.photos.slice(1, 4);
  // the facts, then the details as plain values ("Тухла", "ТЕЦ") — only the exposure needs its label
  const chips = [...m.facts, ...m.details.map((d) => (d.label === t.form.exposure ? `${d.label}: ${d.value}` : d.value))];
  return (
    <Sheet>
      <div className="flex h-full flex-col" style={{ padding: "4.5cqw 5cqw" }}>
        <header className="flex items-center justify-between" style={{ gap: "3cqw" }}>
          <Logo m={m} height="6cqw" />
          <span style={{ background: BLUE, color: "#fff", borderRadius: "99px", padding: "1cqw 2.8cqw", fontSize: "2.6cqw", fontWeight: 800, letterSpacing: "0.06em", textTransform: "uppercase" }}>
            {o.flyerBadge}
          </span>
        </header>

        {m.photos[0] && (
          <div className="grid" style={{ marginTop: "3cqw", height: "31cqw", gridTemplateColumns: thumbs.length > 0 ? "2fr 1fr" : "1fr", gap: "1.5cqw" }}>
            <img src={m.photos[0]} alt="" className="h-full min-h-0 w-full object-cover" style={{ borderRadius: "2cqw" }} />
            {thumbs.length > 0 && (
              <div className="grid min-h-0" style={{ gridTemplateRows: `repeat(${thumbs.length}, 1fr)`, gap: "1.5cqw" }}>
                {thumbs.map((src) => (
                  <img key={src} src={src} alt="" className="h-full min-h-0 w-full object-cover" style={{ borderRadius: "1.5cqw" }} />
                ))}
              </div>
            )}
          </div>
        )}

        <p className="flex items-center" style={{ marginTop: "2.6cqw", gap: "2cqw", background: SOFT, color: BLUE, borderRadius: "2cqw", padding: "1.4cqw 3cqw", fontSize: "3.4cqw", fontWeight: 800 }}>
          <CalendarDays style={{ width: "4.5cqw", height: "4.5cqw", flexShrink: 0 }} />
          {capital(m.day)} · {fmt(o.matHours, { from: m.from, to: m.to })}
        </p>

        <div className="flex items-end justify-between" style={{ marginTop: "2.6cqw", gap: "3cqw" }}>
          <div className="min-w-0">
            {m.kindLine && <p style={{ fontSize: "2.4cqw", fontWeight: 600, color: MUTED }}>{capital(m.kindLine)}</p>}
            <h1 className="line-clamp-2" style={{ fontSize: "4.6cqw", fontWeight: 800, lineHeight: 1.1 }}>{m.title}</h1>
            {m.place && (
              <p className="flex items-center" style={{ marginTop: "0.8cqw", gap: "1cqw", fontSize: "2.6cqw", color: MUTED }}>
                <MapPin style={{ width: "2.8cqw", height: "2.8cqw", color: BLUE, flexShrink: 0 }} />
                {m.place}
              </p>
            )}
          </div>
          {m.price && <p style={{ fontSize: "5.6cqw", fontWeight: 900, whiteSpace: "nowrap" }}>{m.price}</p>}
        </div>

        {chips.length > 0 && (
          <div className="flex flex-wrap" style={{ marginTop: "1.8cqw", gap: "1.2cqw" }}>
            {chips.map((fact) => (
              <span key={fact} style={{ background: "#f1f4f9", borderRadius: "99px", padding: "0.6cqw 1.8cqw", fontSize: "2.5cqw", fontWeight: 700 }}>
                {fact}
              </span>
            ))}
          </div>
        )}

        <div className="min-h-0 flex-1 overflow-hidden" style={{ marginTop: "2.4cqw", fontSize: "2.4cqw", lineHeight: 1.45 }}>
          {m.extras.length > 0 && (
            <p>
              {m.extras.map((extra) => (
                <span key={extra} className="inline-flex items-center" style={{ marginRight: "2.4cqw", gap: "0.6cqw", whiteSpace: "nowrap" }}>
                  <Check style={{ width: "2.6cqw", height: "2.6cqw", color: BLUE }} strokeWidth={3} />
                  {extra}
                </span>
              ))}
            </p>
          )}
          {m.excerpt && (
            <p className="line-clamp-3" style={{ marginTop: "1.2cqw", fontSize: "2.5cqw" }}>
              {m.excerpt}
            </p>
          )}
        </div>

        <footer className="flex items-center" style={{ marginTop: "2cqw", paddingTop: "2.2cqw", gap: "3cqw", borderTop: "0.3cqw solid #e3e8f2" }}>
          {m.host.avatarUrl && <img src={m.host.avatarUrl} alt="" className="shrink-0 rounded-full object-cover" style={{ width: "10cqw", height: "10cqw" }} />}
          <div className="min-w-0 flex-1">
            <p style={{ fontSize: "3.5cqw", fontWeight: 800 }}>{m.host.name}</p>
            {m.host.title && <p style={{ fontSize: "2.3cqw", color: MUTED }}>{m.host.title}</p>}
            {m.host.phone && (
              <p className="flex items-center" style={{ marginTop: "0.8cqw", gap: "1cqw", fontSize: "3.2cqw", fontWeight: 800 }}>
                <Phone style={{ width: "3cqw", height: "3cqw", color: BLUE }} />
                {m.host.phone}
              </p>
            )}
            {m.host.email && (
              <p className="flex items-center" style={{ gap: "1cqw", fontSize: "2.3cqw", color: MUTED }}>
                <Mail style={{ width: "2.5cqw", height: "2.5cqw", color: BLUE }} />
                {m.host.email}
              </p>
            )}
          </div>
          <div className="shrink-0 text-center" style={{ width: "15cqw" }}>
            <Qr m={m} size="15cqw" />
            <p style={{ marginTop: "0.6cqw", fontSize: "1.8cqw", color: MUTED, lineHeight: 1.2 }}>{o.flyerScan}</p>
          </div>
        </footer>
      </div>
    </Sheet>
  );
}

function Invitation({ m, t }: Props) {
  const o = t.openHouses;
  const text = fmt(o.matNeighborsText, { day: m.day, from: m.from, to: m.to, what: (m.kind || m.title).toLowerCase(), where: m.where ? `, ${m.where}` : "" });
  return (
    <div className="grid min-h-0 flex-1" style={{ gridTemplateColumns: "1fr 30cqw", gap: "4cqw", padding: "4.5cqw 5cqw" }}>
      <div className="flex min-w-0 flex-col">
        <p style={{ fontSize: "5.8cqw", fontWeight: 900, color: BLUE, lineHeight: 1.1 }}>{o.matNeighborsHello}</p>
        <p style={{ marginTop: "2cqw", fontSize: "2.7cqw", lineHeight: 1.4 }}>{text}</p>
        <p style={{ marginTop: "1.6cqw", fontSize: "2.4cqw", lineHeight: 1.4, color: MUTED }}>{o.matNeighborsBring}</p>
        <p style={{ marginTop: "2cqw", background: SOFT, borderRadius: "1.5cqw", padding: "1.4cqw 2.2cqw", fontSize: "2.3cqw", fontWeight: 600, lineHeight: 1.35 }}>{o.flyerCta}</p>
        <div className="mt-auto" style={{ paddingTop: "1.6cqw" }}>
          <p style={{ fontSize: "3cqw", fontWeight: 800 }}>{m.host.name}</p>
          {m.host.phone && <p style={{ fontSize: "3.8cqw", fontWeight: 900 }}>{m.host.phone}</p>}
        </div>
      </div>
      <div className="flex min-h-0 flex-col items-center">
        <Logo m={m} height="4.5cqw" />
        {m.photos[0] && <img src={m.photos[0]} alt="" className="w-full object-cover" style={{ marginTop: "2cqw", height: "26cqw", borderRadius: "2cqw" }} />}
        <div className="mt-auto flex flex-col items-center" style={{ paddingTop: "2cqw" }}>
          <Qr m={m} size="19cqw" />
          <p className="text-center" style={{ marginTop: "0.6cqw", fontSize: "1.9cqw", color: MUTED, lineHeight: 1.2 }}>{o.matScanSign}</p>
        </div>
      </div>
    </div>
  );
}

/** Two A5 invitations on one A4 sheet, for the building's mailboxes — cut along the line. */
export function NeighborsInvite(props: Props) {
  return (
    <Sheet>
      <div className="flex h-full flex-col">
        <Invitation {...props} />
        <div className="relative shrink-0" style={{ borderTop: "0.3cqw dashed #9aa6c0" }}>
          <Scissors className="absolute bg-white" style={{ left: "4cqw", top: "-1.8cqw", width: "3.6cqw", height: "3.6cqw", color: "#9aa6c0", padding: "0 0.6cqw" }} />
        </div>
        <Invitation {...props} />
      </div>
    </Sheet>
  );
}
