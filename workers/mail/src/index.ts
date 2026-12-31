// What Cloudflare calls. Nothing else is exported from here: Cloudflare reads every export of this file as a part of the program.
import { type Ctx, type Env, type Incoming, note, onEmail, sendWaiting } from "./program";
export default {
  email: (m: Incoming, env: Env, ctx: Ctx) => onEmail(m, env, ctx),
  scheduled: (_: unknown, env: Env, ctx: Ctx) => { ctx.waitUntil(sendWaiting(env).catch(() => note("sending_failed"))); },
};
