import { formatDate, formatPrice } from "./format";
import { levelName, periodLabel } from "./academy";
import { fmt, type Dictionary, type Lang } from "./i18n/dictionaries";
import { PERSONAL } from "./personal";

export type NotificationData = {
  title?: string;
  actor?: string;
  days?: number;
  amount?: number;
  stage?: string;
  kind?: string;
  time?: string | null;
  count?: number;
  hours?: number;
  tasks?: number;
  followups?: number;
  steps?: number;
  /** an import: clients or properties */
  what?: string;
  /** a chat message's words, and the agency inviting to a conversation */
  text?: string;
  agency?: string;
  /** a personal message request (not a group's invitation) */
  direct?: boolean;
  /** a package an agency asked for, and whom to call */
  plan?: string;
  phone?: string | null;
  /** a task's reminder: whom it's about (the client or the colleague) */
  client?: string;
  /** speed to lead: the listing that fits */
  property?: string;
  /** a listing that fits colleagues' buyers: how many colleagues */
  brokers?: number;
  /** an analysis opened again (another day) */
  again?: boolean;
  /** a payment's or a renewal's day */
  date?: string;
  /** work handed over */
  clients?: number;
  properties?: number;
  deals?: number;
  /** a leader's morning: the team's overdue tasks (and who is most behind), clients not called, deal steps today, clients freed */
  team_tasks?: number;
  team_followups?: number;
  team_steps?: number;
  team_released?: number;
  team_names?: string;
  /** the academy: the round ('2026-11'), the level of the exam, how many there were, the minutes of the exam */
  period?: string;
  level?: number;
  total?: number;
  minutes?: number;
};

/** Where tapping a notification leads: the morning brief opens the day's window on the home screen. */
export function notificationLink(type: string, link: string | null) {
  return type === "morning_brief" ? "/?today=1" : link;
}

/**
 * Notifications are stored as type + data; the text is written in the reader's
 * language — on the Notifications page and in the push to the phone.
 */
