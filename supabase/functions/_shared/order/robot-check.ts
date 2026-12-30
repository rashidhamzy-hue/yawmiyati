// Cloudflare Turnstile, the free invisible robot check, on ordering and on the message form. OFF until the owner switches it
// on in the admin page (order_safety). It is one sign among others and never stops an order alone:
//   ok           Cloudflare says a person            failed       Cloudflare says a robot, or a token made for another page
//   missing      no token, or an old one             unavailable  Cloudflare did not answer, or our secret is not set: no sign at all
// The secret key is a function secret (TURNSTILE_SECRET_KEY); without it every answer is "unavailable" and orders pass.
export type RobotState = "ok" | "failed" | "missing" | "unavailable";
export type RobotAction = "order" | "message";
const VERIFY = "https://challenges.cloudflare.com/turnstile/v0/siteverify";

export async function checkRobot(token: unknown, d: { secret: string | null; action: RobotAction; hosts: readonly string[]; address?: string; fetch?: typeof fetch }): Promise<RobotState> {
  if (!d.secret) return "unavailable";
  if (typeof token !== "string" || !token || token.length > 2048) return "missing";
  // An order is answered within about two seconds: Cloudflare gets one and a half of them, and no answer is no sign.
  try {
    const r = await (d.fetch ?? fetch)(VERIFY, { method: "POST", redirect: "error", signal: AbortSignal.timeout(d.action === "order" ? 1500 : 4000), headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ secret: d.secret, response: token, ...(d.address ? { remoteip: d.address } : {}) }) });
    if (!r.ok) return "unavailable";
    const a = await r.json() as { success?: unknown; action?: unknown; hostname?: unknown; "error-codes"?: unknown };
    if (a.success === true) return a.action === d.action && typeof a.hostname === "string" && d.hosts.includes(a.hostname) ? "ok" : "failed";
    const codes = Array.isArray(a["error-codes"]) ? a["error-codes"] : [];
    // A token is good once and for five minutes: a slow or repeated try is not a robot.
    if (codes.includes("timeout-or-duplicate")) return "missing";
    return codes.includes("invalid-input-response") ? "failed" : "unavailable";
  } catch { return "unavailable"; }
}
/** Is the check on for this action? Any doubt is "off": the check never stands between a customer and the store. */
export async function robotState(rpc: (fn: string, args: Record<string, unknown>) => Promise<unknown>, token: unknown, d: Parameters<typeof checkRobot>[1]): Promise<RobotState | null> {
  try {
    const on = await rpc("public_robot_check", {}) as { orders?: unknown; messages?: unknown } | null;
    return on && (d.action === "order" ? on.orders : on.messages) === true ? await checkRobot(token, d) : null;
  } catch { return null; }
}
