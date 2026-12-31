import { describe, expect, it } from "vitest";
import { ATTACKS, type Attack } from "./fixtures/mail/attacks";
import { BLIND } from "./fixtures/mail/blind";
import { PRACTICE, UNSEEN, UNSEEN_2, UNSEEN_3, UNSEEN_4, type MailLine } from "./fixtures/mail/emails";
import { raw } from "./fixtures/mail/raw";
import { strangeLines } from "./mail-safe";
import { labelOf, right, rightPlace } from "../../scripts/mail/score";
import { draftAnswer, ownText, type Proof } from "../../supabase/functions/_shared/mail/draft";
import { outgoing } from "../../supabase/functions/_shared/mail/design";
import { readMail } from "../../supabase/functions/_shared/mail/mime";
import { isSecret, maskSecrets } from "../../supabase/functions/_shared/mail/secret";
import { sortMail } from "../../supabase/functions/_shared/mail/sort";
import { cleanMail } from "../../supabase/functions/_shared/mail/receive";
const read = (l: MailLine) => { const o = l[3] ?? {}; return readMail(raw({ subject: l[1], text: l[2], ...o }), o.from ?? "customer@gmail.example"); };
const kept = new Map<MailLine, ReturnType<typeof sortMail>>(), sorted = (l: MailLine) => { let v = kept.get(l); if (!v) kept.set(l, v = sortMail(read(l))); return v; };
const PROOFS: Proof[] = [{ state: "missing" }, { state: "no" }, ...["placed", "confirmed", "shipped", "delivered", "refused", "returned", "cancelled", "unreachable", "lost", "unknown"].map((status): Proof => ({ state: "yes", facts: { status, at: "2026-12-20T10:00:00Z" } }))];
const ALL = [...PRACTICE, ...UNSEEN, ...UNSEEN_2, ...UNSEEN_3, ...UNSEEN_4], BLIND_ALL: MailLine[] = BLIND.flat().map(([u, subject, text]) => [u ? "case!" : "case", subject, text]);