export function notificationText(type: string, data: NotificationData, t: Dictionary, lang: Lang) {
  const vars = {
    title: data.title ?? "",
    actor: data.actor ?? "",
    days: data.days ?? 0,
    amount: formatPrice(Number(data.amount ?? 0), "EUR", lang) ?? "",
    stage:
      (data.kind === "rent" ? t.options.dealStageRent : t.options.dealStage)[
        (data.stage ?? "viewing") as keyof typeof t.options.dealStage
      ] ?? "",
    time: data.time ?? "",
    count: data.count ?? 0,
    hours: data.hours ?? 24,
  };
  const late = (data.days ?? 0) > 0;
  switch (type) {
    case "task_assigned":
      return fmt(t.notifications.task_assigned, vars);
    case "task_done":
      return fmt(t.notifications.task_done, vars);
    case "task_overdue":
      return fmt(late ? t.notifications.task_overdue_days : t.notifications.task_overdue, vars);
    case "task_overdue_team":
      return fmt(late ? t.notifications.task_overdue_team_days : t.notifications.task_overdue_team, vars);
    case "deal_to_confirm":
      return fmt(t.notifications.deal_to_confirm, vars);
    case "deal_confirmed":
      return fmt(t.notifications.deal_confirmed, vars);
    case "deal_returned":
      return fmt(t.notifications.deal_returned, vars);
    case "commission_logged":
      return fmt(t.notifications.commission_logged, vars);
    case "overtaken":
      return fmt(t.notifications.overtaken, vars);
    case "deal_date_tomorrow":
      return fmt(data.time ? t.notifications.deal_date_tomorrow_at : t.notifications.deal_date_tomorrow, vars);
    case "deal_date_today":
      return fmt(data.time ? t.notifications.deal_date_today_at : t.notifications.deal_date_today, vars);
    case "deal_date_team":
      return fmt(data.time ? t.notifications.deal_date_team_at : t.notifications.deal_date_team, vars);
    case "deal_date_soon":
      return fmt(t.notifications.deal_date_soon, vars);
    case "tasks_missed":
      return fmt(t.notifications.tasks_missed, vars);
    case "tasks_missed_team":
      return fmt(t.notifications.tasks_missed_team, vars);
    case "follow_up_missed":
    case "follow_up_missed_team":
    case "client_released":
    case "client_released_team":
    case "free_contact":
    case "client_assigned":
    case "contact_claimed":
    case "follow_ups_today":
      return fmt(t.notifications[type], vars);
    case "market_news":
      return fmt(
        data.kind === "rates"
          ? t.notifications.market_news_rates
          : data.kind === "prices"
            ? data.title
              ? t.notifications.market_news_prices
              : t.notifications.market_news_prices_many
            : data.kind === "lanes"
              ? t.notifications.market_news_lanes
              : t.notifications.market_news_monthly,
        vars
      );
    case "client_message":
      return fmt(t.notifications.client_message, {
        ...vars,
        kind: (t.news.kinds as Record<string, string>)[data.kind ?? ""] ?? "",
      });
    case "speed_to_lead":
      return fmt(data.kind === "cheaper" ? t.notifications.speed_to_lead_cheaper : t.notifications.speed_to_lead_new, {
        ...vars,
        property: data.property ?? "",
      });
    case "listing_match": {
      // a listing that fits the reader's buyers (not hot ones): by name, or how many — and whose listing
      const N = t.notifications;
      const many = (data.count ?? 1) > 1;
      const text = data.kind === "cheaper" ? (many ? N.listing_match_cheaper_many : N.listing_match_cheaper) : many ? N.listing_match_many : N.listing_match;
      return fmt(text, { ...vars, property: data.property ?? "", from: data.actor ? fmt(N.listing_from, { actor: data.actor }) : "" });
    }
    case "listing_buyers": {
      // colleagues with buyers for the reader's listing: one, how many, several colleagues — or several listings
      const N = t.notifications;
      const listings = data.properties ?? 1;
      const text =
        listings > 1
          ? N.listing_buyers_listings
          : (data.brokers ?? 1) > 1
            ? N.listing_buyers_colleagues
            : (data.count ?? 1) > 1
              ? N.listing_buyers_count
              : N.listing_buyers;
      return fmt(text, { ...vars, property: data.property ?? "", count: listings > 1 ? listings : vars.count });
    }
    case "chat_message":
      return fmt(data.kind === "direct" ? t.notifications.chat_direct : t.notifications.chat_group, { ...vars, text: data.text ?? "" });
    case "chat_invite":
      return fmt(data.direct ? t.notifications.chat_request : t.notifications.chat_invite, { ...vars, agency: data.agency ?? "" });
    case "agency_signed_up":
      return fmt(data.kind === "solo" ? t.notifications.agency_signed_up_solo : t.notifications.agency_signed_up, vars);
    case "payment_received":
    case "payment_failed":
    case "subscription_renews":
    case "subscription_ends":
    case "trial_ends": {
      const tomorrow = data.days === 1 && (type === "subscription_ends" || type === "trial_ends");
      return fmt(tomorrow ? t.notifications[`${type}_tomorrow`] : t.notifications[type], {
        ...vars,
        date: data.date ? formatDate(data.date, lang) : "",
      });
    }
    case "card_payment":
      return fmt(t.notifications.card_payment, { ...vars, plan: data.plan ? ` (${data.plan})` : "" });
    case "plan_requested":
      return fmt(t.notifications.plan_requested, { ...vars, plan: data.plan ?? "", phone: data.phone ? ` · ${data.phone}` : "" });
    case "analysis_viewed":
      return fmt(data.again ? t.notifications.analysis_viewed_again : t.notifications.analysis_viewed, { ...vars, actor: data.actor ?? t.notifications.someone });
    case "team_week":
      return fmt(t.notifications.team_week, vars);
    case "academy_open":
    case "academy_due":
    case "academy_summary":
      return fmt(t.notifications[type], { ...vars, period: periodLabel(data.period, t, lang), minutes: data.minutes ?? 30, total: data.total ?? 0 });
    case "academy_result":
      return fmt(data.kind === "passed" ? t.notifications.academy_result_passed : t.notifications.academy_result_failed, {
        ...vars,
        level: levelName(data.level ?? 1, t),
      });
    case "work_handed":
      return fmt(t.notifications.work_handed, {
        ...vars,
        parts: [
          data.clients ? fmt(t.notifications.handed_clients, { n: data.clients }) : "",
          data.properties ? fmt(t.notifications.handed_properties, { n: data.properties }) : "",
          data.deals ? fmt(t.notifications.handed_deals, { n: data.deals }) : "",
          data.tasks ? fmt(t.notifications.handed_tasks, { n: data.tasks }) : "",
        ]
          .filter(Boolean)
          .join(", "),
      });
    case "imported":
      return fmt(data.what === "properties" ? t.notifications.imported_properties : t.notifications.imported_clients, vars);
    case "morning_brief": {
      const parts = [
        data.tasks ? fmt(t.notifications.morning_tasks, { count: data.tasks }) : "",
        data.followups
          ? fmt(data.title ? t.notifications.morning_followups_names : t.notifications.morning_followups, {
              count: data.followups,
              names: data.title ?? "",
            })
          : "",
        data.steps ? fmt(t.notifications.morning_steps, { count: data.steps }) : "",
      ].filter(Boolean);
      // a leader: the team's morning in the same word (working alone, the old ones keep only their own part)
      const team = PERSONAL ? [] : [
        data.team_tasks ? fmt(data.team_names ? t.notifications.morning_team_tasks_names : t.notifications.morning_team_tasks, { count: data.team_tasks, names: data.team_names ?? "" }) : "",
        data.team_followups ? fmt(t.notifications.morning_team_followups, { count: data.team_followups }) : "",
        data.team_steps ? fmt(t.notifications.morning_team_steps, { count: data.team_steps }) : "",
        data.team_released ? fmt(t.notifications.morning_team_released, { count: data.team_released }) : "",
      ].filter(Boolean);
      const mine = parts.length ? fmt(t.notifications.morning_brief, { parts: parts.join(", ") }) : t.notifications.morning_brief_free;
      return team.length ? `${mine} ${fmt(t.notifications.morning_team, { parts: team.join(", ") })}` : mine;
    }
    case "share_viewed":
      return fmt(data.actor ? t.notifications.share_viewed : t.notifications.share_viewed_anon, vars);
    case "lead_new":
    case "lead_known":
    case "partner_search":
      return fmt(t.notifications[type], vars);
    case "client_hot":
      // the listing opened again, or a tap on call / Viber / WhatsApp / e-mail
      return data.kind === "open" || !data.kind
        ? fmt(t.notifications.client_hot_open, vars)
        : fmt(t.notifications.client_hot_tap, {
            ...vars,
            button: (t.signals.buttons as Record<string, string>)[data.kind] ?? data.kind,
          });
    case "report_viewed":
      return fmt(data.actor ? t.notifications.report_viewed : t.notifications.report_viewed_anon, vars);
    case "site_inquiry":
      // about a listing, or a general question
      return fmt(t.notifications.site_inquiry, { ...vars, title: data.title ? ` — ${data.title}` : "" });
    case "open_house_visitor":
      return fmt(t.notifications.open_house_visitor, vars);
    case "task_reminder":
      return fmt(t.notifications.task_reminder, vars);
    case "push_test":
      return t.notifications.push_test;
    case "market_match":
      return fmt((data.count ?? 1) > 1 ? t.notifications.market_match_many : t.notifications.market_match, { ...vars, client: data.client ?? "", count: (data.count ?? 1) - 1 });
    case "market_scout": {
      const fresh = data.count ?? 0;
      const own = data.properties ?? 0;
      const changed = data.deals ?? 0;
      const parts = [
        fresh > 0 && fmt(own > 0 ? t.notifications.market_scout_new_private : t.notifications.market_scout_new, { count: fresh, private: own }),
        changed > 0 && fmt(t.notifications.market_scout_changed, { count: changed }),
        (data.clients ?? 0) > 0 && fmt(t.notifications.market_scout_matched, { count: data.clients ?? 0 }),
      ].filter(Boolean);
      return `${t.notifications.market_scout} ${parts.join(" · ")}`;
    }
    default:
      return vars.title;
  }
}

/**
 * What the phone shows (the lock screen too): a reminder says what to do and with whom —
 * "📞 Обадете се на Георги Петров · 10:00" over the task — the rest: BRIXA over the text.
 */
export function pushContent(type: string, data: NotificationData, t: Dictionary, lang: Lang) {
  if (type === "task_reminder" && data.kind && data.title) {
    const time = data.time ?? "";
    const kinds = t.options.taskType as Record<string, string>;
    const title =
      data.kind === "call"
        ? data.client
          ? fmt(t.notifications.reminder_call, { client: data.client, time })
          : fmt(t.notifications.reminder_call_nobody, { time })
        : fmt(t.notifications.reminder_other, { kind: kinds[data.kind] ?? kinds.other, time });
    return { title, body: data.title };
  }
  return { title: "BRIXA", body: notificationText(type, data, t, lang) };
}
