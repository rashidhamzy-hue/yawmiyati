import {describe,expect,it} from "vitest";
import {productHead,setFitsTheme,themeRole} from "../../supabase/functions/_shared/brain/bundles";

/**
 * 4 Dec 2026 (owner): "what does a wall clock have to do with «وقت الاسترخاء»?" and "what does a sleep-sound machine
 * have to do with «روتين العناية بالبشرة»?". A piece's role is read from what the product IS (the head of its title),
 * never from a feature named later ("with a night light", "with a mist humidifier"). Figures are invented.
 */
const clock="ساعة حائط رقمية بشاشة كبيرة وإضاءة ليلية ومنبه";
const sleepSounds="جهاز أصوات النوم بـ8 أصوات طبيعية وضوء ليلي ومرطب رذاذ";
describe("our sets hold only products of their theme",()=>{
 it("reads the product from the head of its title",()=>{
  expect(productHead("جهاز تدليك القدم بالتسخين والضغط الهوائي")).toBe("تدليك القدم بالتسخين");
  expect(productHead("3 علب كريم عشبي للرجال")).toBe("كريم عشبي للرجال");
  expect(themeRole("relax",clock)).toBeNull();
  expect(themeRole("skin-care",sleepSounds)).toBeNull();
  expect(themeRole("relax",sleepSounds)).toBe("rest");
  expect(themeRole("skin-care","مصباح القرآن الكريم على شكل هلال مع مكبر صوت")).toBeNull();
  expect(themeRole("skin-care","الكريم الأفغاني للشعر بزيوت السمسم")).toBeNull();
  expect(themeRole("makeup","مبرد هواء صغير 3 في 1 للتبريد والترطيب")).toBeNull();
  expect(themeRole("kitchen-prep","رف مدخل مع 6 خطافات ومصباح")).toBeNull();
  expect(themeRole("relax","جهاز تدليك القدم بالتسخين والضغط الهوائي")).toBe("massage");
  expect(themeRole("skin-care","غسول الرماد البركاني للجسم والوجه، 250 مل")).toBe("cleanse");
  expect(themeRole("skin-care","قناع الوجه بضوء LED لاسلكي بـ 7 ألوان")).toBe("treat");
 });
 it("judges a live set by its theme id or its shop name",()=>{
  expect(setFitsTheme("relax",["جهاز تدليك القدم بالتسخين",clock])).toBe(false);
  expect(setFitsTheme("روتين العناية بالبشرة",["غسول الرماد البركاني",sleepSounds])).toBe(false);
  expect(setFitsTheme("relax",["جهاز تدليك القدم بالتسخين","وسادة رقبة من الفوم الميموري"])).toBe(true);
  expect(setFitsTheme("not a theme",["a","b"])).toBeNull();
  // Kitchen wipes are not a bathroom piece, whatever the word "مناشف" says.
  expect(setFitsTheme("bathroom",["موزع صابون رغوة تلقائي يعمل دون لمس","مناشف رغوية لتنظيف المطبخ برائحة الليمون"])).toBe(false);
  expect(setFitsTheme("bathroom",["موزع صابون رغوة تلقائي يعمل دون لمس","مناشف قطنية للحمام"])).toBe(true);
 });
 it("a baby set takes a baby's toy, not a table-football game, and a kitchen dish drainer is a kitchen piece",()=>{
  expect(themeRole("mother-baby","لعبة كرة قدم طاولة للأطفال بملعب مصغر ولوحة أهداف")).toBeNull();
  expect(themeRole("kitchen-prep","رف مجفف ومنظم أطباق فوق الحوض بثلاث طبقات")).toBe("organise");
 });
});
