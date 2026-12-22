import Link from "next/link";
import type { Metadata } from "next";
import { Building2, CreditCard, Download, FileUp } from "lucide-react";
import { LanguageToggle } from "@/components/LanguageToggle";
import { PageHeader } from "@/components/PageHeader";
import { FollowUpRulesForm } from "@/components/followup/FollowUpRulesForm";
import { AgencySettingsForm } from "@/components/settings/AgencySettingsForm";
import { SiteSettingsForm } from "@/components/settings/SiteSettingsForm";
import { PushSettings } from "@/components/push/PushSettings";
import { ThemeToggle } from "@/components/ThemeToggle";
import { Card, buttonClass } from "@/components/ui/form";
import { LegalNav } from "@/components/LegalPage";
import { getAgency } from "@/lib/agency";
import { TemplateEditor } from "@/components/marketing/TemplateEditor";
import { cleanTemplate } from "@/lib/marketing";
import { formatDate } from "@/lib/format";
import { fmt } from "@/lib/i18n/dictionaries";
import { getI18n } from "@/lib/i18n/server";
import { bottomNavFor, menuFor } from "@/lib/nav";
import { PERSONAL } from "@/lib/personal";
import { getSession } from "@/lib/session";
import { createClient } from "@/lib/supabase/server";
import { getTheme } from "@/lib/theme-server";
import { BottomBarSettings } from "./BottomBarSettings";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.settings.title };
}

export default async function SettingsPage() {
  const [session, { t, lang }, theme] = await Promise.all([getSession(), getI18n(), getTheme()]);
  const sub = session!.subscription;
  const subStatus =
    sub.status === "comped"
      ? t.billing.statusComped
      : sub.status === "active"
        ? fmt(t.billing.statusActive, { date: formatDate(sub.paidUntil!, lang) })
        : sub.status === "trial"
          ? fmt(t.billing.statusTrial, { date: formatDate(sub.trialEndsAt!, lang) })
          : t.billing.statusExpired;
  const supabase = await createClient();
  const agency = session!.isOwner ? await getAgency(session!.organizationId) : null;
  const { data: rules } = session!.isLeader
    ? await supabase
        .from("organizations")
        .select("follow_up_first_hours, follow_up_days_a, follow_up_days_b, follow_up_days_c, release_after_days, marketing_template")
        .eq("id", session!.organizationId)
        .maybeSingle()
    : { data: null };

  return (
    <>
      <PageHeader title={t.settings.title} subtitle={t.settings.subtitle} />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0 space-y-6">
          {agency && (
            <Card title={session!.solo ? t.agency.titleSolo : t.agency.title} description={t.agency.hint} id="agency">
              <AgencySettingsForm
                organizationId={agency.id}
                logoUrl={agency.logoUrl}
                solo={session!.solo}
                initial={{
                  name: agency.name,
                  phone: agency.phone ?? "",
                  email: agency.email ?? "",
                  website: agency.website ?? "",
                  address: agency.address ?? "",
                  kind: agency.kind,
                  legalName: agency.legalName ?? "",
                  eik: agency.eik ?? "",
                  city: agency.city ?? "",
                  defaultCurrency: agency.defaultCurrency,
                  commissionSalePercent: agency.commissionSalePercent,
                  commissionRentMonths: agency.commissionRentMonths,
                  referralPercent: agency.referralPercent,
                  points: agency.points,
                }}
              />
            </Card>
          )}

          {agency && (
            <Card title={t.site.settingsTitle} description={t.site.settingsHint} id="site">
              <SiteSettingsForm
                initial={{
                  enabled: agency.site.enabled,
                  slug: agency.site.slug ?? "",
                  headline: agency.site.headline ?? "",
                  about: agency.site.about ?? "",
                }}
              />
            </Card>
          )}

          {rules && session!.isOwner && (
            <Card title={t.followUp.rulesTitle} id="follow-up">
              <FollowUpRulesForm
                initial={{
                  firstHours: rules.follow_up_first_hours,
                  daysA: rules.follow_up_days_a,
                  daysB: rules.follow_up_days_b,
                  daysC: rules.follow_up_days_c,
                  releaseDays: rules.release_after_days,
                }}
                solo={session!.solo}
              />
            </Card>
          )}

          {rules && (
            <Card title={t.marketing.templateTitle} description={t.marketing.templateHint} id="marketing">
              <TemplateEditor initial={cleanTemplate(rules.marketing_template)} />
            </Card>
          )}

          <Card title={t.settings.bottomBar} description={t.settings.bottomBarHint}>
            <BottomBarSettings
              initial={bottomNavFor(session!.bottomNav, session!.isManager, Boolean(process.env.ANTHROPIC_API_KEY), session!.solo)}
              all={menuFor(session!.isManager, Boolean(process.env.ANTHROPIC_API_KEY), session!.solo).map((s) => s.key)}
            />
          </Card>
        </div>

        <div className="space-y-6">
          {session!.platformAdmin && !PERSONAL && (
            <Card title={t.platform.title} description={t.platform.detailsHint}>
              <Link href="/admin" className={buttonClass.primary}>
                <Building2 className="size-4" />
                {t.platform.menu}
              </Link>
            </Card>
          )}

          {session!.isOwner && !PERSONAL && (
            <Card title={t.billing.title} description={subStatus} id="subscription">
              <Link href="/subscription" className={buttonClass.secondary}>
                <CreditCard className="size-4" />
                {t.billing.seePlans}
              </Link>
            </Card>
          )}

          <Card title={t.push.title} description={t.push.hint} id="push">
            <PushSettings />
          </Card>

          {session!.isOwner && (
            <Card title={t.legal.exportTitle} description={t.legal.exportText} id="data">
              <a href="/api/export" download className={buttonClass.secondary}>
                <Download className="size-4" />
                {t.legal.exportButton}
              </a>
              <div className="mt-5 border-t border-line-soft pt-4">
                <LegalNav />
              </div>
            </Card>
          )}

          <Card title={t.importer.title} description={t.importer.subtitle} id="import">
            <Link href="/import" className={buttonClass.secondary}>
              <FileUp className="size-4" />
              {t.importer.link}
            </Link>
          </Card>

          <Card title={t.settings.appearance}>
            <dl className="space-y-4 text-sm">
              <div className="flex items-center justify-between gap-3">
                <dt className="font-medium">{t.settings.language}</dt>
                <dd>
                  <LanguageToggle />
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="font-medium">{t.settings.theme}</dt>
                <dd>
                  <ThemeToggle initialTheme={theme} />
                </dd>
              </div>
            </dl>
          </Card>
        </div>
      </div>
    </>
  );
}
