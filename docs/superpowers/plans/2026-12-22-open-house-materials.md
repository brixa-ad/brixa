# Open-house marketing materials Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Turn the open house's flyer page into four ready-to-print/post materials made from the listing.

**Architecture:** `lib/open-house-materials.ts` assembles one plain `Materials` object from the open
house, the listing (`getProperty`), its photos, the agency and the QR code; four presentational
components draw it; the page shows the one picked by `?m=`.

**Tech Stack:** Next.js 16 (async `params`/`searchParams`), React 19, Tailwind 4, `html-to-image`.

**Spec:** `docs/superpowers/specs/2026-12-22-open-house-materials-design.md`

## Global Constraints

- Texts only from the listing; no AI. Every text in `lib/i18n/dictionaries.ts`, bg and en.
- Sheets drawn in `cqw`; A4 `@page { size: A4; margin: 0 }` only on this page; colours print.
- The social picture and post never carry street, number, block, entrance or apartment.
- QR → `${origin}/o/${house.token}` (the existing sign-in page).

## Review Focus

- A listing with no photos → every material still lays out (no empty frames).
- No floor/apartment/block → the entrance sign says "Заповядайте!" instead of an empty line.
- A very long title or description → clipped inside the sheet, never a second printed page.
- No price (rent or not set) → the price line disappears, nothing shows "null".
- The phone (343 px wide) → previews scale down, the picture downloads at 1080×1080.

---

### Task 1: The data and the page

**Files:** Create `lib/open-house-materials.ts`; modify `app/(app)/open-houses/[id]/flyer/page.tsx`,
`lib/i18n/dictionaries.ts` (bg + en `openHouses`); test `C:\Users\donch\CRM\brixa-sqltest\excerpt-check.mjs`.

**Produces:** `type Materials` (agency, photos ≤ 4 signed URLs, title, kindLine, place, where, price,
facts, details, extras, excerpt, day, from, to, host, qr, signUrl); `loadMaterials(id: string): Promise<Materials | null>`;
`excerpt(text: string | null, max: number): string | null`; `MATERIALS = ["entrance","flyer","neighbors","social"] as const`.

- [ ] `excerpt` self-check (node, asserts): short text unchanged; long text cut at the last sentence end
  past half of `max`; with no sentence end, cut at a space with "…"; whitespace collapsed; `null`/blank → `null`.
- [ ] Page: tabs (links to `?m=`), hint line, print button except on `social`, the print `<style>`; unknown `m` → `flyer`.
- [ ] Rename the "Флаер" button and title to "Рекламни материали".

### Task 2: Entrance sign, flyer, neighbours' invitation

**Files:** Create `components/open-house/Sheets.tsx` (`EntranceSign`, `Flyer`, `NeighborsInvite`, each `({ m, t })`).

- [ ] Each fills one A4 sheet (`aspect-[210/297]`, `[container-type:inline-size]`); neighbours = two A5 halves with a dashed cut line.
- [ ] Review Focus cases 1–4 checked in the local preview with a fixture listing (photos and no photos).

### Task 3: Social picture and post text

**Files:** Create `components/open-house/SocialCard.tsx` (client; `({ m })`).

- [ ] Square card, download at `pixelRatio = 1080 / width`, share on phones, post text + "Копирай текста".
- [ ] Downloaded PNG is 1080×1080 (checked in the preview).

### Task 4: Ship

- [ ] `npm run build`, `tsc --noEmit`, eslint on the changed files; push to main; Vercel status "completed".
