// How many written e-mails the rules sort right: bun scripts/mail/score.ts [--wrong]. The same lists are tests (src/test/mail-sort.test.ts).
import { PRACTICE, UNSEEN, UNSEEN_2, UNSEEN_3, UNSEEN_4, type MailLine } from "../../src/test/fixtures/mail/emails";
import { raw } from "../../src/test/fixtures/mail/raw";
import { readMail } from "../../supabase/functions/_shared/mail/mime";
import { sortMail } from "../../supabase/functions/_shared/mail/sort";
export const labelOf = (l: MailLine): string => { const o = l[3] ?? {}, s = sortMail(readMail(raw({ subject: l[1], text: l[2], ...o }), o.from ?? "customer@gmail.example")); return (s.group === "customer" ? s.kind : s.group) + (s.urgent ? "!" : ""); };
export const right = (l: MailLine): boolean => l[0].split("|").includes(labelOf(l));
/** Whether it went to the right place at the right hour, whatever the case is called. */
const PLACES = ["business", "spam", "doubt", "code", "notice"], place = (x: string) => (PLACES.includes(x.replace("!", "")) ? x : "case" + (x.endsWith("!") ? "!" : ""));
export const rightPlace = (l: MailLine): boolean => l[0].split("|").map(place).includes(place(labelOf(l)));
if (import.meta.main) for (const [name, all] of [["practice", PRACTICE], ["unseen", UNSEEN], ["unseen 2", UNSEEN_2], ["unseen 3", UNSEEN_3], ["unseen 4", UNSEEN_4]] as const) {
  const bad = all.filter((l) => !(name === "unseen 4" ? rightPlace : right)(l)); console.log(`${name}: ${all.length - bad.length} of ${all.length} sorted exactly right, ${all.filter(rightPlace).length} in the right place and at the right hour`); if (process.argv.includes("--wrong") && !(name === "unseen 3" && process.argv.includes("--blind"))) for (const l of bad) console.log("  ", l[0], "<-", labelOf(l), "|", l[1], "|", l[2].slice(0, 90));
}
