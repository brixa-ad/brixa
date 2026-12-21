import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { PERSONAL } from "@/lib/personal";

// Sign-in pages, the app icons and manifest (phones fetch these before anyone signs in),
// the service worker, /api/push (called by the database) and the calendar feed (read by
// Google Calendar) — both check their own secret token.
const PUBLIC_PATHS = [
  "/login",
  // what BRIXA is, for a visitor; the terms
  "/welcome",
  "/terms",
  "/privacy",
  "/dpa",
  "/subprocessors",
  "/security",
  "/cookies",
  "/auth",
  "/icon",
  "/apple-icon",
  "/manifest.webmanifest",
  "/sw.js",
  "/api/push",
  // Brix's morning look at the market (called by the database with a job's token)
  "/api/brix/scout",
  // Stripe: payments by card (the database checks its signature)
  "/api/stripe",
  "/api/calendar",
  // shared listings: anyone with the link
  "/p",
  "/api/share",
  // the agency website's visits of a listing
  "/api/site",
  // the owner's report: the owner has the link
  "/r",
  // a market analysis sent to a client
  "/a",
  // a client's search shared with colleagues
  "/s",
  // the open house sign-in (the QR code at the door)
  "/o",
  // the agency's own website
  "/w",
  // checking an academy certificate (the QR code on it)
  "/v",
  // Google Forms send their answers (the form's token is the key)
  "/api/forms",
];

// BRIXA for one broker: nothing to present and nobody to sign up
const CLOSED_PATHS = ["/welcome", "/terms", "/dpa"];

export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet, headers) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options)
          );
          Object.entries(headers).forEach(([key, value]) => response.headers.set(key, value));
        },
      },
    }
  );

  const { data } = await supabase.auth.getClaims();
  const isSignedIn = Boolean(data?.claims);

  const { pathname } = request.nextUrl;
  const isPublic = PUBLIC_PATHS.some((path) => pathname === path || pathname.startsWith(`${path}/`));

  if (PERSONAL && CLOSED_PATHS.includes(pathname)) {
    return redirectKeepingCookies(request, response, isSignedIn ? "/" : "/login");
  }

  if (!isSignedIn && !isPublic) {
    // BRIXA's own address: a visitor sees what BRIXA is
    return redirectKeepingCookies(request, response, pathname === "/" && !PERSONAL ? "/welcome" : "/login");
  }

  if (isSignedIn && pathname === "/login") {
    // A session ended on another device still carries a valid-looking token for up to an hour:
    // ask the server before sending them in, or the app and this page send each other back and forth.
    const { data: checked } = await supabase.auth.getUser();
    if (checked.user) return redirectKeepingCookies(request, response, "/");
    await supabase.auth.signOut({ scope: "local" });
    return response;
  }

  return response;
}

function redirectKeepingCookies(request: NextRequest, response: NextResponse, pathname: string) {
  const url = request.nextUrl.clone();
  url.pathname = pathname;
  url.search = "";

  const redirect = NextResponse.redirect(url);
  response.cookies.getAll().forEach((cookie) => redirect.cookies.set(cookie));

  for (const header of ["cache-control", "expires", "pragma"]) {
    const value = response.headers.get(header);
    if (value) redirect.headers.set(header, value);
  }

  return redirect;
}
