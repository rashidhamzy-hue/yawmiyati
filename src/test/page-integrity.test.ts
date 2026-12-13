import { describe, expect, it } from "vitest";
import { checkPages, feminineOnPage, figures, integrityNote, numbersNotInSupplierData } from "../../supabase/functions/_shared/learn/page-integrity.ts";

describe("page integrity (session 13b)", () => {
  const supplier = { name: "خلاط 600 واط", specifications: "السعة: 1.5 لتر\nالمقاس: 37x 28 x 180 سم", description: "بثلاث سرعات" };
  it("reads figures in both digit sets and with separators", () => {
    expect(figures("قوة ١٬٢٠٠ واط وسعة 1.5 لتر و 37x28")).toEqual([1200, 1.5, 37, 28]);
  });
  it("accepts a figure Taager gives, its plain unit equivalent and a count Taager writes as a word", () => {
    const page = { title: "خلاط 600 واط", specs: [{ label: "السعة", value: "1500 مل" }], bullets: ["3 سرعات", "مقاسه 37 × 28 × 180 سم"] };
    expect(numbersNotInSupplierData(page, supplier)).toEqual([]);
  });
  it("reports a figure Taager never gave, once, with its field", () => {
    const page = { title: "خلاط 600 واط", description: "وزنه 168 غرامًا.", faq: [{ q: "كم وزنه؟", a: "168 غرامًا" }] };
    expect(numbersNotInSupplierData(page, supplier)).toEqual([{ field: "description", figure: 168 }]);
    expect(numbersNotInSupplierData(page, supplier, [168])).toEqual([]);
  });
  it("a figure scaled from a supplier figure counts only as a measure with its unit (session 14)", () => {
    // Live in Saudi until 13 Dec: «50 واط» let a page claim «5 شفرات», «3000 م³/ساعة» let it claim «3 في 1».
    const fan = { name: "مروحة", specifications: "القدرة: 50 واط\nتدفق الهواء: 3000 متر مكعب/ساعة\nطول السلك: 170 سم" };
    expect(numbersNotInSupplierData({ specs: [{ label: "عدد الشفرات", value: "5" }] }, fan)).toEqual([{ field: "specs[0]", figure: 5 }]);
    expect(numbersNotInSupplierData({ title: "مروحة 3 في 1" }, fan)).toEqual([{ field: "title", figure: 3 }]);
    expect(numbersNotInSupplierData({ bullets: ["سلك طوله 1.7 متر"] }, fan)).toEqual([]);
    expect(numbersNotInSupplierData({ bullets: ["سلك طوله 1700 ملم"] }, fan)).toEqual([]);
  });
  it("finds a feminine form and passes the general address", () => {
    expect(feminineOnPage({ description: "يمكنكِ استخدامه كل يوم" }).length).toBe(1);
    expect(feminineOnPage({ description: "يمكنك استخدامه كل يوم" })).toEqual([]);
  });
  it("counts a main picture that no longer loads and ignores a host that does not answer", async () => {
    const rows = [{ listing_id: "a", page: { title: "خلاط" }, first_picture: "11111111-1111-1111-1111-111111111111.jpg", supplier: {} },
      { listing_id: "b", page: { title: "مكواة" }, first_picture: "22222222-2222-2222-2222-222222222222.png", supplier: {} },
      { listing_id: "c", page: { title: "مروحة" }, first_picture: "33333333-3333-3333-3333-333333333333.webp", supplier: {} }];
    const fetchImpl = (async (u: string) => { if (u.includes("1111")) return new Response(null, { status: 404 }); if (u.includes("3333")) throw new Error("down");
      return new Response(null, { status: 200, headers: { "content-type": "image/png" } }); }) as unknown as typeof fetch;
    const r = await checkPages(rows, fetchImpl, Date.now() + 5000);
    expect(r).toMatchObject({ pages: 3, broken_pictures: 1, pictures_checked: 2, invented_figures: 0, feminine: 0 });
    expect(integrityNote({}, r)).toContain("1 main picture(s) no longer load");
  });
  it("checks a studio main picture in our own bucket, not on the supplier's host (session 16)", async () => {
    const asked: string[] = [];
    const fetchImpl = (async (u: string) => { asked.push(u); return new Response(null, { status: u.includes("/storage/v1/object/public/product-media/studio/") ? 200 : 404, headers: { "content-type": "image/jpeg" } }); }) as unknown as typeof fetch;
    const rows = [{ listing_id: "a", page: { title: "كوب" }, first_picture: "studio-11111111-2222-3333-4444-555555555555.jpg", supplier: {} }];
    const r = await checkPages(rows, fetchImpl, Date.now() + 5000);
    expect(r).toMatchObject({ pictures_checked: 1, broken_pictures: 0 });
    expect(asked).toEqual(["https://skhtunkknshvolturqlm.supabase.co/storage/v1/object/public/product-media/studio/11111111-2222-3333-4444-555555555555.jpg"]);
  });
  it("says nothing when everything was looked at", () => {
    expect(integrityNote({ shown: 30, galleries_unreviewed: 0, gallery_repeats: 0, sections_unreviewed: 0 }, { pages: 30, invented_figures: 0, feminine: 0, broken_pictures: 0, pictures_checked: 30, examples: [] })).toBe("");
    expect(integrityNote({ galleries_unreviewed: 2, examples: [{ title: "خلاط" }] }, null)).toContain("2 gallery(ies)");
  });
});
