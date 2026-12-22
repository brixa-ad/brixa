# Open-house marketing materials — design

**Asked (the owner, 2026-12-22):** when an open house is made in BRIXA, BRIXA should prepare the
advertising for it by itself from what it knows about the listing (photos, text, everything):
professional, print-ready, with a QR code, in several models — e.g. one for the building's
entrance, one for the apartment. He approved the set of four below ("Да, прави и четирите").

## What gets built

The open house's existing "Флаер" page (`/open-houses/[id]/flyer`) becomes **"Рекламни
материали"** with four materials, one shown at a time (`?m=`), each printed on its own:

1. **Entrance sign** (`m=entrance`, A4 portrait): very few, very big words to read from a
   distance — "ОТВОРЕНИ ВРАТИ", the day and hours, what is shown (subtype · sale/rent), floor and
   apartment with an arrow, the cover photo, a large QR code, the broker's name and phone.
2. **Flyer in the apartment** (`m=flyer`, default, A4 portrait): the cover and up to three more
   photos, title, place, price, the facts (area, rooms, bedrooms, floor, construction, condition,
   heating, furnishing, exposure), up to eight extras, a cut of the description, the day and
   hours, the broker's card and the QR code.
3. **Invitation for the neighbours** (`m=neighbors`, two A5 on one A4, a dashed cut line):
   "Здравейте, съседи!", an invitation to come and to bring someone who'd like to live there,
   a small photo, the free-valuation offer, the broker's phone and the QR code.
4. **Picture for Facebook / Instagram** (`m=social`, 1080×1080 PNG): the cover photo full-bleed
   with the day and hours, title, place (neighbourhood and town, never the address), price and
   facts; "Изтегли" / "Сподели" buttons (as the anniversary card) and a ready post text with
   "Копирай текста".

The QR code everywhere is the open house's sign-in page (`/o/<token>`): visitors leave their
details and become the broker's clients, as today.

## Constraints and calls

- **Texts come from the listing only.** BRIXA's AI has no key yet (paid services are left for
  the end), so nothing is written by AI; the description is cut at a sentence end. No invented
  claims. (My call.)
- **Print:** each sheet is drawn in container units (`cqw`) so the screen preview and paper match;
  `@page { size: A4; margin: 0 }` is set only on this page; colours print (`print-color-adjust`).
- **Colours:** fixed brand navy/blue, not the app theme, so dark mode doesn't change the paper;
  the agency logo when there is one, else its name. (My call.)
- **Image:** `html-to-image` (already used by the anniversary card), photos with
  `crossOrigin="anonymous"`.
- **Privacy:** the entrance sign and the neighbours' invitation may show floor/apartment (they are
  at or in the building); the social picture and post never show the street, number or apartment.

## Approaches considered

- **One page, a tab per material (picked):** one route, one data load, the print button prints the
  shown one; smallest change to what exists.
- Separate routes per material: four copies of the loading code, no gain.
- Server-made PDFs/PNGs (`next/og`): needs a Cyrillic font file bundled and a second layout
  system; the browser's print-to-PDF already gives a PDF.

## Not doing

AI-written texts, editing the materials by hand, A3 sizes, door hangers, sending to print shops.