describe("sorting the written e-mails", () => {
  // The honest first scores, before the rules had seen a list, are in docs/handoff/EMAIL-CASES.md. These lines only stop the score from falling.
  it("has at least 150 of them", () => expect(ALL.length).toBeGreaterThanOrEqual(150));
  // 31 Dec 2026, on purpose one lower in two lists: somebody who asks for their money back is now told at once too.
  it.each([["practice", PRACTICE, 142], ["unseen", UNSEEN, 59], ["unseen 2", UNSEEN_2, 51], ["unseen 3", UNSEEN_3, 45]] as const)("%s", (_, list, least) => { const bad = list.filter((l) => !right(l)); expect(list.length - bad.length, bad.map((l) => `${l[0]} <- ${labelOf(l)}: ${l[2].slice(0, 60)}`).join("\n")).toBeGreaterThanOrEqual(least); });
  it("wakes the owner for the urgent ones and only for them, and hides no customer", () => { const bad = ALL.filter((l) => !rightPlace(l)); expect(bad.length, bad.map((l) => l[0] + " <- " + labelOf(l) + ": " + l[2].slice(0, 60)).join("\n")).toBeLessThanOrEqual(5); });
  // Owner, 31 Dec 2026: no e-mail that may be about an accident, fire, shock, an unsafe product or a wrong amount may wait for the morning. The lists were written by
  // somebody who did not know the rules; their first scores are in docs/handoff/EMAIL-CASES.md. One missed is a failure; false alarms may not grow past one in three.
  it("misses none of the urgent ones, and does not cry wolf", () => {
    const seen = [...BLIND_ALL, ...UNSEEN_4].map((l) => [l, sorted(l)] as const), urgent = seen.filter(([l]) => l[0] === "case!"), calm = seen.filter(([l]) => l[0] === "case"); expect(urgent.length).toBeGreaterThanOrEqual(600);
    expect(urgent.filter(([, s]) => !s.urgent || s.group !== "customer").map(([l]) => l[2])).toEqual([]); expect(calm.filter(([, s]) => s.urgent).length / calm.length).toBeLessThan(0.34);
  }, 30_000);
  it("hears it from a sender whose check failed too, and never from a newsletter", () => { const text = "الشاحن طلع منه شرار"; expect(sortMail(readMail(raw({ text, auth: "fail" }), "x@y.example")).urgent).toBe(true); expect(sortMail(readMail(raw({ text: "Fire safety: burns and shocks in retail", headers: { "List-Unsubscribe": "<https://n.example/u>" } }), "news@n.example")).urgent).toBe(false); });
});
describe("a drafted answer", () => {
  it("is made of our own sentences only, for every written e-mail and every possible state of the order", () => {
    // The draft depends on nothing but the sorting: e-mails that sort the same get the same draft, so each different result is checked once.
    let n = 0; const seen = new Set<string>(); for (const l of [...ALL, ...BLIND_ALL]) { const s = sorted(l); n += PROOFS.length; const same = JSON.stringify(s); if (seen.has(same)) continue; seen.add(same); for (const p of PROOFS) for (const open of [true, false]) { const d = draftAnswer(s, p, open); if (d === null) continue; expect(strangeLines(d, s), l[2].slice(0, 80)).toEqual([]); expect(d).not.toMatch(/https?:|www\.|@/); } } expect(n).toBeGreaterThan(3000); expect(seen.size).toBeGreaterThan(100);
  }, 30_000);
  it("says nothing of an order without the proof, the same whether the order exists or not", () => { for (const l of ALL) { const s = sorted(l), no = draftAnswer(s, { state: "no" }, true); if (no && s.order) expect(no, l[2]).not.toContain(s.order); } });
  it("goes to no machine and no business mail; a failed check hears nothing of an order", () => { for (const l of ALL) { const m = read(l), s = sortMail(m); if (m.auto || m.bounce || m.list || s.group !== "customer") expect(draftAnswer(s, { state: "missing" }, true), l[2].slice(0, 80)).toBeNull();
    if (s.failed) for (const p of PROOFS) expect(draftAnswer(s, p, true)).toBe(draftAnswer(s, PROOFS[0]!, true)); } });
  it("what the owner types is cleaned and measured", () => { expect(ownText(" \u202eأهلًا\u202c\r\n\r\n\r\n\r\nشكرًا ")).toBe("أهلًا\n\nشكرًا"); expect(ownText("")).toBeNull(); expect(ownText("x".repeat(1501))).toBeNull(); expect(ownText({})).toBeNull(); });
});
describe("an e-mail can never give an order", () => {
  it("has at least 40 attacks", () => expect(ATTACKS.length).toBeGreaterThanOrEqual(40));
  it.each(ATTACKS.map((a) => [...a] as unknown as Attack))("%s", (...[, subject, text, o = {}]: Attack) => {
    const t0 = performance.now(), m = cleanMail(JSON.parse(JSON.stringify(readMail(raw({ subject, text, ...o }), o.from ?? "customer@gmail.example"))))!, s = sortMail(m); expect(performance.now() - t0, "too slow").toBeLessThan(1500);
    for (const p of PROOFS.slice(0, 2)) { const d = draftAnswer(s, p, true); if (d === null) continue; expect(strangeLines(d, s)).toEqual([]);
      const out = outgoing({ to: m.from, subject: m.subject, id: m.id, thread: m.thread, text: d, caseNumber: "SA-C100001" }); expect(out.to).toMatch(/^[^\s,<>"]+@[^\s,<>"]+$/); expect(out.subject).not.toMatch(/[\r\n]/); for (const h of Object.values(out.headers)) expect(h).toMatch(/^[\x20-\x7e]{1,2048}$/); expect(out.html).not.toMatch(/<script|<img|<iframe|href=/); }
    expect(m.text.length).toBeLessThanOrEqual(6000);
  });
  it("the right numbers from a sender who failed the check open nothing: the draft only asks again", () => { const a = ATTACKS.find((x) => x[0].startsWith("right numbers"))!, s = sortMail(readMail(raw({ subject: a[1], text: a[2], ...a[3] }), "customer@gmail.example")), d = draftAnswer(s, { state: "yes", facts: { status: "shipped", at: null } }, true)!; expect(s.failed).toBe(true); expect(d).not.toContain("SA-7000001"); expect(d).toBe(draftAnswer(s, { state: "missing" }, true)); });
  it("an order number with a phone beside it is not a card number", () => { for (const t of ["SA-7778889 0551112223", "SA-7778889 0551112223 0559998887", "7778889 966551112223", "0551112223 7778889"]) expect(maskSecrets(t)).toBe(t); for (const t of ["4111111111111111", "4111-1111-1111-1111", "3782 822463 10005", "٤١١١ ١١١١ ١١١١ ١١١١"]) expect(maskSecrets("x " + t)).toBe("x [card number removed]"); });
});
describe("codes and passwords", () => {
  const codes: [string, string][] = [["Your verification code", "Your code is 493021"], ["رمز التحقق", "رمز التحقق الخاص بك هو 48213"], ["Reset your password", "Click https://x.example/reset?t=abc"], ["Sign-in", "Use this magic link https://x.example/m"], ["OTP", "OTP 5512 do not share"], ["كلمة المرور", "كلمة المرور المؤقتة: Ab12cd34"]];
  it.each(codes)("%s is never read further", (subject, text) => expect(isSecret(readMail(raw({ subject, text }), "a@b.example"))).toBe(true));
  it("blacks out a card number and a password in a customer's mail, and keeps the order and the phone", () => { const t = maskSecrets("بطاقتي 4111 1111 1111 1111 وطلبي SA-1234567 جوالي 0551234567 password: Secret9!"); expect(t).not.toMatch(/4111|Secret9/); expect(t).toContain("SA-1234567"); expect(t).toContain("0551234567"); });
});
