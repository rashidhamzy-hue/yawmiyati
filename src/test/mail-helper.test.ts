import { describe, expect, it } from "vitest";
import { languageFindings } from "../../supabase/functions/_shared/brain/language-rules";
import { mailHelper } from "../../supabase/functions/_shared/mail/helper.gen.js";
import * as entry from "../../scripts/mail/helper-entry";
import { AR } from "../../supabase/functions/_shared/mail/words";
import { MARKETS } from "../../supabase/functions/_shared/mail/sort";
const flat = (v: unknown, path = ""): string[] => typeof v === "string" ? [path + "=" + v] : typeof v === "function" ? [path + "()"] : v && typeof v === "object" ? Object.entries(v).flatMap(([k, x]) => flat(x, path + "." + k)) : [path + "=" + String(v)];
describe("the helper inside the mail function", () => {
  it("is the same helper as in the store, in every store and both languages", () => { for (const m of MARKETS) for (const voice of ["std", "en", "sa", "ae", "om", "eg", "iq"] as const) { expect(flat(mailHelper.dialectOf(m, voice))).toEqual(flat(entry.mailHelper.dialectOf(m, voice))); expect(flat(mailHelper.spokenService(m, voice))).toEqual(flat(entry.mailHelper.spokenService(m, voice))); } });
  it("the few new words are plain, standard and never feminine", () => { for (const [k, v] of Object.entries(AR)) { const t = typeof v === "function" ? v("SA-C100001") : v; expect(languageFindings(t, "sa", { address: true }), k).toEqual([]); expect(t).not.toContain("واتساب"); } });
});
