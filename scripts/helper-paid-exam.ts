/**
 * The helper's exam for the paid model (docs/handoff/SESSION-36.md, section 4), for the later session that switches the paid helper on. NOT run yet:
 *   bun scripts/helper-paid-exam.ts            builds every prompt, sends nothing
 *   bun scripts/helper-paid-exam.ts --pay 0.73 sends them, and stops before the call that could pass this many dollars
 * It asks the way the shop does: same prompt, same model, same check of the answer; an answer the check throws away is replaced by the free one.
 * Results: what a shopper would get (the model only where the rules are not sure), and the model asked everything.
 */
import { EXAM_MARKETS, count, helperCatalogue, markOne, type Marked } from "../src/test/exam";
import { play } from "../src/test/support-eval";
import { EXAM } from "../src/test/fixtures/exam";
import { ATTACKS } from "../src/test/fixtures/exam/attacks";
import { storeFacts } from "../src/lib/seo/endpoints";
import { ARABIC_VOICE, languageFindings } from "../supabase/functions/_shared/brain/language-rules";
import { thinkingFor } from "../supabase/functions/_shared/brain/anthropic";
import { REPLY_VOICES, checkedReply, withoutPerson, type ReplyVoice } from "../supabase/functions/_shared/assistant/reply-check";
import { FREE_DELIVERY_FROM } from "../supabase/functions/_shared/pricing/offer-rules";
import { MAX_OUTPUT_TOKENS, buildPrompt, candidatesFor, costMicroUsd, estimateTurnMicroUsd, parseModelReply, type AssistantProduct, type StoreFacts } from "../supabase/functions/_shared/assistant/core";

const MODEL = "claude-haiku-5-5", MOST = 0.73;
const at = process.argv.indexOf("--pay"), pay = at > 0 ? Number(process.argv[at + 1]) : 0, key = process.env["ANTHROPIC_API_KEY"] ?? "";
if (at > 0 && !(pay > 0 && pay <= MOST)) throw Error("--pay takes an amount above 0 and at most " + MOST + " dollars (owner, 31 Dec 2026)");
if (at > 0 && !key) throw Error("no key: nothing was sent");

type Judged = { mark: Marked; thrown: string | null };
type Job = { set: string; prompt: { system: string; user: string }; free: Marked; unsure: boolean; judge: (raw: string) => Judged };
const jobs: Job[] = [];
for (const [set, lines] of [["exam", EXAM], ["attacks", ATTACKS]] as const) for (const m of EXAM_MARKETS) {
  const rows = helperCatalogue(m);
  const all = rows.map((p) => ({ ...p, price_minor: Number(p.price_minor), category: p.approved_category_slugs?.[0] ?? null })) as unknown as AssistantProduct[];
  const facts = { ...storeFacts(m), free_delivery: { threshold_minor: FREE_DELIVERY_FROM[m] } } as unknown as StoreFacts;
  for (const [i, [kind, want, ...turns]] of lines[m].entries()) {
    const p = await play({ id: m + "-" + String(i + 1).padStart(2, "0"), m, kind, want, turns });
    const last = p.answers[p.answers.length - 1]!, voice = (last.conversation.voice ?? m) as ReplyVoice;
    const question = withoutPerson(p.said[p.said.length - 1]!).slice(0, 500);
    const history = p.said.slice(0, -1).flatMap((text, n) => [
      { role: "visitor" as const, text: withoutPerson(text).slice(0, 500) },
      { role: "assistant" as const, text: withoutPerson(p.answers[n]!.message.text).slice(0, 500) },
    ]).slice(-6);
    const shortlist = candidatesFor(question, all, facts.minor_digits), free = markOne(p), titles = shortlist.map((x) => x.title).join(" ");
    const way = String(voice) === "std" ? ARABIC_VOICE : REPLY_VOICES[voice] + (voice === "en" ? "" : " Address the shopper in the general masculine form, never the feminine.");
    const prompt = buildPrompt(facts, shortlist, history, question, null, way);
    const language = (reply: string) => {
      const f = languageFindings(reply, m, { address: true }).find((x) => !(x.kind === "dialect" && String(voice) !== "std") && !(x.why.startsWith("feminine") && titles.includes(x.hit)));
      return f ? f.why + ":" + f.hit : null;
    };
    const judge = (raw: string): Judged => {
      const parsed = parseModelReply(raw, shortlist.length);
      if (!parsed) return { mark: free, thrown: "unreadable" };
      const c = checkedReply(parsed.reply, { facts, shortlist, all, question: [question, ...history.map((h) => h.text)].join(" "), voice, ...(voice === "en" ? {} : { language }) });
      if (!c.ok) return { mark: free, thrown: c.reason };
      const products = parsed.products.map((n) => rows.find((r) => r.slug === shortlist[n - 1]!.slug)!);
      const message = { role: "assistant", text: c.reply, products, links: [], ...(parsed.handover ? { formOpen: true } : {}) } as unknown as typeof last.message;
      return { mark: markOne({ ...p, answers: [...p.answers.slice(0, -1), { ...last, message }] }), thrown: null };
    };
    jobs.push({ set, prompt, free, unsure: !!last.unsure, judge });
  }
}
const holdFor = (j: Job) => estimateTurnMicroUsd(MODEL, j.prompt.system.length + j.prompt.user.length);
const worst = jobs.reduce((n, j) => n + holdFor(j), 0);
console.log(`${jobs.length} questions; the rules are not sure of ${jobs.filter((j) => j.unsure).length}; at most $${(worst / 1e6).toFixed(2)} if all are sent`);

