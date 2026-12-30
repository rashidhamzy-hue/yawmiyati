// What a person typed in the order form, judged before it is sent: a slip is put right in the form (the customer is told
// which field), never held. Only text that cannot be a name or an address is stopped here: whoever is stopped by mistake
// cannot order at all, so every rule must be certain. Used by the browser and by the server; no other module is imported.

const latinDigits = (s: string) => s.replace(/[٠-٩]/g, (c) => String(c.charCodeAt(0) - 0x0660)).replace(/[۰-۹]/g, (c) => String(c.charCodeAt(0) - 0x06f0));
const clean = (raw: string) => raw.normalize("NFKC").replace(/[\u200b-\u200f\u202a-\u202e\u2066-\u2069\u0640\u064b-\u0652]/g, "").replace(/\s+/g, " ").trim();
const letters = (s: string) => (s.match(/\p{L}/gu) ?? []).length;
const words = (s: string) => clean(s).toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean);
/** Letters written the same way whatever the keyboard: أ إ آ are ا, ة is ه, ى is ي. */
const plain = (s: string) => s.replace(/[أإآ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي");

const PLACEHOLDER = /^(test+(ing|er)?|asdf+|qwer+(ty)?|zxcv+|abc+|x{2,}|a{3,}|name|noname|no|none|null|undefined|fake|address|city|order|تجربه|اختبار|تست|طلب|اسم|الاسم|عنوان|العنوان|بدون|مجهول)$/;
/** Every word is a word people type to try a form. */
const placeholder = (raw: string) => { const w = words(raw).map(plain); return w.length > 0 && w.every((x) => PLACEHOLDER.test(x)); };

const ROWS = ["qwertyuiop", "asdfghjkl", "zxcvbnm", "ضصثقفغعهخحجد", "شسيبلاتنمك"];
/** A finger run along one row of the keyboard: "asdfgh", "xcvbn", "kjhkjh", «شسيبل». Real names never are ("Assad" is not). */
export function keyboardRun(word: string): boolean {
  const w = word.toLowerCase(), row = ROWS.find((r) => [...w].every((c) => r.includes(c)));
  if (!row || w.length < 4) return false;
  const at = [...w].map((c) => row.indexOf(c)), step = at.slice(1).map((v, i) => v - at[i]!);
  let run = 1, best = 1;
  step.forEach((s, i) => { run = Math.abs(s) === 1 && (i === 0 || s === step[i - 1]) ? run + 1 : Math.abs(s) === 1 ? 2 : 1; best = Math.max(best, run); });
  const arabic = /\p{Script=Arabic}/u.test(w);
  if (arabic) return best >= 5 || (best === w.length && w.startsWith("شس"));
  return best >= 5 || best === w.length || (w.length >= 6 && !/[aeiou]/.test(w) && step.every((s) => Math.abs(s) <= 2));
}
/** Every word is such a run; a short one ("qwe") counts only beside a longer one. */
const mashed = (w: string[]) => w.some(keyboardRun) && w.every((x) => keyboardRun(x) || (x.length === 3 && ROWS.some((r) => r.includes(x))));

export type NameProblem = "too_short" | "not_a_name" | "test_text" | "repeated_characters";
/** Why a recipient name cannot be a real one, or null when it looks fine. Arabic and Latin names both pass. */
export function nameProblem(raw: string): NameProblem | null {
  const name = clean(raw);
  if (letters(name) < 3) return "too_short";
  if (/\d{2,}|https?:|www\.|@|[<>{}[\]|\\^~_=+*#$%]/.test(name)) return "not_a_name";
  if (letters(name) / name.replace(/\s/g, "").length < 0.8) return "not_a_name";
  const w = words(name);
  if (placeholder(name) || /^لا يوجد$|^(فلان|فلانه)( |$)/.test(plain(name)) || mashed(w)) return "test_text";
  const compact = name.replace(/\s/g, "").toLowerCase();
  // Short pet names with two letters are real ("لولو", "Lulu", "Mimi"); six or more characters from two letters are not.
  if (/(.)\1{3,}/u.test(compact) || (compact.length >= 6 && new Set(compact).size <= 2)) return "repeated_characters";
  return null;
}

/** An address no courier could use: no words at all, one letter repeated, or a test word. A short real one passes
 *  («حي النرجس 12», "Villa 5, Street 9", the Saudi short address "RRRD2929"). */
export function addressProblem(raw: string): "too_short" | "not_an_address" | null {
  const a = clean(raw), w = words(a);
  if (a.length < 8) return "too_short";
  const l = (a.match(/\p{L}/gu) ?? []).map((c) => c.toLowerCase());
  if (l.length < 3 || new Set(l).size < 2 || placeholder(a) || mashed(w) || /(\p{L})\1{4,}/u.test(a.toLowerCase())) return "not_an_address";
  return null;
}
/** A city holds at least two different letters («المدينة» is how people write Medina: it passes). */
export const cityProblem = (raw: string): "required" | null => { const l = (clean(raw).match(/\p{L}/gu) ?? []).map((c) => c.toLowerCase()); return l.length < 2 || new Set(l).size < 2 || placeholder(raw) ? "required" : null; };

// Whole names only: a word inside a longer name is a real family name somewhere.
const NOT_A_PERSON = new Set(["mickey mouse", "minnie mouse", "donald duck", "spider man", "spiderman", "superman", "batman", "spongebob", "sponge bob", "harry potter", "santa claus",
  "ميكي ماوس", "ميني ماوس", "سبونج بوب", "سبايدر مان", "سبايدرمان", "سوبر مان", "سوبرمان", "بات مان", "باتمان", "بابا نويل", "حمار", "كلب", "حيوان", "خنزير", "كذاب", "نصاب"].map(plain));
/** A joke or an insult instead of a name: the order is held with the reason, not corrected. */
export const unrealName = (raw: string): boolean => NOT_A_PERSON.has(words(raw).map(plain).join(" "));
/** One digit from end to end after the country code (0555555555, 07777777777): put right in the form, like a slip. Only this one
 *  shape is certain enough to refuse (owner, 30 Dec 2026); any other number that looks made up is taken and held (unrealPhone). */
export const oneDigitPhone = (international: string): boolean => /^(?:966|971|968|964|20)(\d)\1{7,9}$/.test(latinDigits(international).replace(/\D/g, ""));
/** A number nobody was given, almost certainly: its last seven digits are one digit, or count up or down. */
export function unrealPhone(international: string): boolean {
  const d = latinDigits(international).replace(/\D/g, "").slice(-7);
  return d.length === 7 && (/^(\d)\1{6}$/.test(d) || "0123456789012".includes(d) || "9876543210987".includes(d));
}
