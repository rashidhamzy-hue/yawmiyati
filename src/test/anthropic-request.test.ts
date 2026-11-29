import { describe, expect, it } from "vitest";
import { callClaude } from "../../supabase/functions/_shared/brain/anthropic";

describe("callClaude request body", () => {
  it("never sends temperature (current models reject it)", async () => {
    let sent: Record<string, unknown> = {};
    const fetchImpl = (async (_url: string, init: { body: string }) => {
      sent = JSON.parse(init.body);
      return new Response(JSON.stringify({ content: [{ type: "text", text: "OK" }], usage: { input_tokens: 5, output_tokens: 1 }, stop_reason: "end_turn" }), { status: 200 });
    }) as unknown as typeof fetch;
    const res = await callClaude({ apiKey: "sk-test", model: "claude-haiku-5-5", system: "s", user: "u", maxTokens: 5, temperature: 0.4, fetchImpl });
    expect(res.text).toBe("OK");
    expect("temperature" in sent).toBe(false);
    expect(sent.model).toBe("claude-haiku-5-5");
    // Thinking counts toward max_tokens; JSON calls turn it off (Haiku) or limit it to tool turns (Sonnet).
    expect(sent.thinking).toEqual({ type: "disabled" });
    expect(sent.output_config).toEqual({ effort: "medium" });
  });
  it("uses between_tools thinking for Sonnet", async () => {
    let sent: Record<string, unknown> = {};
    const fetchImpl = (async (_u: string, init: { body: string }) => { sent = JSON.parse(init.body);
      return new Response(JSON.stringify({ content: [{ type: "text", text: "{}" }], usage: {}, stop_reason: "end_turn" }), { status: 200 }); }) as unknown as typeof fetch;
    await callClaude({ apiKey: "k", model: "claude-sonnet-5-5", system: "s", user: "u", maxTokens: 8000, fetchImpl });
    expect(sent.thinking).toEqual({ type: "between_tools" });
  });
});