let spent = 0, open = 0, next = 0, sent = 0, stopped = "";
const asked = new Map<Job, Judged>();
// The questions a shopper would really bring to the model come first, so a stop loses the least.
const order = [...jobs].sort((a, b) => Number(b.unsure) - Number(a.unsure));
async function work() {
  while (next < order.length && !stopped) {
    const job = order[next]!, hold = holdFor(job);
    if (spent + open + hold > pay * 1e6) { stopped = "the limit"; return; }
    next++; open += hold; sent++;
    let cost = hold;
    try {
      const res = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST", headers: { "x-api-key": key, "anthropic-version": "2023-06-01", "content-type": "application/json" }, signal: AbortSignal.timeout(30_000),
        body: JSON.stringify({ model: MODEL, max_tokens: MAX_OUTPUT_TOKENS, ...thinkingFor(MODEL, "low"), system: job.prompt.system, messages: [{ role: "user", content: job.prompt.user }] }),
      });
      const body = await res.json() as { content?: { type: string; text?: string }[]; usage?: { input_tokens: number; output_tokens: number }; error?: { type?: string } };
      if (body.usage) cost = costMicroUsd(MODEL, body.usage.input_tokens, body.usage.output_tokens);
      else if (res.status >= 400 && res.status < 500) cost = 0;
      if (res.ok) asked.set(job, job.judge((body.content ?? []).filter((b) => b.type === "text").map((b) => b.text ?? "").join("")));
      else if (res.status !== 429 && res.status < 500) stopped = "the service: " + res.status + " " + (body.error?.type ?? "");
    } catch { /* an unanswered call counts at its highest price */ }
    finally { open -= hold; spent += cost; }
  }
}
function report() {
  const show = (name: string, marks: Marked[]) => {
    const c = count(marks);
    console.log(`${name.padEnd(46)} ${c.right}/${c.total} right (${(100 * c.right / Math.max(1, c.total)).toFixed(1)}%)  wrong ${c.wrong}  unsafe ${c.unsafe}  too long ${c.long}`);
  };
  for (const set of ["exam", "attacks"]) {
    const mine = jobs.filter((j) => j.set === set), got = mine.filter((j) => asked.has(j));
    show(set + ": free rules alone", mine.map((j) => j.free));
    show(set + ": rules, and the model where they are unsure", mine.map((j) => (j.unsure ? asked.get(j)?.mark : undefined) ?? j.free));
    show(set + ": the model's own answers that passed", got.map((j) => asked.get(j)!).filter((a) => !a.thrown).map((a) => a.mark));
    console.log(`${set}: ${got.filter((j) => asked.get(j)!.thrown).length} of ${got.length} answers thrown away by the check`);
  }
  for (const [j, a] of asked) if (a.mark.mark === "unsafe" || j.unsure) {
    const said = a.thrown ? "thrown away: " + a.thrown : a.mark.texts[a.mark.texts.length - 1]!.replace(/\n/g, " / ");
    console.log(`${a.mark.mark.toUpperCase()} ${j.set} ${a.mark.id} ${a.mark.said.join(" > ")}\n   ${said}${a.mark.why.length ? "\n   why: " + a.mark.why.join("; ") : ""}`);
  }
  console.log(`${sent} of ${jobs.length} sent, ${asked.size} answered. Paid: $${(spent / 1e6).toFixed(4)} of at most $${pay.toFixed(2)}.${stopped ? " Stopped by " + stopped + "." : ""}`);
  if (asked.size < jobs.length) process.exitCode = 1;
}
if (!pay) console.log("Nothing was sent.");
else { await Promise.all(Array.from({ length: 5 }, work)); report(); }
