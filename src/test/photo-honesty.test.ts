import { existsSync, readdirSync, readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { photoHonesty } from "../../supabase/functions/_shared/brain/photo-honesty";

// deno-lint-ignore no-explicit-any
type Any = any;
const dir = "docs/handoff/corrections/";
const read = (f: string) => JSON.parse(readFileSync(f, "utf8")) as Any[];
const order = read(dir + "order.json") as [string, number][][];
const saved = readdirSync(dir).filter((f) => /^c\d\d\.json$/.test(f)).sort().flatMap((f) => read(dir + f));
const two = "docs/handoff/corrections-2/";
const order2 = read(two + "order.json") as [string, number][][];
const saved2 = readdirSync(two).filter((f) => /^c\d\d\.json$/.test(f)).sort().flatMap((f) => read(two + f));
const issues = (page: string, source: string) => photoHonesty(page, source).map((x) => x.issue);

test("a plug type is named only when a photo, a label or the data shows it", () => {
  expect(issues("ما نوع القابس؟ قابس بريطاني بثلاثة أطراف.", "كهربائي 220 فولت")).toEqual(["plug_type_not_confirmed"]);
  expect(issues("ما نوع القابس؟ قابس بريطاني بثلاثة أطراف.", "photo 3: British three-pin plug")).toEqual([]);
  expect(issues("السلك بقابس أوروبي.", "photo 2: British three-pin plug")).toEqual(["plug_type_not_confirmed"]);
  expect(issues("قد يختلف شكل القابس، وقد تحتاج إلى محوّل مقابس.", "كهربائي")).toEqual([]);
  expect(issues("هل يناسب القابس البريطاني؟ يحتاج إلى محوّل.", "كهربائي")).toEqual([]);
});
test("a random colour is said on the page", () => {
  expect(issues("ممسحة خفيفة للأرضيات.", "اللون: عشوائي")).toEqual(["random_colour_not_said"]);
  expect(issues("ممسحة خفيفة. قد يصلك لون آخر من ألوانها.", "اللون: عشوائي")).toEqual([]);
  expect(issues("اللون: قد يختلف عن الصورة", "random color")).toEqual([]);
  // A set's text names a second product with its own colour: only the photos can tell which one arrives.
  expect(issues("غطاء طاولة شفاف", "اللون: عشوائي الشحن USB. اللون شفاف بالكامل")).toEqual([]);
});
test("a heating device for 110 volts only never passes", () => {
  expect(issues("مكواة شعر كهربائية", "الجهد 110 فولت")).toEqual(["heater_for_110_volts"]);
  expect(issues("مكواة شعر كهربائية", "الجهد 110-240V")).toEqual([]);
  expect(issues("مكواة شعر كهربائية", "110 فولت أو 220 فولت")).toEqual([]);
  expect(issues("مصباح كهربائي", "110 فولت")).toEqual([]);
});
test("a device that heats from the wall needs 220 to 240 volts in the data, on its label or by its plug", () => {
  const t = (title: string, source: string, page = title) => photoHonesty(page, source, { title }).map((x) => x.issue);
  expect(t("مدفأة كهربائية 2000 واط بعجلات", "2000W, standard three socket")).toEqual(["heater_voltage_unknown"]);
  expect(t("ممسحة بخارية بقوة 1250 واط", "RAF 1250 واط")).toEqual(["heater_voltage_unknown"]);
  expect(t("مدفأة كهربائية 2000 واط", "الجهد: 220-240V")).toEqual([]);
  expect(t("مدفأة كهربائية 2000 واط", "220 فولت")).toEqual([]);
  expect(t("مدفأة كهربائية 2000 واط", "photo 3: British three-pin plug")).toEqual([]);
  expect(t("مكواة شعر كهربائية", "110 فولت")).toEqual(["heater_for_110_volts"]);
  expect(t("مكواة شعر لاسلكية ببطارية", "تعمل بالكهرباء")).toEqual([]);
  expect(t("ورق القلاية الهوائية", "للقلاية الكهربائية")).toEqual([]);
  expect(t("مصباح كهربائي 20 واط", "20 واط")).toEqual([]);
});
test("the search texts promise no number that the page and the data do not give", () => {
  const n = (search: string) => photoHonesty("سيارة كهربائية للأطفال ببطارية 6 فولت", "6V", { search }).map((x) => x.issue);
  expect(n("سيارة ببطارية 12 فولت")).toEqual(["search_text_adds_number"]);
  expect(n("سيارة ببطارية 6 فولت بعجلتين 2")).toEqual([]);
});

test("every one of the 445 live pages has one answer, in its own store", () => {
  const want = order.flat().map(([s, p]) => `${s} ${p}`), have = saved.map((e) => `${e.store} ${e.id}`);
  expect(want.length).toBe(445);
  expect(new Set(want).size).toBe(445);
  expect([...have].sort()).toEqual([...want].sort());
});
test("each answer changes what it says it changes", () => {
  const bad: string[] = [];
  for (const e of saved) {
    const w = `${e.store} ${e.id}: `, pics = [e.main, ...(e.gallery ?? [])].filter(Boolean);
    if ((e.why ?? "").length < 15) bad.push(w + "no reason");
    if (["off", "none"].includes(e.result) && (e.page || e.main)) bad.push(w + "changes something");
    if (["fix", "varies"].includes(e.result) && !e.page) bad.push(w + "changes nothing");
    if (e.result === "picture" && !e.main) bad.push(w + "no new picture");
    // A new main picture drops the earlier choice of extra pictures, so it always brings its own list; a video frame has no address of its own.
    if (e.main && !e.gallery) bad.push(w + "extra pictures not chosen again");
    for (const p of pics) if (p.photo.includes("#f") && !p.crop) bad.push(w + "a whole video frame has no stored address");
    if (e.result === "varies" && !/يختلف|تختلف|يصل|تصل|عشوائي/.test(JSON.stringify([e.page?.specs, e.page?.faq]))) bad.push(w + "does not say what varies");
    if (/ضمان(?!ات)|للطلب|السعر(?!ات)|التوصيل مجان/.test(JSON.stringify(e.page ?? {}))) bad.push(w + "warranty or price word");
  }
  expect(bad).toEqual([]);
});
test("every product to take off sale is in an off-sale migration, and no other product is", () => {
  const files = readdirSync("supabase/migrations").filter((f) => /_corrections2?_.*off_sale\.sql$/.test(f));
  const listed = files.flatMap((f) => [...readFileSync("supabase/migrations/" + f, "utf8").matchAll(/\('(\w\w)', array\[(\d+)\]/g)].map((m) => `${m[1]} ${m[2]}`));
  expect(listed.sort()).toEqual([...saved, ...saved2].filter((e) => e.result === "off" && !/waiting list of 13/.test(e.why)).map((e) => `${e.store} ${e.id}`).sort());
});
test("the lists to apply hold every correction and nothing else", () => {
  for (const s of ["iq", "eg", "ae", "om", "sa"]) {
    const files = readdirSync(dir).filter((f) => new RegExp(`^\\d-${s}(-\\d)?\\.sql$`).test(f));
    const ids = files.flatMap((f) => JSON.parse(readFileSync(dir + f, "utf8").split("$c$")[1]) as Any[]).map((i) => i.product_id);
    const want = saved.filter((e) => e.store === s && !["off", "none"].includes(e.result) && !e.not_applied).map((e) => e.id);
    expect(ids.sort()).toEqual(want.sort());
  }
  expect(existsSync(dir + "1-function.sql")).toBe(true);
});

// The second session: 901 products that show two or more pictures (docs/handoff/CORRECTIONS-2-2026-12-27.md).
test("every one of the 901 pages with several pictures has one answer that names what was compared", () => {
  const want = order2.flat().map(([s, p]) => `${s} ${p}`), have = saved2.map((e) => `${e.store} ${e.id}`);
  expect(new Set(want).size).toBe(901);
  expect([...have].sort()).toEqual([...want].sort());
  const bad: string[] = [];
  for (const e of saved2) {
    const w = `${e.store} ${e.id}: `, ids = (e.pictures ?? []).map((p: Any) => p.photo + JSON.stringify(p.crop ?? "") + (p.cut ?? ""));
    if ((e.compared ?? "").length < 60 || (e.why ?? "").length < 15) bad.push(w + "does not say what was compared, or why");
    if (["off", "none"].includes(e.result) && (e.page || e.pictures)) bad.push(w + "changes something");
    if (["fix", "varies"].includes(e.result) && !e.page) bad.push(w + "changes nothing");
    if (e.result === "picture" && !e.pictures) bad.push(w + "no picture changed");
    if (new Set(ids).size < ids.length || ids.length > 12) bad.push(w + "a repeated picture, or too many");
    if (e.pictures?.some((p: Any) => !p.alt || (p.photo.includes("#f") && !p.crop))) bad.push(w + "a picture without description or address");
    if (e.result === "varies" && !/يختلف|تختلف|يصل|تصل|عشوائي/.test(JSON.stringify([e.page?.specs, e.page?.faq, e.page?.in_box]))) bad.push(w + "does not say what varies");
    if (/ضمان(?!ات)|للطلب|السعر(?!ات)|التوصيل مجان/.test(JSON.stringify(e.page ?? {}))) bad.push(w + "warranty or price word");
  }
  expect(bad).toEqual([]);
});
test("the lists of the second session hold every correction, each with the gallery it replaces", () => {
  for (const s of ["iq", "eg", "ae", "om", "sa"]) {
    const items = readdirSync(two).filter((f) => new RegExp(`^\\d-${s}(-\\d)?\\.sql$`).test(f)).flatMap((f) => JSON.parse(readFileSync(two + f, "utf8").split("$c$")[1]) as Any[]);
    expect(items.map((i) => i.product_id).sort()).toEqual(saved2.filter((e) => e.store === s && !["off", "none"].includes(e.result)).map((e) => e.id).sort());
    expect(items.every((i) => i.was_pictures?.length > 1 && i.was_pictures[0] === i.was_main)).toBe(true);
  }
});
