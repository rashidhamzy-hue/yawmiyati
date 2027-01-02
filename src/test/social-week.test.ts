import { describe, expect, it } from "vitest";
import { planDay, offerText, type SocialFacts } from "../../supabase/functions/_shared/ads/social";
import { openPlaces, planWeek, postPicture, saysPrice, type Material } from "../../supabase/functions/_shared/ads/social-week";
import { poster } from "../../supabase/functions/_shared/ads/posting";
import { languageFindings } from "../../supabase/functions/_shared/brain/language-rules";
import { QUESTIONS, type GuideQuestion } from "../../supabase/functions/_shared/ads/guide-questions";

// The week of free posts: four Reels, two picture posts, one story a day. Made-up products.
const DAY = "2027-01-18", day = (i: number) => new Date(Date.parse(DAY) + i * 86_400_000).toISOString().slice(0, 10);
const places = (theme: "ramadan" | "everyday"): NonNullable<SocialFacts["week"]> => Array.from({ length: 7 }, (_, i) => i).flatMap((i) => { const d = new Date(day(i)).getUTCDay(), w = (kind: "reel" | "story" | "picture") => ({ day: day(i), kind, store: "sa" as const, goes_at: day(i) + "T18:00:00Z", theme }); return [w("story"), ...([0, 2, 4, 6].includes(d) ? [w("reel")] : []), ...([1, 5].includes(d) ? [w("picture")] : [])]; });
const F = (x: Partial<SocialFacts> = {}): SocialFacts => ({ day: DAY, networks: { instagram: "api", facebook: "api", snapchat: "hand", tiktok: "hand" }, stores: [{ store: "sa", live: true, daily: [], deals: [] }], recent: [], sends: [], week: places("everyday"), drafts: [], ...x });
const p = (n: number, title: string, category: string, x: Partial<Material> = {}): Material => ({ id: "L" + n, slug: "item-" + n, title, benefit: "يسهّل عليك يومك في البيت.", image: n % 2 ? `11111111-2222-3333-4444-55555555555${n % 10}.webp` : `studio-11111111-2222-3333-4444-55555555555${n % 10}.jpg`, category, ramadan: false, ...x });
const SHELF = [p(1, "قطاعة خضار يدوية", "kitchen"), p(2, "مكنسة لاسلكية", "appliances"), p(3, "كشاف شمسي للفناء", "home"), p(4, "مروحة مكتب", "appliances"), p(5, "خيمة رحلات", "home"), p(6, "قدر كهربائي 5 لتر", "kitchen"), p(7, "سماعة بلوتوث", "home"), p(8, "خلاط محمول", "kitchen"), p(9, "رأس دش", "home"), p(10, "فانوس رمضان", "home", { ramadan: true }), p(11, "ناموسية سرير", "home"), p(12, "غسالة صغيرة", "appliances")];

