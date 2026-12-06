// A fake of the Anthropic Messages API and Message Batches API for the brain's tests. It answers by the kind of prompt
// (research / page / pictures) and enforces what broke real runs on 29 Nov 2026:
//  - a request that sends `temperature` is rejected, as the current models do (#226);
//  - thinking counts toward max_tokens: a Haiku call without thinking disabled, or a Sonnet call without
//    "between_tools", returns stop_reason "max_tokens" and no text (#227).
type Block = Record<string, unknown>;
export type Reply = { content: Block[]; usage: Record<string, unknown>; stop_reason: string };
export type FakeAnthropic = ReturnType<typeof fakeAnthropic>;

const systemText = (body: Record<string, unknown>) => (typeof body.system === "string" ? body.system : ((body.system as { text?: string }[] | undefined)?.[0]?.text ?? ""));
const PAGE = { title: "منتج مميز", benefit_line: "يرتّب يومكِ بخطوة بسيطة.", description: "وصف عربي واضح.", bullets: ["فائدة أولى", "فائدة ثانية", "فائدة ثالثة"],
  seo: { title: "منتج مميز", meta_description: "وصف", slug: "product" }, category: "home", image_alt: ["صورة المنتج"], faq: [] };

export function fakeAnthropic(opts: {
  /** Batch status polls answered "in_progress" before a batch ends. */
  pollsBeforeEnd?: number;
  research?: (n: number, body: Record<string, unknown>) => Reply | null;
  page?: (n: number, body: Record<string, unknown>) => Reply | null;
  /** The picture sorter's answer (default: an empty object, i.e. no verdicts). */
  pictures?: (n: number, body: Record<string, unknown>) => Reply | null;
  /** custom_ids whose batch result is "errored" / "expired", or missing from the results file. */
  errored?: string[]; expired?: string[]; missing?: string[];
} = {}) {
  const calls = { research: 0, page: 0, pictures: 0, direct: 0, batchCreates: 0, batchPolls: 0, batchResults: 0, rejected: [] as string[] };
  const batches = new Map<string, { requests: { custom_id: string; params: Record<string, unknown> }[]; polls: number }>();
  const seen: Record<string, unknown>[] = [];

  function answer(body: Record<string, unknown>): Reply {
    const sys = systemText(body), model = String(body.model);
    const thinking = (body.thinking as { type?: string } | undefined)?.type;
    if ((/haiku/.test(model) && thinking !== "disabled") || (/sonnet/.test(model) && thinking !== "between_tools"))
      return { content: [{ type: "thinking", thinking: "…" }], usage: { input_tokens: 1000, output_tokens: Number(body.max_tokens ?? 0) }, stop_reason: "max_tokens" };
    if (sys.includes("market researcher")) {
      const n = ++calls.research;
      return opts.research?.(n, body) ?? { content: [{ type: "server_tool_use", name: "web_search", input: { query: "x" } },
        { type: "web_search_tool_result", content: [{ type: "web_search_result", url: `https://www.amazon.sa/dp/${n}` }] },
        { type: "text", text: JSON.stringify({ listings: [{ retailer: "amazon.sa", url: `https://www.amazon.sa/dp/${n}`, price: String(120 + n), currency: "SAR", match: "exact", confidence: 0.85 }], demand_signals: [{ source: "amazon", signal: "500 ratings" }], summary: "Sold on Amazon" }) }],
        usage: { input_tokens: 8000, output_tokens: 600, cache_read_input_tokens: 700, server_tool_use: { web_search_requests: 1 } }, stop_reason: "end_turn" };
    }
    if (sys.includes("product pages")) {
      const n = ++calls.page;
      return opts.page?.(n, body) ?? { content: [{ type: "text", text: JSON.stringify(PAGE) }], usage: { input_tokens: 3000, output_tokens: 1500 }, stop_reason: "end_turn" };
    }
    if (sys.includes("sort product pictures")) { const n = ++calls.pictures; return opts.pictures?.(n, body) ?? { content: [{ type: "text", text: "{}" }], usage: { input_tokens: 1500, output_tokens: 200 }, stop_reason: "end_turn" }; }
    return { content: [{ type: "text", text: "OK" }], usage: { input_tokens: 10, output_tokens: 2 }, stop_reason: "end_turn" };
  }

  const fetchImpl = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(String(input));
    if (url.hostname !== "api.anthropic.com") return new Response("unexpected host " + url.hostname, { status: 500 });
    const method = (init?.method ?? "GET").toUpperCase();
    const body = init?.body ? JSON.parse(String(init.body)) as Record<string, unknown> : {};
    // The search tool serves only some countries as a location (6 Dec 2026: "Country code OM is not supported"); Saudi works.
    const located = (params: Record<string, unknown>) => ((params["tools"] as { user_location?: { country?: string } }[] | undefined) ?? []).map((t) => t.user_location?.country).find((c) => c && c !== "SA");
    const check = (params: Record<string, unknown>): string | null => ("temperature" in params ? "`temperature` is deprecated for this model."
      : located(params) ? `tools.0.web_search_20250305: Country code ${located(params)} is not supported.` : null);
    if (url.pathname === "/v1/messages" && method === "POST") {
      calls.direct++; seen.push(body);
      const bad = check(body);
      if (bad) { calls.rejected.push(bad); return Response.json({ type: "error", error: { type: "invalid_request_error", message: bad } }, { status: 400 }); }
      return Response.json(answer(body));
    }
    if (url.pathname === "/v1/messages/batches" && method === "POST") {
      calls.batchCreates++;
      const requests = body.requests as { custom_id: string; params: Record<string, unknown> }[];
      for (const r of requests) if (!/^[a-zA-Z0-9_-]{1,64}$/.test(r.custom_id)) return Response.json({ type: "error", error: { type: "invalid_request_error", message: "custom_id: must match ^[a-zA-Z0-9_-]{1,64}$" } }, { status: 400 });
      const id = "msgbatch_" + (batches.size + 1);
      batches.set(id, { requests, polls: 0 });
      return Response.json({ id, type: "message_batch", processing_status: "in_progress", results_url: null, request_counts: { processing: requests.length, succeeded: 0, errored: 0, canceled: 0, expired: 0 } });
    }
    const m = /^\/v1\/messages\/batches\/([^/]+)(\/results)?$/.exec(url.pathname);
    if (m && method === "GET") {
      const b = batches.get(m[1]);
      if (!b) return Response.json({ type: "error", error: { type: "not_found_error", message: "no such batch" } }, { status: 404 });
      if (!m[2]) {
        calls.batchPolls++;
        const ended = b.polls++ >= (opts.pollsBeforeEnd ?? 1);
        return Response.json({ id: m[1], type: "message_batch", processing_status: ended ? "ended" : "in_progress", results_url: ended ? `https://api.anthropic.com/v1/messages/batches/${m[1]}/results` : null,
          request_counts: { processing: ended ? 0 : b.requests.length, succeeded: ended ? b.requests.length : 0, errored: 0, canceled: 0, expired: 0 } });
      }
      calls.batchResults++;
      // Results come back in no particular order: reversed here, so nothing may rely on the order of submission.
      const lines = [...b.requests].reverse().filter((r) => !(opts.missing ?? []).includes(r.custom_id)).map((r) => {
        seen.push(r.params);
        const bad = check(r.params);
        if (bad || (opts.errored ?? []).includes(r.custom_id)) return JSON.stringify({ custom_id: r.custom_id, result: { type: "errored", error: { type: "invalid_request_error", message: bad ?? "overloaded" } } });
        if ((opts.expired ?? []).includes(r.custom_id)) return JSON.stringify({ custom_id: r.custom_id, result: { type: "expired" } });
        return JSON.stringify({ custom_id: r.custom_id, result: { type: "succeeded", message: { model: r.params.model, ...answer(r.params) } } });
      });
      return new Response(lines.join("\n") + "\n", { status: 200 });
    }
    return new Response("unexpected " + method + " " + url.pathname, { status: 500 });
  }) as typeof fetch;
  return { fetchImpl, calls, batches, seen };
}
