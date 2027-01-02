// Posting on Instagram and Facebook through Meta's Graph API, after the owner's tap. Snapchat's and TikTok's posting programmes are
// closed to a store of our size, so those two always go to the owner's Telegram. Instagram reads the file from its address.
import { graph } from "./meta.ts";
import type { Network } from "./links.ts";
import { PlatformError } from "./platform.ts";

export type PostEnv = { token: string; page: string; instagram: string | null };
export type Send = { network: "instagram" | "facebook"; kind: "reel" | "story" | "picture"; file: string; text: string; ref: string | null };
const image = (file: string) => /\.(jpe?g|png|webp)(\?|$)/i.test(file);
/** `ref` kept from an earlier try goes on where that one stopped, so nothing is posted twice. */
export function poster(e: PostEnv, f: typeof fetch = fetch, wait: (ms: number) => Promise<void> = (ms) => new Promise((r) => setTimeout(r, ms))) {
  const user = graph(e.token, f); let page: Promise<ReturnType<typeof graph>> | null = null;
  const asPage = () => (page ??= user<{ access_token?: string }>("GET", `/${e.page}`, { fields: "access_token" }).then((a) => graph(a.access_token ?? e.token, f)));
  async function instagram(s: Send, keep: (ref: string) => Promise<unknown>): Promise<string> {
    if (!e.instagram) throw Error("instagram_not_connected");
    let box = s.ref?.startsWith("box:") ? s.ref.slice(4) : "";
    if (!box) { box = (await user<{ id: string }>("POST", `/${e.instagram}/media`, { ...(s.kind === "picture" ? {} : { media_type: s.kind === "reel" ? "REELS" : "STORIES" }), ...(image(s.file) ? { image_url: s.file } : { video_url: s.file }), ...(s.kind === "story" ? {} : { caption: s.text }) })).id; await keep("box:" + box); }
    for (let i = 0; ; i++) {
      const state = (await user<{ status_code?: string }>("GET", `/${box}`, { fields: "status_code" })).status_code;
      if (state === "FINISHED") return (await user<{ id: string }>("POST", `/${e.instagram}/media_publish`, { creation_id: box })).id;
      // The answer to an earlier publish was lost: it is out. Its own number is not known, so its views are not read.
      if (state === "PUBLISHED") return "";
      if (state === "ERROR" || state === "EXPIRED") { await keep(""); throw Error("instagram_refused_the_file"); }
      if (i >= 7) throw Error("instagram_still_preparing"); await wait(5000);
    }
  }
  async function facebook(s: Send, keep: (ref: string) => Promise<unknown>): Promise<string> {
    const call = await asPage(), edge = s.kind === "reel" ? "video_reels" : "video_stories";
    if (image(s.file)) {
      if (s.ref?.startsWith("sent:")) return s.ref.slice(5);
      // A picture post is out with one call. The mark kept first means: a lost answer is never sent a second time; the owner then looks.
      if (s.kind === "picture") { await keep("sent:"); const p = await call<{ id: string; post_id?: string }>("POST", `/${e.page}/photos`, { url: s.file, message: s.text, published: true }).catch(async (x) => { if (x instanceof PlatformError && !["not_reached", "down"].includes(x.code)) await keep(""); throw x; }); return p.post_id ?? p.id; }
      const photo = (await call<{ id: string }>("POST", `/${e.page}/photos`, { url: s.file, published: false })).id; await keep("sent:" + photo);
      return (await call<{ post_id?: string }>("POST", `/${e.page}/photo_stories`, { photo_id: photo })).post_id ?? photo;
    }
    let video = s.ref?.startsWith("box:") ? s.ref.slice(4) : "";
    if (!video) {
      const a = await call<{ video_id: string; upload_url: string }>("POST", `/${e.page}/${edge}`, { upload_phase: "start" });
      if (!/^https:\/\/rupload\.facebook\.com\//.test(a.upload_url)) throw Error("facebook_refused");
      const token = (await user<{ access_token?: string }>("GET", `/${e.page}`, { fields: "access_token" })).access_token ?? e.token;
      const up = await f(a.upload_url, { method: "POST", signal: AbortSignal.timeout(60_000), headers: { authorization: "OAuth " + token, file_url: s.file } }); if (!up.ok) throw Error("facebook_refused_the_file");
      video = a.video_id; await keep("box:" + video);
    }
    await call("POST", `/${e.page}/${edge}`, { upload_phase: "finish", video_id: video, ...(s.kind === "reel" ? { video_state: "PUBLISHED", description: s.text } : {}) });
    return video;
  }
  return {
    send: (s: Send, keep: (ref: string) => Promise<unknown>) => (s.network === "instagram" ? instagram : facebook)(s, keep),
    /** Only Facebook lets a post be deleted this way. */
    remove: async (ref: string) => void await (await asPage())("DELETE", `/${ref}`),
    async views(s: { network: Network; ref: string }): Promise<number | null> {
      try {
        if (s.network === "instagram") return Number((await user<{ data?: { values?: { value?: number }[] }[] }>("GET", `/${s.ref}/insights`, { metric: "views" })).data?.[0]?.values?.[0]?.value ?? NaN) || null;
        return Number((await (await asPage())<{ views?: number }>("GET", `/${s.ref}`, { fields: "views" })).views ?? NaN) || null;
      } catch { return null; }
    },
  };
}
export type Poster = ReturnType<typeof poster>;
