// The few Telegram Bot API calls the owner's channel uses (https://core.telegram.org/bots/api). The token stays in the
// function's secrets and is never logged: an error carries Telegram's own words only.
export type Button = { text: string; data: string };
export type Out = { text: string; buttons?: Button[][] };
export type Answer<T = unknown> = { ok: true; result: T } | { ok: false; error: string; code: number; wait: number | null };
export type Entity = { type: string; offset: number; length: number; [k: string]: unknown };
export const esc = (s: unknown): string => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const plain = (html: string) => html.replace(/<\/?b>/g, "").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
const keyboard = (b?: Button[][]) => ({ reply_markup: { inline_keyboard: (b ?? []).map((row) => row.map((x) => ({ text: x.text, callback_data: x.data }))) } });
const NO_PREVIEW = { link_preview_options: { is_disabled: true } };

export function telegram(token: string, f: typeof fetch = fetch) {
  async function call<T = unknown>(method: string, body: Record<string, unknown>): Promise<Answer<T>> {
    try {
      const res = await f(`https://api.telegram.org/bot${token}/${method}`, { method: "POST", redirect: "error", signal: AbortSignal.timeout(15_000), headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
      const a = await res.json().catch(() => null) as { ok?: boolean; result?: T; description?: string; parameters?: { retry_after?: number } } | null;
      if (res.ok && a?.ok) return { ok: true, result: a.result as T };
      return { ok: false, code: res.status, error: `telegram_${res.status} ${(a?.description ?? "").slice(0, 120)}`.trim(), wait: a?.parameters?.retry_after ?? null };
    } catch { return { ok: false, code: 0, error: "telegram_not_reached", wait: null }; }
  }
  return {
    call,
    async send(chat: number, m: Out): Promise<Answer<{ message_id: number }>> {
      const body = { chat_id: chat, ...NO_PREVIEW, ...(m.buttons?.length ? keyboard(m.buttons) : {}) };
      const a = await call<{ message_id: number }>("sendMessage", { ...body, text: m.text, parse_mode: "HTML" });
      // A text Telegram cannot format is still delivered, without the bold.
      return !a.ok && a.code === 400 && /parse|entit/i.test(a.error) ? call("sendMessage", { ...body, text: plain(m.text) }) : a;
    },
    /** A picture or a video by its address, ready to save and post. Telegram fetches at most 20 MB itself; a bigger file arrives as a link. */
    async sendFile(chat: number, file: string, text: string): Promise<Answer<{ message_id: number }>> {
      const photo = /\.(jpe?g|png|webp)(\?|$)/i.test(file), a = await call<{ message_id: number }>(photo ? "sendPhoto" : "sendVideo", { chat_id: chat, [photo ? "photo" : "video"]: file, caption: text, parse_mode: "HTML" });
      return !a.ok && a.code === 400 ? this.send(chat, { text: `${text}\n\nFile: ${esc(file)}` }) : a;
    },
    /** Same text with something added at the end: `entities` keeps the bold of the first part. */
    edit: (chat: number, id: number, text: string, entities: Entity[] | undefined, buttons?: Button[][]) => call("editMessageText", { chat_id: chat, message_id: id, text, ...(entities?.length ? { entities } : {}), ...NO_PREVIEW, ...keyboard(buttons) }),
    toast: (id: string, text?: string) => call("answerCallbackQuery", { callback_query_id: id, ...(text ? { text: text.slice(0, 190) } : {}) }),
  };
}
export type Telegram = ReturnType<typeof telegram>;

const hex = (b: ArrayBuffer) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
export const sha256 = async (s: string) => hex(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)));
export async function hmac(key: string, text: string): Promise<string> {
  const k = await crypto.subtle.importKey("raw", new TextEncoder().encode(key), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return hex(await crypto.subtle.sign("HMAC", k, new TextEncoder().encode(text)));
}
/** What Telegram must send in X-Telegram-Bot-Api-Secret-Token. Derived from the token, so there is one secret to keep. */
export const webhookSecret = (token: string) => hmac(token, "yawmiyati-webhook");
/** Eight letters and digits without the ones that look alike. */
const LETTERS = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
export function newCode(): string {
  let out = ""; while (out.length < 8) for (const b of crypto.getRandomValues(new Uint8Array(16))) if (b < 248 && out.length < 8) out += LETTERS[b % 31];
  return out;
}
export const typedCode = (s: string): string | null => /^[A-HJKMNP-Z2-9]{8}$/.exec(s.trim().toUpperCase().replace(/[\s-]/g, ""))?.[0] ?? null;
