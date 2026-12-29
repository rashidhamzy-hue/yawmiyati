// The four picture steps (owner, 29 Dec 2026, docs/handoff/PICTURES-FOR-GOOD.md). No product is left out only because its first photo is weak:
//   1  a clean photo of Taager's own (every photo of the product and its variants, then clear frames of Taager's own video);
//   2  free cleaning of such a photo: crop one view, take away text or a badge beside the product, cut it out onto white, enlarge a sharp small one;
//   3  an AI tool, only when changing the background alone would solve it: money, so only noted and counted, never done. The product goes on to step 4;
//   4  Taager's best honest photo: the product is sold with `not_featured` (never on the home page, never in an offer or an ad) and stands last in lists.
// It stays out only when no photo honestly shows what arrives, or for another rule. Nothing of the product, its colour or its count is ever drawn or changed.
export const PICTURE_STEPS = [1, 2, 4] as const;
export type PictureStep = (typeof PICTURE_STEPS)[number];
/** Why a photo set shows nothing honest. "The photo is weak" is not a reason: that is step 4. */
export const NO_HONEST_PHOTO = ["product_not_visible", "wrong_product", "photos_disagree", "pieces_unknown", "too_small", "claim_or_other_shop_on_product"] as const;
/** The reason in a product's not_featured list when only its picture keeps it off the home page. */
export const WEAK_PICTURE = "weak_main_picture";

type Row = {
  decision?: string; code?: string; not_featured?: boolean; why?: string[] | null;
  picture?: { step?: unknown } | null;
  /** For an "out" with code "picture": what each step gave, and which of NO_HONEST_PHOTO holds. */
  picture_steps?: { "1"?: string; "2"?: string; "3"?: string; "4"?: string; no_honest_photo?: string } | null;
};
/** What a prepared decision still misses under the four steps; empty = complete. Used by `prep.ts check`. */
export function pictureStepFaults(r: Row): string[] {
  const e: string[] = [];
  if (r.decision === "in") {
    const step = r.picture?.step;
    if (!(PICTURE_STEPS as readonly unknown[]).includes(step)) e.push("picture.step must be 1 (a clean Taager photo), 2 (cleaned) or 4 (the best honest photo)");
    if (step === 4 && (r.not_featured !== true || !(r.why ?? []).includes(WEAK_PICTURE))) e.push(`a step 4 picture needs not_featured: true and "${WEAK_PICTURE}" in why`);
    if (step !== 4 && (r.why ?? []).includes(WEAK_PICTURE)) e.push(`"${WEAK_PICTURE}" in why belongs to step 4 only`);
  } else if (r.decision === "out" && r.code === "picture") {
    const s = r.picture_steps ?? {};
    for (const n of ["1", "2", "3", "4"] as const) if ((s[n] ?? "").trim().length < 5) e.push(`left out for its picture: say in picture_steps["${n}"] what step ${n} gave`);
    if (!(NO_HONEST_PHOTO as readonly string[]).includes(s.no_honest_photo ?? "")) e.push("left out for its picture: picture_steps.no_honest_photo must be one of " + NO_HONEST_PHOTO.join("|") + " (a weak photo is step 4, not a reason)");
  }
  return e;
}
/** The flags of a decision with its picture step taken in: step 4 adds the flag and its reason, and never removes another reason. */
export function withPictureStep<T extends { not_featured?: boolean; why?: string[] | null }>(r: T, step: PictureStep): T {
  const why = (r.why ?? []).filter((w) => w !== WEAK_PICTURE);
  return step === 4 ? { ...r, not_featured: true, why: [...why, WEAK_PICTURE] } : { ...r, why };
}
