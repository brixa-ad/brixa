import Link from "next/link";
import { Suspense } from "react";
import { Bell, LogOut } from "lucide-react";
import { Avatar } from "@/components/Avatar";
import { BottomNav } from "@/components/BottomNav";
import { LanguageToggle } from "@/components/LanguageToggle";
import { Logo } from "@/components/Logo";
import { NavLinks } from "@/components/NavLinks";
import { NewVersion } from "@/components/NewVersion";
import { PasskeyPrompt } from "@/components/passkey/PasskeyPrompt";
import { ServiceWorker } from "@/components/push/ServiceWorker";
import { PendingLogo } from "@/components/settings/PendingLogo";
import { SideMenu } from "@/components/SideMenu";
import { ThemeToggle } from "@/components/ThemeToggle";
import { DictationProvider } from "@/components/ui/Dictate";
import { getI18n } from "@/lib/i18n/server";
import { bottomNavFor, menuFor } from "@/lib/nav";
import { SectionTabs } from "@/components/SectionTabs";
import { SubscriptionView } from "@/components/subscription/SubscriptionView";
import { LEGAL_VERSION, legalDate } from "@/lib/legal";
import { TermsBanner } from "@/components/legal/TermsBanner";
import { PaymentFailedBanner, TrialBanner } from "@/components/subscription/TrialBanner";
import { ChatButton } from "@/components/chat/ChatButton";
import { PERSONAL } from "@/lib/personal";
import { getSession } from "@/lib/session";
import { createClient } from "@/lib/supabase/server";
import { getTheme } from "@/lib/theme-server";
import { VERSION } from "@/lib/version";
import { signOut } from "../login/actions";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const [session, { t, lang }, theme] = await Promise.all([getSession(), getI18n(), getTheme()]);

  if (!session) {
    return (
      <main className="mx-auto max-w-md px-4 py-24 text-center">
        <p className="text-fg-2">{t.errors.noOrg}</p>
        <form action={signOut} className="mt-6">
          <button className="text-sm font-semibold text-accent-fg">{t.common.signOut}</button>
        </form>
      </main>
    );
  }

  const displayName = session.fullName || session.email;
  // the trial is over and nothing is paid: the data stays, the work waits (BRIXA itself is never locked)
  const sub = session.subscription;
  const locked = sub.status === "expired" && !session.platformAdmin;
  // the owner sees the days left of the trial, and the last week of a paid time
  const daysLeft =
    !PERSONAL && session.isOwner && (sub.status === "trial" || (sub.status === "active" && !sub.autoRenew && (sub.daysLeft ?? 99) <= 7)) ? sub.daysLeft : null;
  const brixOn = Boolean(process.env.ANTHROPIC_API_KEY);
  // the eight sections (and their pages) this person may open
  const menu = menuFor(session.isManager, brixOn, session.solo);
  const supabase = await createClient();
  const { count: unread } = await supabase
    .from("notifications")
    .select("id", { count: "exact", head: true })
    .eq("recipient_id", session.userId)
    .neq("type", "chat_message")
    .is("read_at", null);
  const { data: chatUnread } = session.solo ? { data: 0 } : await supabase.rpc("chat_unread");
  // under the name: the agency and the role; working alone the agency is their own name
  const place = session.solo ? t.auth.accountSolo : `${session.organizationName} · ${t.roles[session.role]}`;

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-30 border-b border-line bg-canvas/75 pt-[env(safe-area-inset-top)] backdrop-blur print:hidden">
        <div className="mx-auto flex h-16 max-w-7xl items-center gap-3 px-4 sm:gap-4 sm:px-6 xl:gap-6">
          <SideMenu
            sections={menu}
            name={displayName}
            subtitle={place}
            avatarPath={session.avatarPath}
            unread={unread ?? 0}
            platformAdmin={session.platformAdmin && !PERSONAL}
          />
          <Link href="/" className="shrink-0">
            <Logo />
          </Link>

          {/* Phones use the bottom tab bar instead. Never wider than the room left: the page must not scroll sideways. */}
          <div className="hidden min-w-0 overflow-hidden md:block">
            <NavLinks sections={menu.filter((m) => ["home", "day", "phonebook", "clients", "properties", "deals", "insights"].includes(m.key))} />
          </div>

          <div className="ml-auto flex shrink-0 items-center gap-2 sm:gap-3 md:gap-2 xl:gap-3">
            {!session.solo && <ChatButton initial={typeof chatUnread === "number" ? chatUnread : 0} />}
            <Link
              href="/notifications"
              title={t.nav.notifications}
              aria-label={t.nav.notifications}
              className="relative grid size-9 place-items-center rounded-lg border border-line bg-surface text-muted transition hover:bg-raised hover:text-fg"
            >
              <Bell className="size-4" />
              {(unread ?? 0) > 0 && (
                <span className="absolute -right-1 -top-1 grid min-w-4.5 place-items-center rounded-full bg-danger px-1 text-[10px] font-bold leading-4.5 text-white">
                  {unread! > 9 ? "9+" : unread}
                </span>
              )}
            </Link>
            <ThemeToggle initialTheme={theme} />
            {/* On phones the language switch lives on the profile page; on a narrower computer screen, in Settings (no room here). */}
            <div className="hidden sm:block md:hidden xl:block">
              <LanguageToggle />
            </div>

            <Link
              href="/profile"
              title={t.profile.title}
              className="flex items-center gap-2 rounded-lg p-1 transition hover:bg-raised xl:pr-2"
            >
              <Avatar path={session.avatarPath} name={displayName} size="sm" />
              <div className="hidden leading-tight xl:block">
                <p className="max-w-40 truncate text-sm font-medium">{displayName}</p>
                <p className="max-w-48 truncate text-xs text-muted">{place}</p>
              </div>
            </Link>

            <form action={signOut} className="hidden md:block">
              <button
                type="submit"
                title={t.common.signOut}
                aria-label={t.common.signOut}
                className="grid size-9 place-items-center rounded-lg text-muted transition hover:bg-raised hover:text-fg"
              >
                <LogOut className="size-4" />
              </button>
            </form>
          </div>
        </div>
      </header>
      {VERSION && <NewVersion version={VERSION} />}

      <main className="mx-auto max-w-7xl px-4 pb-28 pt-6 sm:px-6 sm:pt-8 md:pb-8">
        {/* the last days: on every page (before that, on Home) */}
        {daysLeft !== null && daysLeft <= 5 && (sub.status === "trial" || sub.status === "active") && (
          <div className="mb-5">
            <TrialBanner status={sub.status} daysLeft={daysLeft} t={t} />
          </div>
        )}
        {!PERSONAL && session.isOwner && sub.failing && sub.status !== "comped" && (
          <div className="mb-5">
            <PaymentFailedBanner t={t} />
          </div>
        )}
        {/* the terms changed: the owner accepts them for the agency */}
        {!PERSONAL && session.isOwner && session.termsVersion !== LEGAL_VERSION && (
          <div className="mb-5">
            <TermsBanner date={legalDate(LEGAL_VERSION)} />
          </div>
        )}
        <PasskeyPrompt />
        <ServiceWorker />
        {/* dictation: the server writes recordings when a speech service key is set */}
        {/* the tabs read the address's query (/clients?type=seller) */}
        <Suspense>
          <SectionTabs sections={menu} solo={session.solo} />
        </Suspense>
        {locked ? (
          <SubscriptionView session={session} t={t} lang={lang} locked />
        ) : (
          <DictationProvider server={Boolean(process.env.OPENAI_API_KEY)}>{children}</DictationProvider>
        )}
      </main>

      {session.isOwner && session.kind === "agency" && <PendingLogo organizationId={session.organizationId} />}
      <BottomNav items={bottomNavFor(session.bottomNav, session.isManager, brixOn, session.solo).map((key) => menu.find((s) => s.key === key)!).filter(Boolean)} />
    </div>
  );
}
