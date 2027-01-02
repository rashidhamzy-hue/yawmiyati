// The Master's words on the owner's pages (session M8). Its answers and its clicks are written for Telegram and for the places of December
// ("/admin → Ads", "Type orders"); here they become today's places, each with its address. Nothing is asked of the database for it.

/** Old place → today's words and address. The longest first. M11 can take the new names for Telegram from here. */
const PLACES: [RegExp, string, string][] = [
  // The names of today, as Telegram says them too (session M11); below them the older ones, still standing in old log lines.
  [/\/admin (?:→|←) Today (?:→|←) End the pause/g, "Today → End the pause", "/admin#pause"],
  [/\/admin (?:→|←) Orders (?:→|←) Opening a store/g, "Orders → Opening a store", "/admin/orders#opening"],
  [/\/admin (?:→|←) Marketing (?:→|←) Ads/g, "Marketing → Ads", "/admin/marketing#ads"],
  [/\/admin (?:→|←) Insights/g, "Insights", "/admin/insights"],
  [/\/admin, Today|\/admin (?:→|←) Today/g, "Today", "/admin"],
  [/\/admin (?:→|←) (?:Home|Settings) (?:→|←) End the pause/g, "Today → End the pause", "/admin#pause"],
  [/\/admin → Settings → Stores and ordering → (Open a test window|Check now|the store)/g, "Orders → Opening a store → $1", "/admin/orders#opening"],
  [/\/admin (?:→|←) Settings (?:→|←) Stores and ordering/g, "Settings → Stores and ordering", "/admin/settings#stores"],
  [/\/admin → Settings → Taager sync/g, "Settings → Taager sync", "/admin/settings#sync"],
  [/\/admin → Settings → Calendar|\/admin → Settings → Dates/g, "Settings → Dates", "/admin/settings#dates"],
  [/\/admin → Settings → Tracking/g, "Settings → Tracking", "/admin/settings#tracking"],
  [/\/admin → Settings → The Master/g, "Settings → The Master", "/admin/settings#master"],
  [/\/admin (?:→|←) Ads/g, "Marketing → Ads", "/admin/marketing#ads"],
  [/\/admin (?:→|←) Products/g, "Products", "/admin/products"],
  [/\/admin (?:→|←) Orders/g, "Orders", "/admin/orders"],
  [/\/admin (?:→|←) Customers/g, "Customers", "/admin/customers"],
  [/\/admin (?:→|←) Money/g, "Money", "/admin/money"],
  [/\/admin (?:→|←) Settings/g, "Settings", "/admin/settings"],
  [/\/admin, Home|\/admin (?:→|←) Home/g, "Today", "/admin"],
];
/** What only Telegram understands: a word to type. On these pages the button stands under the answer. */
const TYPED: [RegExp, string][] = [
  [/ ?Type (?:orders|messages|cases)\.(?= |$)/gm, ""],
  [/Names: type nearly out\.?/g, "The names stand on the Orders page."],
  [/Type money: expected and received, by store\./g, "The Money page has them, by store."],
  [/Type stop: you get the buttons of the open stores, and each asks once more\./g, "The buttons stand below, and each asks once more."],
  [/Type orders: each waiting order has its two buttons\./g, "Each waiting order has its two buttons below."],
  [/Type product and its Taager ID: the button to hide it is under the answer\./g, "Open the product on the Products page: \"Recall this product\" is at its end."],
];
export function adminWords(text: string): string {
  let t = text;
  for (const [was, now] of TYPED) t = t.replace(was, now);
  for (const [was, now] of PLACES) t = t.replace(was, now);
  return t.replace(/\/admin\b(?!\/)/g, "these pages").replace(/\bon Home\b/g, "on Today").replace(/\bHome says\b/g, "Today says").replace(/, here below\b/g, " below");
}
/** The address a click of the Master leads to, or null when it is not on these pages (Chrome, Telegram, Taager). */
export function placeOf(step: string): string | null {
  for (const [was, , to] of PLACES) { was.lastIndex = 0; if (was.test(step)) { was.lastIndex = 0; return to; } }
  return null;
}

/** The four questions that are always ready. */
export const READY_QUESTIONS = ["What should I do now?", "Is everything all right?", "Is a customer waiting for an answer?", "What did you change yesterday?"] as const;

/** An answer ends with "Source: …, 1 Jan 09:00.": the source and the time get a line of their own. */
export function answerParts(text: string): { words: string; source: string | null } {
  const m = /\n\n((?:Source|المصدر): [\s\S]+)$/.exec(text);
  return m ? { words: adminWords(text.slice(0, m.index)), source: m[1]! } : { words: adminWords(text), source: null };
}

/** What stands under an answer: the real buttons (held orders, the big stop) or the one page where the tap is. */
export type AnswerTap = { kind: "held" } | { kind: "stop" } | { kind: "go"; label: string; href: string } | null;
const go = (label: string, href: string): AnswerTap => ({ kind: "go", label, href });
const TAPS: Record<string, AnswerTap> = {
  held: { kind: "held" }, do_order: { kind: "held" }, do_stop: { kind: "stop" },
  messages: go("Open the cases", "/admin/customers#cases"), not_sent: go("Open Orders", "/admin/orders#not-sent"), why_closed: go("What is missing to open", "/admin/orders#opening"), do_open: go("What is missing to open", "/admin/orders#opening"),
  do_pause: go("Open Today", "/admin"), do_price: go("Open Products", "/admin/products"), do_hide: go("Open Products", "/admin/products"), do_coupon: go("Open Marketing", "/admin/marketing#ads"), do_ad: go("Open Ads", "/admin/marketing#ads"), ads: go("Open Ads", "/admin/marketing#ads"),
  do_data: go("Find one customer", "/admin/customers"), sync: go("Open Taager sync", "/admin/settings#sync"), stock: go("Open Orders", "/admin/orders"), money: go("Open Money", "/admin/money"),
  research: go("Open the research", "/admin/settings#master"), rate: go("Open Dollar rates", "/admin/settings#rates"), calendar: go("Open Dates", "/admin/settings#dates"), delivery_rate: go("Open Orders", "/admin/orders"),
  searched: go("Open Insights", "/admin/insights"), best: go("Open Insights", "/admin/insights"), visitors: go("Open Insights", "/admin/insights"), offers: go("Open Products", "/admin/products"), prices: go("Open Products", "/admin/products"),
};
export const answerTap = (topic: string | null, text: string): AnswerTap => {
  // "No order waits for you" needs no button.
  if (topic === "held" && /No order waits for you|لا طلب ينتظرك/.test(text)) return null;
  if (topic === "messages" && /No customer waits|لا عميل ينتظر/.test(text)) return null;
  return topic ? TAPS[topic] ?? null : null;
};
