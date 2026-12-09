// Session mode (9 Dec 2026): a build whose AI steps are answered by a Claude session on the owner's Max plan instead of
// the paid API. The build is the same in every other way: the same prompts, the same parsers and checker, the same
// pricing rules, offers and publishing. Only the transport changes: a "batch" is a set of rows in
// brain_session_requests, and it has ended when every row has an answer (written by the session through the
// "Brain session answers" workflow). Nothing here calls the API and nothing is billed.
//
// An answer is the message content the API would have returned: text blocks, and for research the web-search result
// blocks of the pages the session really opened (only those URLs count as cited, as with the API).
import type { Db } from "./db.ts";
import type { BatchLine, BatchRequest, BatchStatus } from "./anthropic.ts";

export const SESSION_PREFIX = "session_";
/** A session batch waits this long for its answers before the build gives up on the products still unanswered. */
export const SESSION_GIVE_UP_MS = 10 * 86_400_000;

export const isSessionBatch = (id: string) => id.startsWith(SESSION_PREFIX);
export const isSessionRun = (run: { summary: Record<string, unknown> }) =>
  (run.summary as { build?: { session?: unknown } }).build?.session === true;

type RequestRow = { custom_id: string; answer: unknown; answered_at: string | null };

/** "Submits" requests: they wait in the database for the session. */
export async function sessionCreateBatch(db: Db, run: { id: string; store_code: string }, requests: BatchRequest[], now = Date.now()): Promise<BatchStatus> {
  if (!requests.length) throw Error("empty_batch");
  const id = SESSION_PREFIX + crypto.randomUUID();
  await db.insert("brain_session_requests", requests.map((r) => ({
    batch_id: id, run_id: run.id, store_code: run.store_code, custom_id: r.custom_id, kind: r.custom_id.split("_")[0], params: r.params,
  })));
  return { id, processing_status: "in_progress", results_url: null, created_at: new Date(now).toISOString(),
    request_counts: { processing: requests.length, succeeded: 0, errored: 0, canceled: 0, expired: 0 } };
}

async function rowsOf(db: Db, id: string): Promise<RequestRow[]> {
  return await db.select<RequestRow>("brain_session_requests", `select=custom_id,answer,answered_at&batch_id=eq.${encodeURIComponent(id)}&limit=500`);
}

/** Ended when every request has an answer. */
export async function sessionBatchEnded(db: Db, id: string): Promise<boolean> {
  const rows = await rowsOf(db, id);
  return rows.length > 0 && rows.every((r) => r.answered_at != null);
}

/**
 * The answers as the API's batch result lines. An answer `{ "refused": "why" }` is an errored line (the product is
 * dropped from the build with that reason, as when the API refuses one).
 */
export async function sessionBatchResults(db: Db, id: string, model: string): Promise<BatchLine[]> {
  return (await rowsOf(db, id)).filter((r) => r.answered_at != null).map((r) => toLine(r.custom_id, r.answer, model));
}

export function toLine(custom_id: string, answer: unknown, model: string): BatchLine {
  const a = answer as { refused?: unknown; content?: unknown } | null;
  if (!a || typeof a !== "object" || typeof a.refused === "string" || !Array.isArray(a.content)) {
    return { custom_id, result: { type: "errored", error: { error: { message: typeof a?.refused === "string" ? "session: " + a.refused : "session: no answer" } } } };
  }
  return { custom_id, result: { type: "succeeded", message: { content: a.content as never, model, stop_reason: "end_turn",
    usage: { input_tokens: 0, output_tokens: 0 } } } };
}
