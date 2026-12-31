import { cleanup, fireEvent, render, waitFor } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it } from "vitest";
import { StopMessages } from "@/components/store/StopMessages";
import { stopMessages, stopTokenOf } from "@/lib/store/my-data";
import { shopCopy } from "@/lib/store/shop-copy";
import { MESSAGE_KINDS, MESSAGE_VERSION, MESSAGE_WORDS, messageText, stopLink } from "../../supabase/functions/_shared/customer/message-words";
import { remindersNight } from "../../supabase/functions/_shared/customer/night";
import { stopMessages as stopOnServer } from "../../supabase/functions/_shared/customer/take-back";
import { BRAND, BRAND_ORIGIN } from "../../supabase/functions/_shared/brand";

/** Messages to customers, prepared and off (31 Dec 2026): the sentences, the stop link, and that nothing here can send. */
const TOKEN = "11111111-2222-4333-8444-555555555555";
afterEach(() => { cleanup(); window.history.replaceState(null, "", "/"); });

describe("the three sentences", () => {
  it("each names the store, carries its link, and ends with the way to stop", () => {
    for (const kind of MESSAGE_KINDS) {
      const text = messageText("sa", { id: "x", kind, about: kind === "after_delivery" ? "SA-8100001" : "soap-1", title: "صابون سائل", stop_token: TOKEN })!;
      expect(text).toContain(BRAND.nameAr); expect(text.split("\n").at(-1)).toBe("لإيقاف هذه الرسائل: " + stopLink("sa", TOKEN));
      expect(text).toContain(kind === "after_delivery" ? BRAND_ORIGIN + "/sa/help" : BRAND_ORIGIN + "/sa/p/soap-1");
      expect(text).toContain(kind === "after_delivery" ? "SA-8100001" : "«صابون سائل»");
    }
    expect(stopLink("ae", TOKEN)).toBe(BRAND_ORIGIN + "/ae/info/privacy?stop=" + TOKEN);
  });
  it("promises nothing: no price, percent, saving, hurry, WhatsApp, or feminine address", () => {
    for (const kind of MESSAGE_KINDS) {
      const text = MESSAGE_WORDS[MESSAGE_VERSION]![kind]({ brand: "م", about: "س", link: "ل" });
      expect(text).not.toMatch(/[0-9٠-٩]|%|٪|خصم|تخفيض|وفّر|توفير|عرض|سارع|الآن فقط|ينتهي|محدود|واتساب|لكِ|طلبكِ|احتجتِ|اكتبي|تجدينه/);
    }
  });
  it("writes no message it cannot write honestly", () => {
    expect(messageText("sa", { id: "x", kind: "back", about: "soap-1", title: null, stop_token: TOKEN })).toBeNull();
    expect(messageText("sa", { id: "x", kind: "refill", about: "soap-1", title: "  ", stop_token: TOKEN })).toBeNull();
    expect(messageText("sa", { id: "x", kind: "after_delivery", about: "SA-8100001", title: null, stop_token: "no" })).toBeNull();
    expect(messageText("xx", { id: "x", kind: "after_delivery", about: "SA-8100001", title: null, stop_token: TOKEN })).toBeNull();
    expect(messageText("sa", { id: "x", kind: "after_delivery", about: "SA-8100001", title: null, stop_token: TOKEN }, 99)).toBeNull();
  });
  it("has no sender: the files of the messages make no request and name no channel", () => {
    for (const f of ["message-words.ts", "night.ts"]) {
      const code = readFileSync("supabase/functions/_shared/customer/" + f, "utf8").replace(/\/\/.*$/gm, "").replace(/\/\*[\s\S]*?\*\//g, "");
      expect(code).not.toMatch(/fetch\(|XMLHttpRequest|WebSocket|graph\.facebook|twilio|api\.resend|whatsapp/i);
    }
  });
  it("the nightly step says off while it is off, and waits quietly for its migration", async () => {
    expect(await remindersNight({ rpc: (async () => ({ state: "off" })) as never }, "sa")).toBe("off");
    expect(await remindersNight({ rpc: (async () => ({ state: "on", after_delivery: 2, refill: 1, dropped: 0 })) as never }, "sa")).toBe("planned: after delivery 2, refill 1; dropped 0");
    expect(await remindersNight({ rpc: (async () => { throw new Error("rpc_404: x"); }) as never }, "sa")).toBe("waiting for its migration");
  });
});

describe("the stop link", () => {
  it("the server takes only a token of the right shape and answers whether it was one of ours", async () => {
    const asked: unknown[] = [], rpc = async (fn: string, a: Record<string, unknown>) => { asked.push([fn, a]); return a["p_token"] === TOKEN; };
    expect(await stopOnServer({ action: "stop", token: TOKEN }, { rpc })).toEqual({ http: 200, body: { status: "ok", stopped: true } });
    expect(await stopOnServer({ action: "stop", token: "11111111-2222-4333-8444-555555555556" }, { rpc })).toEqual({ http: 200, body: { status: "ok", stopped: false } });
    expect((await stopOnServer({ action: "stop", token: "'; drop" }, { rpc })).http).toBe(400); expect((await stopOnServer({ action: "stop" }, { rpc })).http).toBe(400);
    expect(asked).toHaveLength(2); expect(asked[0]).toEqual(["customer_reminder_stop", { p_token: TOKEN }]);
    expect((await stopOnServer({ action: "stop", token: TOKEN }, { rpc: async () => { throw new Error("rpc_404"); } })).http).toBe(503);
  });
  it("the browser reads the token from the address and fails closed on anything unexpected", async () => {
    expect(stopTokenOf("?stop=" + TOKEN)).toBe(TOKEN); expect(stopTokenOf("?stop=abc")).toBeNull(); expect(stopTokenOf("")).toBeNull();
    const answer = (status: number, body: unknown) => (async () => new Response(JSON.stringify(body), { status })) as unknown as typeof fetch;
    expect(await stopMessages(TOKEN, answer(200, { status: "ok", stopped: true }))).toBe("stopped");
    expect(await stopMessages(TOKEN, answer(200, { status: "ok", stopped: false }))).toBe("unknown");
    expect(await stopMessages(TOKEN, answer(200, { status: "ok" }))).toBe("unavailable"); expect(await stopMessages(TOKEN, answer(503, {}))).toBe("unavailable");
  });
  it("shows nothing without a token; with one, opening the page changes nothing and one outline button stops the messages", async () => {
    const calls: string[] = [], stop = async (t: string) => { calls.push(t); return "stopped" as const; };
    const none = render(<StopMessages market="sa" stop={stop} />);
    expect(none.container.innerHTML).toBe(""); cleanup();
    window.history.replaceState(null, "", "/sa/info/privacy?stop=" + TOKEN);
    const { container } = render(<StopMessages market="sa" stop={stop} />);
    await waitFor(() => expect(container.querySelector("[data-stop-button]")).toBeTruthy());
    expect(calls).toEqual([]);
    const button = container.querySelector("[data-stop-button]")!;
    expect(button.className).toContain("btn-outline"); expect(container.querySelector(".btn-primary")).toBeNull(); expect(button.textContent).toBe(shopCopy("sa").stopButton);
    fireEvent.click(button);
    await waitFor(() => expect(container.querySelector("[data-stop-messages=stopped]")).toBeTruthy());
    expect(calls).toEqual([TOKEN]); expect(container.textContent).toContain(shopCopy("sa").stopDone); expect(container.querySelector("[data-stop-button]")).toBeNull();
  });
  it("a link that is not ours points to the form on the same page", async () => {
    window.history.replaceState(null, "", "/sa/info/privacy?stop=" + TOKEN);
    const { container } = render(<StopMessages market="sa" stop={async () => "unknown"} />);
    await waitFor(() => expect(container.querySelector("[data-stop-button]")).toBeTruthy());
    fireEvent.click(container.querySelector("[data-stop-button]")!);
    await waitFor(() => expect(container.querySelector("[data-stop-said]")).toBeTruthy());
    expect(container.textContent).toContain(shopCopy("sa").stopUnknown);
  });
});
