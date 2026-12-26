// Picture descriptions against the store's language rules (docs/ARABIC-STYLE.md). Reads [["who","text"], ...] on stdin, prints one line per fault.
import { feminineAddress, languageFindings } from "../../supabase/functions/_shared/brain/language-rules.ts";
const rows = JSON.parse(await Bun.stdin.text()) as [string, string][];
for (const [who, text] of rows) {
  const why = [...languageFindings(text, "sa").map((f) => `${f.kind}: ${f.hit} (${f.say ?? f.why})`), ...feminineAddress(text).map((h) => `feminine: ${h}`)];
  if (/أصلي|طبي(?:ة)?(?![\u0621-\u064A])|تخسيس|تنحيف|علاج|يعالج|ضمان|خصم/.test(text)) why.push("a claim");
  if (why.length) console.log(`${who}: «${text}» ${why.join("; ")}`);
}
