import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { AD_LIST_PLATFORMS, PLATFORM_RULES, platformHash, platformPhone, prepareLists } from "../../supabase/functions/_shared/customer/ad-lists";
import { consentWords } from "../../supabase/functions/_shared/customer/consent-words";
import { adListsNight } from "../../supabase/functions/_shared/customer/night";
import { sealCustomer, sealMarketing } from "../../supabase/functions/_shared/customer/record";
import { sealingKey } from "../../supabase/functions/_shared/crypto/sealed";

/** Lists for ads, prepared and off (31 Dec 2026). Invented people. */
const KEY = sealingKey(btoa(String.fromCharCode(...Array.from({ length: 32 }, (_, i) => i * 7 + 3))))!;
const sha = (t: string) => createHash("sha256").update(t).digest("hex");
const person = async (store: string, n: number, recent = false) => { const phone_hash = sha("person" + n), phone = "9665" + String(10000000 + n); return { phone, row: { phone_hash, marketing_box: await sealMarketing(phone, store, phone_hash, KEY), recent_buyer: recent } }; };

describe("each platform's own hash", () => {
  it("writes the phone as each platform demands: digits only for Meta and Snapchat, with the plus for TikTok", async () => {
    expect(platformPhone("meta", "966512345678")).toBe("966512345678"); expect(platformPhone("snapchat", "+966512345678")).toBe("966512345678"); expect(platformPhone("tiktok", "966512345678")).toBe("+966512345678");
    expect(await platformHash("meta", "966512345678")).toBe(sha("966512345678")); expect(await platformHash("tiktok", "966512345678")).toBe(sha("+966512345678"));
    expect(await platformHash("meta", "966512345678")).not.toBe(await platformHash("tiktok", "966512345678"));
    // Meta's own example on its page: (650)555-1212 with the country code is 16505551212.
    expect(platformPhone("meta", "16505551212")).toBe("16505551212");
  });
  it("leaves off a number that is not a whole international number, and never hashes a local form", async () => {
    for (const bad of ["0512345678", "512345678", "", "9665123x5678", "00966512345678", "٩٦٦٥١٢٣٤٥٦٧٨"]) { expect(platformPhone("meta", bad)).toBeNull(); expect(await platformHash("tiktok", bad)).toBeNull(); }
  });
  it("makes lists only for the platforms the second tick names in its own words", () => {
    const words = consentWords().ads, named: Record<string, string> = { meta: "ميتا", tiktok: "تيك توك", snapchat: "سناب شات" };
    expect([...AD_LIST_PLATFORMS].sort()).toEqual(Object.keys(named).sort());
    for (const p of AD_LIST_PLATFORMS) expect(words).toContain(named[p]);
    expect(Object.keys(PLATFORM_RULES).sort()).toEqual([...AD_LIST_PLATFORMS].sort());
  });
});

describe("preparing a list", () => {
  it("hands out nobody while the switch is off, in a store without the boxes, or without the key", async () => {
    const asked: string[] = [], rpc = async (fn: string) => { asked.push(fn); return []; };
    expect(await prepareLists({ rpc, recordKey: KEY }, "sa")).toEqual({ store: "sa", state: "off", people: 0, unreadable: 0, lists: [] });
    expect((await prepareLists({ rpc, recordKey: KEY }, "eg")).state).toBe("not_this_store");
    expect((await prepareLists({ rpc, recordKey: null }, "sa")).state).toBe("no_key");
    expect(asked).toEqual(["ad_list_people"]);
    expect((await prepareLists({ rpc: async () => { throw new Error("rpc_ad_list_people_404: not found"); }, recordKey: KEY }, "sa")).state).toBe("waiting for its migration");
  });
  it("counts by default; gives the hashes only when asked; recent buyers go to the leave-out list; a box that does not open is left off", async () => {
    const a = await person("sa", 1), b = await person("sa", 2, true), other = await person("ae", 3);
    const rpc = async () => [a.row, b.row, { ...other.row }, { phone_hash: sha("x"), marketing_box: null }];
    const counts = await prepareLists({ rpc, recordKey: KEY }, "sa");
    expect(counts).toMatchObject({ state: "ready", people: 2, unreadable: 1 });
    expect(counts.lists.map((l) => [l.platform, l.show, l.leave_out, l.too_small])).toEqual([["meta", 1, 1, false], ["tiktok", 1, 1, true], ["snapchat", 1, 1, false]]);
    expect(JSON.stringify(counts)).not.toMatch(/[0-9a-f]{64}|9665/);
    const full = await prepareLists({ rpc, recordKey: KEY }, "sa", { withHashes: true });
    expect(full.lists[0]!.hashes).toEqual({ show: [sha(a.phone)], leave_out: [sha(b.phone)] });
    expect(full.lists[1]!.hashes).toEqual({ show: [sha("+" + a.phone)], leave_out: [sha("+" + b.phone)] });
    expect(JSON.stringify(full)).not.toContain(a.phone);
    const all = await prepareLists({ rpc, recordKey: KEY }, "sa", { leaveOutRecent: false });
    expect(all.lists[0]).toMatchObject({ show: 2, leave_out: 0 });
  });
  it("cannot open the delivery details: the list reads the marketing box alone", async () => {
    const h = sha("person9"), service = await sealCustomer({ name: "سارة", phone: "966512345678", region: null, city: "الرياض", address: "حي" }, "sa", h, KEY);
    expect(await prepareLists({ rpc: async () => [{ phone_hash: h, marketing_box: service, recent_buyer: false }], recordKey: KEY }, "sa")).toMatchObject({ people: 0, unreadable: 1 });
  });
  it("talks to no platform: the files that make and mark the lists make no request at all", () => {
    for (const f of ["supabase/functions/_shared/customer/ad-lists.ts", "supabase/functions/_shared/customer/night.ts"]) {
      const code = readFileSync(f, "utf8").replace(/\/\/.*$/gm, "").replace(/\/\*[\s\S]*?\*\//g, "");
      expect(code).not.toMatch(/fetch\(|https?:\/\/|XMLHttpRequest|WebSocket|graph\.facebook|business-api\.tiktok|adsapi\.snapchat/);
    }
  });
});

describe("the nightly marking", () => {
  it("says what it marked, in counts, and waits quietly for its migration", async () => {
    expect(await adListsNight({ rpc: (async () => ({ to_remove: 0, waiting_removal: 0 })) as never }, "sa")).toBe("nothing due");
    expect(await adListsNight({ rpc: (async () => ({ to_remove: 2, waiting_removal: 5 })) as never }, "sa")).toBe("marked to take off the ad lists 2, waiting to be taken off 5");
    expect(await adListsNight({ rpc: (async () => { throw new Error("rpc_404: x"); }) as never }, "sa")).toBe("waiting for its migration");
  });
});
