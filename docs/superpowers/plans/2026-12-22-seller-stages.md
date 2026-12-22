# Seller stages Implementation Plan

**Goal:** sellers and landlords get their own stage list, moved forward by their listings and deals.
**Architecture:** `clients.seller_stage` + triggers (migration 081); the old `stage` follows it for offering-only clients.
**Spec:** docs/superpowers/specs/2026-12-22-seller-stages-design.md

## Global Constraints
- Codes and order exactly as the spec's list; labels bg/en in `t.options.sellerStage`.
- Every UPDATE has a WHERE (Supabase safeupdate). Migration safe to run again.
- Helper functions that change data are not callable by users (execute revoked); triggers are security definer.

## Review Focus
1. Client both buyer and seller: buyer stage untouched by the seller triggers and by the seller picker.
2. Offering-only client moved to `deal`/`lost`: `stage` becomes deal/lost, so follow-ups stop (guard trigger recomputes).
3. Forward only: a `deal` seller is not moved back by a new viewing; a `lost` one is revived by a new listing.
4. A deal on a listing with no owner, or with no listing, does nothing.
5. Existing sellers get a seller stage from their old stage and their listings/deals when the migration runs.

### Task 1: Database (081_seller_stages.sql) + PGlite test
- Column with check; `seller_stage_of_stage(text)`, `stage_of_seller_stage(text)`, `is_offering_only(text[])`,
  `bump_seller_stage(uuid, text)` (revoked); BEFORE trigger fills a missing seller stage for offering types;
  AFTER trigger copies the working stage for offering-only clients via a real UPDATE (fires the follow-up and
  temperature triggers); AFTER triggers on properties and deals call the bump; backfill.
- Test `C:\Users\donch\CRM\brixa-sqltest\seller-stages-test.mjs`: the five Review Focus lines plus the property and
  each deal stage mapping.

### Task 2: App
- `lib/options.ts` SELLER_STAGES; dictionaries; `setClientSellerStage` action.
- `ClientStageSelect`: seller select for offering clients, both with labels for buyer+seller.
- `ClientForm` + validation + save: seller stage field when offering.
- Client list: label by the right list; filter has a "Продавач" group (`stage=s:<code>`).
- Check: tsc, eslint, build; local preview of the client page, form and list.
