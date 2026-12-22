# Seller stages — design (approved 2026-12-22)

## Why
Every client has one stage list, made for buyers (contact → viewing → negotiation → deposit → deal). A seller's road is
different: meeting at the property, valuation, contract, exclusive contract, the listing, viewings with buyers, offer,
deposit, preliminary contract, deal. The owner asked for the sellers' stages, "all of them".

## What (the list the owner approved, in order)
new_contact Нов контакт · called Обадих се · meeting Среща при имота · valuation Оценка представена · signed Подписан договор ·
exclusive Ексклузивен договор · listed Възложен имот · viewings Огледи с купувачи · offer Оферта / преговори ·
deposit Депозит · preliminary Предварителен договор · deal Сделка · lost Отпаднал / оттегли имота.
Sellers and landlords (OFFERING_TYPES) get it; a client who both buys and sells shows both lists, "Купувач" and "Продавач".

## Approaches
1. **A second column `clients.seller_stage`, and the old `stage` stays the working stage** (chosen). For a client who only
   sells, `stage` follows the seller stage by a fixed table (meeting/valuation → presentation, signed…viewings → viewing,
   offer → negotiation, deposit/preliminary → deposit, deal, lost), so follow-ups, call reasons, temperature, programs,
   matching and counts — all of which read `stage` in many database functions — keep working untouched.
2. Seller codes in the same `stage` column — one stage for a client who is both; the buyer deal trigger and every
   function listing stages would need changing.
3. Teaching every database function about seller stages — a dozen large functions rewritten; most risk for the same result.

## Moves by themselves (never backwards; `lost` is left by a new move)
- A listing whose owner is the client, active or reserved → `listed`.
- A deal on the client's listing: viewing → `viewings`, offer → `offer`, deposit → `deposit`, preliminary/notary →
  `preliminary`, won → `deal`; a lost deal moves nothing.
- "Exclusive contract" is set by hand: an entered listing is already `listed`, which comes after it.

## Not doing
Brix (AI) tools keep the buyer stage only; a listing withdrawn or sold by another agency does not set `lost` by itself;
"sold by us" through the delete-listing dialog does not set `deal` (a won deal does).