describe("the drafts of a week", () => {
  it("fill the two picture posts and the seven stories, each with another product and another tip; a Reel is never a draft", () => {
    const d = planWeek(F(), { sa: SHELF }); expect(d.filter((x) => x.kind === "picture")).toHaveLength(2); expect(d.filter((x) => x.kind === "story")).toHaveLength(7); expect(d.some((x) => x.kind === "reel")).toBe(false);
    expect(new Set(d.map((x) => x.listing)).size).toBe(9); expect(new Set(d.map((x) => x.text.split("\n")[0])).size).toBe(9); expect(new Set(d.map((x) => x.dedupe)).size).toBe(9);
    expect(3 * d.filter((x) => x.topic === "selling").length).toBeLessThanOrEqual(13);
  });
  it("say only approved words: a guide's own question and answer beside a product it speaks of, or the product's own line; no price anywhere", () => {
    const known = new Map(Object.values(QUESTIONS).flatMap((b) => Object.values(b as Record<string, GuideQuestion>)).map((q) => [q.q, q]));
    for (let w = 0; w < 6; w++) for (const x of planWeek(F({ day: day(w * 7), week: places("everyday").map((s) => ({ ...s, day: new Date(Date.parse(s.day) + w * 604_800_000).toISOString().slice(0, 10) })) }), { sa: SHELF })) {
      const own = SHELF.find((s) => s.id === x.listing)!, lines = x.text.split("\n"); expect(languageFindings(x.text, "sa")).toEqual([]); expect(saysPrice(x.text)).toBe(false); expect([x.price, x.was]).toEqual([null, null]);
      if (x.source === "guide") { const q = known.get(lines[0]!)!; expect(lines[1]).toBe(q.a); expect(own.title).toMatch(q.needs!); } else expect(lines.slice(0, 2)).toEqual([own.title, own.benefit]);
      expect(x.file).toBe("https://souqhana.com" + postPicture(own.image)); expect(x.file).toMatch(/\.jpg$/);
    }
  });
  it("show a product the tip really speaks of: no lunch box beside pot sizes, no Wi-Fi aerial beside an air bed", () => {
    for (const [category, title] of [["kitchen", "صندوق غداء كهربائي بسعة 1 لتر"], ["home", "مقوّي واي فاي بـ 4 هوائيات"], ["organize", "زجاجة ماء 600 مل مع منظّم حبوب أسبوعي"]] as const)
      expect(planWeek(F(), { sa: [{ id: "x", slug: "x", title, benefit: null, image: "a.jpg", category, ramadan: false }] })).toEqual([]);
  });
  it("Ramadan things lead in the weeks before it, and wait outside them", () => {
    expect(planWeek(F(), { sa: SHELF }).some((x) => x.listing === "L10")).toBe(false);
    expect(planWeek(F({ week: places("ramadan") }), { sa: SHELF }).find((x) => x.kind === "picture")!.listing).toBe("L10");
  });
  it("leave a place empty rather than fill it with something untrue, and never fill one twice", () => {
    expect(planWeek(F(), { sa: [p(1, "قطاعة خضار", "kitchen", { benefit: "الآن بسعر 99 ريال" })] }).filter((x) => x.source === "product")).toEqual([]); expect(planWeek(F(), {})).toEqual([]);
    const drafts = planWeek(F(), { sa: SHELF }); expect(openPlaces(F({ drafts }))).toEqual([]); expect(planWeek(F({ drafts }), { sa: SHELF })).toEqual([]);
  });
});
describe("a day", () => {
  const drafts = planWeek(F(), { sa: SHELF });
  it("asks for its own drafts only, and the day's offer takes the story's place while at most one in three sells", () => {
    const x = planDay(F({ drafts }), []); expect(x.posts.map((q) => q.kind).sort()).toEqual(["picture", "story"]); expect(x.posts.every((q) => q.dedupe.endsWith(DAY))).toBe(true); expect(x.posts.some((q) => "day" in q)).toBe(false);
    const daily = [{ id: "D", slug: "d", title: "منظم أدراج", image: SHELF[0]!.image, price: 14900, was: 19900 }], past = Array.from({ length: 9 }, (_, i) => ({ day: "2027-01-10", topic: "useful", video: "v" + i, kind: "reel", state: "approved" }));
    const y = planDay(F({ drafts, recent: past, stores: [{ store: "sa", live: true, daily, deals: [] }] }), []); const story = y.posts.filter((q) => q.kind === "story"); expect(story).toHaveLength(1); expect(story[0]!.source).toBe("daily_offer"); expect(story[0]!.text).toContain("سعر اليوم 18 يناير"); expect(story[0]!.text).not.toContain("بدل");
    expect(planDay(F({ drafts, stores: [{ store: "sa", live: false, daily, deals: [] }] }), [])).toEqual({ posts: [], lines: [], deals: [] });
  });
  it("an old price is never written in Saudi Arabia", () => { const o = { id: "D", slug: "d", title: "منظم", image: "x", price: 14900, was: 19900 }; expect(offerText(o, "sa", true)).not.toContain("بدل"); expect(offerText(o, "ae", true)).toContain("بدل"); });
});
describe("a picture post on Instagram and Facebook", () => {
  const post = { kind: "picture" as const, file: "https://souqhana.com/media/j/a.webp.jpg", text: "نص", ref: null };
  const face = (photos: () => Response) => { const calls: [string, Record<string, unknown>][] = []; const f = (async (u: string, i: RequestInit) => { const path = new URL(u).pathname.replace(/^\/v[\d.]+/, ""); calls.push([i.method + " " + path, i.body ? JSON.parse(String(i.body)) : {}]);
    if (path.endsWith("/photos")) return photos(); if (path === "/page") return Response.json({ access_token: "t" }); if (path === "/box1") return Response.json({ status_code: "FINISHED" }); return Response.json({ id: path.endsWith("/media") ? "box1" : "out1" }); }) as unknown as typeof fetch; return { calls, p: poster({ token: "t", page: "page", instagram: "ig" }, f, async () => {}) }; };
  it("goes out as a photo with its words, once", async () => {
    const a = face(() => Response.json({ id: "1", post_id: "page_1" })), kept: string[] = []; expect(await a.p.send({ ...post, network: "instagram" }, async (r) => kept.push(r))).toBe("out1"); expect(a.calls.find(([c]) => c === "POST /ig/media")![1]).toEqual({ image_url: post.file, caption: "نص" });
    expect(await a.p.send({ ...post, network: "facebook" }, async (r) => kept.push(r))).toBe("page_1"); expect(a.calls.find(([c]) => c === "POST /page/photos")![1]).toEqual({ url: post.file, message: "نص", published: true });
  });
  it("a lost answer is never sent a second time; a clear refusal may be tried again", async () => {
    let ref: string | null = null; const keep = async (r: string) => { ref = r; }, lost = face(() => { throw Error("gone"); }); await expect(lost.p.send({ ...post, network: "facebook" }, keep)).rejects.toThrow(); expect(ref).toBe("sent:");
    expect(await lost.p.send({ ...post, network: "facebook", ref }, keep)).toBe(""); expect(lost.calls.filter(([c]) => c === "POST /page/photos")).toHaveLength(1);
    const no = face(() => Response.json({ error: { code: 100, message: "bad" } }, { status: 400 })); await expect(no.p.send({ ...post, network: "facebook" }, keep)).rejects.toThrow(); expect(ref).toBe("");
  });
});
