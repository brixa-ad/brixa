import type { Dictionary, Lang } from "./dictionaries";

type Texts<T> = { [K in keyof T]?: T[K] extends string ? string : Texts<T[K]> };

/** The texts that spoke of an agency, managers and colleagues, for a broker who works alone (lib/personal.ts). */
const personalTexts: Record<Lang, Texts<Dictionary>> = {
  bg: {
    passkey: { wrongDomain: "Входът с лицево разпознаване още не е настроен за адреса {host}. Добавя се в настройките на Supabase." },
    rating: {
      basis: {
        comparables: "Пазарът: {n} сравними имота — {added} добавени от порталите и ваши подобни обяви.",
        listings: "Пазарът: {n} ваши подобни обяви наблизо.",
      },
      ownListings: "Ваши подобни обяви",
      pdf: {
        ourListing: "брокерът",
        disclaimer: "Анализът е ориентировъчен. Изготвен е от данните на брокера и обявите, намерени в имотните портали, към датата по-горе.",
      },
    },
    yield: { publicNote: "Ориентировъчно, по данните на брокера за района. Наемът зависи от състоянието, обзавеждането и сезона." },
    form: { sellerHint: "Клиентът, чийто е имотът. Само вие виждате кой е." },
    views: { hint: "От линковете, които сте пратили, и от сайта ви. Вашите собствени прегледи не се броят." },
    errors: { noOrg: "Този акаунт няма достъп до BRIXA." },
    clients: {
      identityHint: "За документите. Виждате ги само вие.",
      ownerHint: "Само вие виждате кой е собственикът.",
      duplicatePhone: "Вече имате клиент с този телефон.",
    },
    site: {
      aboutPlaceholder: "Няколко думи за вас…",
      settingsHint: "Сайт с всичките ви активни обяви и форма „Потърсете ме“ — запитванията стават ваши клиенти.",
      addressHint: "Малки латински букви, цифри и тире — напр. ivan-petrov.",
    },
    business: {
      private: "Само ти виждаш тази страница.",
      shareHint: "Каква част от комисионната остава за теб — средно 45%. Ако взимаш цялата, напиши 100%.",
    },
    openHouses: { visitorsHidden: "Посетителите виждате само вие." },
    game: {
      shareHint: "Каква част от комисионната остава за теб. Същият процент е и в „Моят бизнес“.",
      sourceAgency: "средно от сделките ти",
    },
    home: {
      noTarget: "Още няма зададена цел.",
      hourValueHint: "Комисионни от 1 януари 2027 (за най-много 12 месеца назад) ÷ {hours} работни часа ({days} работни дни × 8 ч)",
    },
    deals: {
      closeHint: "Въведете реалната комисионна. Влиза в статистиката веднага.",
      closeHintManager: "Въведете реалната комисионна. Влиза в статистиката веднага.",
      referralHint: "Брокер, който ви е препоръчал клиента, получава дял от комисионната. В статистиката се брои това, което остава за вас.",
      forAgency: "Остава за вас",
    },
    closedDeals: { agencyHint: "Напишете агенцията му, за да влезе сделката при „С други агенции“." },
    market: {
      noDaily: "Още няма анализ. Първият ще е готов утре сутрин (или натиснете „Обнови сега“).",
      areasHint: "Апартаменти. „Пазар“ е средната цена от вашата таблица; другите колони BRIXA смята от вашите имоти и сделки.",
      noReference: "Няма средна цена за квартала. Може да я въведете от ☰ → Пазар.",
    },
    agency: { address: "Адрес" },
    scout: { privateOnlyHint: "Само обяви от собственици — за нови ваши имоти" },
    marketing: {
      templateHint:
        "Точките, които всеки имот получава. За конкретен имот можете да махате и добавяте точки. Тези „всяка седмица“ влизат в задачата всеки понеделник.",
    },
    leads: {
      fb3: "„Create a connection“ → влез с Facebook и разреши твоята страница → избери страницата и формата на рекламата → „OK“.",
    },
    brix: { notConfigured: "Brix още не е свързан (няма ключ за AI). Добавя се ANTHROPIC_API_KEY във Vercel." },
    documents: { hint: "Виждате ги само вие. До 20 MB: PDF, снимки, Word, Excel." },
    stats: {
      marketHint: "Реално сключените сделки. Филтрирайте, отметнете тези, които да влязат в анализа, и изкарайте документ — без имената на брокерите.",
      referralsHint: "Клиенти, препоръчани от други брокери, и какво сте им дали",
    },
    options: {
      source: { agency: "От агенция" },
      closedKind: { single: "Самостоятелни", double: "Двойни", partner: "С други агенции" },
    },
    legal: {
      exportText:
        "Изтеглете всичко, което сте въвели в BRIXA — клиенти, имоти, сделки, задачи, история, документи и снимки — в един Excel файл. Снимките и документите са с линкове, които работят 7 дни.",
    },
    academy: {
      cityNone: "Въпроси за вашия град — когато добавите свои.",
      levelFromGame: "По нивото ти в BRIXA (опит).",
      levelFromManager: "Зададено ниво.",
      examAnytimeHint: "Няма периодичен изпит — можеш да го вземеш, когато си готов.",
      questionsSubtitle: "Въпросите на BRIXA и вашите — например за вашия град и вашите правила.",
      ownTitle: "Вашите въпроси",
      ownNone: "Още няма ваши въпроси.",
      brixaHint: "Изключеният въпрос не влиза в нови тестове.",
      showBrixa: "Въпросите на BRIXA",
      showOwn: "Вашите въпроси",
    },
  },
  en: {
    passkey: { wrongDomain: "Face ID sign-in isn't set up for {host} yet. It is added in the Supabase settings." },
    rating: {
      basis: {
        comparables: "The market: {n} comparable listings — {added} added from the portals and your similar listings.",
        listings: "The market: {n} similar listings of yours nearby.",
      },
      ownListings: "Your similar listings",
      pdf: {
        ourListing: "the broker",
        disclaimer: "This analysis is an estimate, made from the broker's figures and the listings found on the property portals as of the date above.",
      },
    },
    yield: { publicNote: "An estimate, from the broker's figures for the area. Rent depends on the condition, the furniture and the season." },
    form: { sellerHint: "The client whose property it is. Only you see who." },
    views: { hint: "From the links you sent and your website. Your own views aren't counted." },
    errors: { noOrg: "This account has no access to BRIXA." },
    clients: {
      identityHint: "For documents. Only you see them.",
      ownerHint: "Only you can see who the owner is.",
      duplicatePhone: "You already have a client with this phone.",
    },
    site: {
      aboutPlaceholder: "A few words about you…",
      settingsHint: "A website with all your active listings and a “call me back” form — inquiries become your clients.",
      addressHint: "Lowercase letters, digits and dashes — e.g. ivan-petrov.",
    },
    business: {
      private: "Only you see this page.",
      shareHint: "How much of the commission stays with you — 45% on average. If you keep it all, enter 100%.",
    },
    openHouses: { visitorsHidden: "Only you see the visitors." },
    game: {
      shareHint: "How much of the commission stays with you. The same percentage is in My business.",
      sourceAgency: "your deals' average",
    },
    home: {
      noTarget: "No target set yet.",
      hourValueHint: "Commission since 1 January 2027 (12 months back at most) ÷ {hours} working hours ({days} working days × 8 h)",
    },
    deals: {
      closeHint: "Enter the real commission. It counts in the statistics right away.",
      closeHintManager: "Enter the real commission. It counts in the statistics right away.",
      referralHint: "A broker who referred the client gets a share of the commission. Statistics count what stays with you.",
      forAgency: "Stays with you",
    },
    closedDeals: { agencyHint: "Enter their agency, so the deal counts as \"With other agencies\"." },
    market: {
      noDaily: "No analysis yet. The first one is ready tomorrow morning (or tap “Refresh now”).",
      areasHint: "Apartments. \"Market\" is the average price from your table; BRIXA works out the other columns from your listings and deals.",
      noReference: "No average price for the neighborhood. You can enter it under ☰ → Market.",
    },
    agency: { address: "Address" },
    scout: { privateOnlyHint: "Only listings by owners — new properties for you" },
    marketing: {
      templateHint: "The points every listing gets. You can leave out or add points for one listing. The \"every week\" ones go into Monday's task.",
    },
    leads: {
      fb3: "“Create a connection” → sign in with Facebook and allow your page → choose the page and the ad's form → “OK”.",
    },
    brix: { notConfigured: "Brix isn't connected yet (no AI key). ANTHROPIC_API_KEY is added in Vercel." },
    documents: { hint: "Only you see them. Up to 20 MB: PDF, photos, Word, Excel." },
    stats: {
      marketHint: "The deals actually closed. Filter, tick the ones to include, and print a document — without the brokers' names.",
      referralsHint: "Clients referred by other brokers, and what you paid them",
    },
    options: {
      source: { agency: "From an agency" },
      closedKind: { single: "On my own", double: "Double", partner: "With other agencies" },
    },
    legal: {
      exportText:
        "Download everything you have put into BRIXA — clients, listings, deals, tasks, history, documents and photos — in one Excel file. Photos and documents come as links that work for 7 days.",
    },
    academy: {
      cityNone: "Questions about your city — once you add your own.",
      levelFromGame: "From your BRIXA level (experience).",
      levelFromManager: "A set level.",
      examAnytimeHint: "There is no regular exam — take it when you are ready.",
      questionsSubtitle: "BRIXA's questions and your own — for example about your city and your rules.",
      ownTitle: "Your questions",
      ownNone: "No questions of your own yet.",
      brixaHint: "A question turned off goes into no new test.",
      showBrixa: "BRIXA's questions",
      showOwn: "Your questions",
    },
  },
};

function merged<T extends object>(base: T, texts: Texts<T>): T {
  const result: Record<string, unknown> = { ...(base as Record<string, unknown>) };
  for (const [key, value] of Object.entries(texts)) {
    result[key] = value && typeof value === "object" ? merged(result[key] as object, value as Texts<object>) : value;
  }
  return result as T;
}

/** The dictionaries with the texts for a broker who works alone. */
export const withPersonalTexts = (dictionaries: Record<Lang, Dictionary>): Record<Lang, Dictionary> => ({
  bg: merged(dictionaries.bg, personalTexts.bg),
  en: merged(dictionaries.en, personalTexts.en),
});
