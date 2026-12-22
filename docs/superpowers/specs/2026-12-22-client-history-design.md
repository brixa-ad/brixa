# Client history: past deals, "client since", old clients

**Why.** The owner is entering his old clients (2022–2024) before he starts using BRIXA on 2027-01-01. They came in
dated today, so BRIXA counts them as new and treats them as freshly contacted. Many had deals whose listings
were sold long ago and will not be entered. He wants each client card to say when they became a client, whether a
deal was done, and when the preliminary contract and the notary were, so the old clients feed follow-up
(birthdays, name days, anniversaries, a call now and then) and he can see who was a client with a deal and who not.

**Approaches.** A — a "past deal" on the client: a won deal with no listing, with its dates (picked).
B — a few date fields on the client card (one deal per client, no anniversaries, counts nowhere). Rejected.

**Design (A).**
- A past deal is a won deal on the client, no listing: what the client did (bought / sold / rented / let),
  the property in words, preliminary date, notary date (= closed on), price and commission if known (commission
  0 when unknown). New deal columns `client_side` ('buyer' | 'seller', null = buyer as before) and `property_text`.
  Form: "Минала сделка" beside "Нова сделка" on the client page.
- A seller-side past deal moves the client's seller stage to "deal"; a buyer-side one moves the stage to "deal"
  (as any won deal already does).
- The yearly anniversary greeting says "the purchase" for a buyer and "the sale" for a seller (no value-growth
  line for a seller).
- A client at "deal" is no longer dropped from follow-up: a call every 90 days after the last contact
  (90 days from now when there is none). Lost clients stay out. (Owner may adjust; my call.)
- "Client since" (`created_at`) can be set in the client form to a past date. Then the client stops counting as
  new, and the temperature measures silence from that date (from the earlier of assigned and created), so an
  old client with no contact cools to "cold" by itself.
- Import of clients reads "Клиент от", "Рожден ден", "Предварителен", "Нотариус"; a notary date makes a
  past deal. A row whose phone is already a client fills that client's date, birthday and past deal instead of
  being skipped.
- One-time fix: names imported twice ("Име Фамилия Име Фамилия") are halved; the import no longer joins a
  last-name column already inside the name.
- Ships with 082 (source "cold contact") in one database update.

**Left to the builder.** Labels, layout of the form (follow DealForm / ClientForm field classes).
