// Stock control in words (docs/handoff/STOCK-CONTROL.md): the rush alarm and the order Taager cannot fill, for Telegram and
// for /admin, and the polite message prepared for the customer. Nothing here is sent to a customer or to Taager.
import { BRAND, BRAND_ORIGIN } from "../brand.ts";

export type RushProduct = { slug: string; title: string; taager_id: number | null; today: number; left: number; usual: number; hours: number; ads: boolean; unknown: boolean; read_at: string | null };
export type Unfilled = { store: string; order: string; at: string; close: boolean | null; products: string[] | null; similar: { slug: string; title: string } | null };

/** How long the pieces left last at the pace of the last three hours. */
export const runsOut = (p: Pick<RushProduct, "left" | "hours">): string => (p.left <= 0 ? "sold out for now" : p.hours < 1 ? "gone in less than an hour" : p.hours > 48 ? `enough for about ${Math.round(p.hours / 24)} days` : `gone in about ${Math.round(p.hours)} ${Math.round(p.hours) === 1 ? "hour" : "hours"}`);
export const taagerProduct = (store: string, id: number): string => `https://taager.com/${store}/products/${id}`;
export const similarLink = (u: Unfilled): string | null => (u.similar ? `${BRAND_ORIGIN}/${u.store}/p/${encodeURIComponent(u.similar.slug)}` : null);

/** Ready to copy: the order was not filled, nothing was paid, and one product in stock that is close to it. */
export function unfilledMessage(u: Unfilled): string {
  const names = (u.products ?? []).map((t) => `«${t}»`).join(" و"), link = similarLink(u);
  return [`مرحبًا، معك فريق ${BRAND.nameAr} بخصوص الطلب ${u.order}.`,
    `نعتذر، نفد ${names || "المنتج"} قبل تجهيز الطلب، ولذلك لن يُشحن. لم تدفع شيئًا.`,
    ...(u.similar && link ? [`${u.close ? "هذا منتج قريب منه ومتاح الآن" : "هذا منتج من القسم نفسه ومتاح الآن"}: «${u.similar.title}»`, link] : []),
    "شكرًا لتفهمك."].join("\n");
}
