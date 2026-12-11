import { describe, expect, it } from "vitest";
import { duplicateNote, pictureNote } from "../../supabase/functions/_shared/learn/daily.ts";

describe("nightly duplicate line (session 13)", () => {
  it("says nothing when no pair is open", () => { expect(duplicateNote([])).toBe(""); });
  it("counts the pairs and names the first three", () => {
    const pair = (n: number) => ({ listing_a: "a" + n, listing_b: "b" + n, title_a: "جهاز إفطار " + n, title_b: "محضّرة فطور " + n });
    const note = duplicateNote([pair(1), pair(2), pair(3), pair(4)]);
    expect(note).toContain("4 pair(s)");
    expect(note).toContain("«جهاز إفطار 1» / «محضّرة فطور 1»");
    expect(note).not.toContain("محضّرة فطور 4");
    expect(note).toContain("…");
  });
});

describe("nightly main-picture line (session 13)", () => {
  it("says nothing when every main picture is approved", () => { expect(pictureNote({ shown: 40, unapproved: 0, hidden_for_picture: 3, hidden_with_new_photo: [] })).toBe(""); });
  it("reports unapproved pictures and hidden products with a new photo", () => {
    const note = pictureNote({ shown: 40, unapproved: 2, unapproved_examples: [{ title: "مكواة بخار" }], hidden_with_new_photo: [{ title: "خلاط", new_photos: 1 }] });
    expect(note).toContain("2 of 40");
    expect(note).toContain("«مكواة بخار»");
    expect(note).toContain("1 product(s) hidden");
  });
});
