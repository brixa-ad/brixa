/**
 * BRIXA for one broker only (since 21.12.2026): no sign-up, no landing page, no packages and no
 * other agencies; the texts speak to one broker (lib/i18n/personal.ts). What was made for agencies
 * is still in the code — `false` brings it back (and "Allow new users to sign up" in Supabase).
 */
export const PERSONAL: boolean = true;

/** The day the broker started using BRIXA for real (1 January 2027): what an hour is worth counts from it, not from the setting-up before. */
export const STARTED_ON = PERSONAL ? "2027-01-01" : "0000-01-01";
