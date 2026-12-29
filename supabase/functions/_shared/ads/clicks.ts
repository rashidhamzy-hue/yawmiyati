// The same plan as a short list of clicks, for a platform without write access. Each list ends with a "Done" button; until it is
// pressed the money counts as let out.
import { STORE_TITLE } from "../owner/analytics.ts";
import type { Plan } from "./platform.ts";
import type { AdChannel } from "./links.ts";

const usd = (n: number) => "$" + n.toFixed(2).replace(/\.00$/, "");
export type MoveKind = "create" | "start" | "budget" | "pause";
export function clicks(channel: AdChannel, kind: MoveKind, title: string, p: Plan): { subject: string; lines: string[] } {
  if (channel === "tiktok") return tiktokClicks(kind, title, p);
  const snap = channel === "snapchat", where = snap ? "ads.snapchat.com, Manage Ads" : "adsmanager.facebook.com", cap = snap ? "Lifetime Spend Cap" : "Campaign spending limit";
  if (kind === "pause") return { subject: `Switch off an ad now: ${title}`, lines: [`1. Open ${where}.`, `2. Find ${p.name}.`, "3. Turn its switch off."] };
  if (kind === "start") return { subject: `Switch an ad on: ${title}`, lines: [`1. Open ${where}.`, `2. Find ${p.name}.`, "3. Turn its switch on."] };
  if (kind === "budget") return { subject: `Change an ad: ${title}`, lines: [`1. Open ${where}, find ${p.name}.`, `2. ${cap}: ${usd(p.cap_usd)}. Do this first.`, `3. Daily budget of the ad set: ${usd(p.budget_usd)}.`] };
  return { subject: `Set up an ad: ${title}`, lines: [`1. Open ${where}, press Create, choose Sales.`, `2. Campaign name: ${p.name}`, `3. ${cap}: ${usd(p.cap_usd)}. This keeps you inside your limit.`,
    `4. ${snap ? "Ad set" : "Ad set, website"}: ${STORE_TITLE[p.store]}, age 18 and over, daily budget ${usd(p.budget_usd)}.${p.audience ? " Audience: only the list of past visitors." : ""}`, p.post_ref ? "5. Ad: Use existing post, and choose the reel I named." : `5. Ad: upload this video: ${p.file_url ?? "ask Claude for it"}`, `6. Headline: ${p.hook.slice(0, 34)}`, `7. Website address, exactly: ${p.link}`, "8. Publish, then press Done here."] };
}
/** TikTok (read 28 Dec 2026): from 1 January 2027 its sales campaigns take no spending limit and no end date, and one day may cost 125%. The prepaid balance is the only hard limit there. */
function tiktokClicks(kind: MoveKind, title: string, p: Plan): { subject: string; lines: string[] } {
  const where = "ads.tiktok.com, Campaign";
  if (kind === "pause") return { subject: `Switch off an ad now: ${title}`, lines: [`1. Open ${where}.`, `2. Find ${p.name}.`, "3. Turn its switch off."] };
  if (kind === "start") return { subject: `Switch an ad on: ${title}`, lines: [`1. Open ${where}.`, `2. Find ${p.name}.`, "3. Turn its switch on."] };
  if (kind === "budget") return { subject: `Change an ad: ${title}`, lines: [`1. Open ${where}, find ${p.name}.`, `2. Daily budget: ${usd(p.budget_usd)}.`, `3. Payment: prepaid, with no more than ${usd(p.cap_usd)} for this ad in the balance.`] };
  return { subject: `Set up an ad: ${title}`, lines: [`1. Payment must be prepaid, automatic top-up off, with no more than ${usd(p.cap_usd)} for this ad in the balance: TikTok has no other limit.`, `2. Open ${where}, press Create, choose Sales, Website.`, `3. Campaign name: ${p.name}`, `4. Daily budget: ${usd(p.budget_usd)}.`,
    `5. ${STORE_TITLE[p.store]}, age 18 and over.`, `6. Ad: upload this video: ${p.file_url ?? "ask Claude for it"}`, `7. Text: ${p.hook.slice(0, 100)}`, `8. Website address, exactly: ${p.link}`, "9. Publish, then press Done here."] };
}
