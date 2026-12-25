// Arabic number agreement and number formatting shared by the storefront dictionaries, the assistant and the
// brain (docs/ARABIC-STYLE.md §5). Pure functions, no I/O; runs in Bun, Node and Deno.
// Digits are Western (0-9) in all five markets.

/** The forms of a counted noun: "منتج واحد", "منتجان", "3 منتجات", "11 منتجًا", "100 منتج". */
export type CountForms = {
  /** exactly one, with the number word: "منتج واحد", "قطعة واحدة" */ one: string;
  /** exactly two (dual, nominative): "منتجان"; `twoOblique` is the form after a preposition: "منتجين" */ two: string; twoOblique?: string;
  /** 3 to 10 (plural): "منتجات" */ few: string;
  /** 11 to 99 (singular with tanween): "منتجًا" */ many: string;
  /** 100, 1,000 and every number ending in 00, 01 or 02 (singular): "منتج" */ hundred: string;
};
const group = (n: number) => String(Math.trunc(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
/**
 * A number with its noun in correct Arabic: 1 → one, 2 → two, 3-10 → plural, 11-99 → singular with tanween,
 * then by the last two digits (103 → plural, 111 → tanween, 100/101/102 → plain singular).
 * `oblique` picks the dual used after a preposition or as an object ("بعد يومين").
 */
export function counted(n: number, f: CountForms, oblique = false): string {
  const v = Math.abs(Math.trunc(n));
  if (v === 1) return f.one;
  if (v === 2) return oblique && f.twoOblique ? f.twoOblique : f.two;
  const tail = v % 100;
  if (tail >= 3 && tail <= 10) return group(v) + " " + f.few;
  if (tail >= 11) return group(v) + " " + f.many;
  return group(v) + " " + f.hundred;
}
export const NOUNS = {
  product: { one: "منتج واحد", two: "منتجان", twoOblique: "منتجين", few: "منتجات", many: "منتجًا", hundred: "منتج" },
  piece: { one: "قطعة واحدة", two: "قطعتان", twoOblique: "قطعتين", few: "قطع", many: "قطعة", hundred: "قطعة" },
  result: { one: "نتيجة واحدة", two: "نتيجتان", twoOblique: "نتيجتين", few: "نتائج", many: "نتيجة", hundred: "نتيجة" },
  day: { one: "يوم واحد", two: "يومان", twoOblique: "يومين", few: "أيام", many: "يومًا", hundred: "يوم" },
  hour: { one: "ساعة واحدة", two: "ساعتان", twoOblique: "ساعتين", few: "ساعات", many: "ساعة", hundred: "ساعة" },
  minute: { one: "دقيقة واحدة", two: "دقيقتان", twoOblique: "دقيقتين", few: "دقائق", many: "دقيقة", hundred: "دقيقة" },
  pound: { one: "جنيه واحد", two: "جنيهان", twoOblique: "جنيهين", few: "جنيهات", many: "جنيهًا", hundred: "جنيه" },
  offer: { one: "عرض واحد", two: "عرضان", twoOblique: "عرضين", few: "عروض", many: "عرضًا", hundred: "عرض" },
} satisfies Record<string, CountForms>;

/** Arabic-Indic and Persian digits → Western digits (what shoppers type; what old stored text may hold). */
export const westernDigits = (t: string) => t.replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660)).replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0));

/** The seven day names, Sunday first (index = Date#getUTCDay()). Identical in all five markets. */
export const DAY_NAMES = ["الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"] as const;
