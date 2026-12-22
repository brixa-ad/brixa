# Client history Implementation Plan

**Goal:** past deals on a client, a settable "client since", follow-up for deal clients, import columns.
**Spec:** docs/superpowers/specs/2026-12-22-client-history-design.md

1. Migration 083 (and schema.sql block): deals.client_side, deals.property_text; compute_follow_up (deal → 90 days);
   compute_client_temperature (quiet from least(assigned, created)); clients_temperature trigger also on created_at;
   deals_bump_seller_stage (seller-side won → client 'deal'); create_greeting_tasks (side-aware wording);
   import_clients (since, birthday, past deal, fill an existing client by phone, `updated` count);
   halve doubled names; recompute follow-up of deal clients. Test: PGlite `client-history-test.mjs`.
2. App: `savePastDeal` action + `/deals/past?client=` page + link on the client page; DealCard title falls back to
   property_text; lib/deals select gains client_side, property_text.
3. App: ClientForm "Клиент от" (date ≤ today) → saveClient sets created_at for a past date; edit page passes it.
4. Import: FIELDS.clients gains since, birthday, preliminary, notary; wizard rows carry them; name join guard;
   result shows "updated".
5. tsc, eslint, build; run 082+083 in Supabase (owner's yes); push; live check.
