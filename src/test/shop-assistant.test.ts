import {expect,it} from "vitest";
import {localShopAnswer,assistantAnswer} from "../lib/store/shop-assistant";
import {assistantCopy} from "../lib/store/assistant-copy";
import {shopCopy} from "../lib/store/shop-copy";
import {customerServiceCopy} from "../lib/store/customer-service-copy";
it("explains categories without inventing products",()=>{
 expect(assistantCopy("sa").suggestions).toHaveLength(4);
 expect(localShopAnswer("كيف أختار القسم المناسب؟","sa",[])).toContain("المطبخ والقهوة");
 expect(localShopAnswer("هل توجد منتجات؟","sa",[])).toContain(assistantCopy("sa").nothingFits.split(".")[0]);
});
it("names only sections the store has, from the dictionary, and never a fashion section",()=>{
 for(const market of ["sa","ae","om","eg","iq"] as const){
  const names=shopCopy(market).sectionNames,all=assistantAnswer("ما هي الأقسام عندكم؟",market,[]);
  expect(all.intent).toBe("sections");
  for(const name of Object.values(names))expect(all.text).toContain(name);
  expect(all.text).not.toMatch(/أزياء|إكسسوارات ?\.|ملابس/);
  // With the store's own list (3 or more products in each), only those are named.
  const two=assistantAnswer("ما هي الأقسام عندكم؟",market,[],null,null,[names["kitchen"]!,names["cleaning"]!]).text;
  expect(two).toBe(assistantCopy(market).sectionsLead+" "+names["kitchen"]+"، "+names["cleaning"]+".");
  expect(two).not.toContain(names["home"]!);
 }
});
it("responds only with really displayed approved product titles",()=>{
 const rows=[{listing_id:"verified",slug:"approved",title:"منتج معتمد",price_minor:"1500",currency:"SAR"}];
 const answer=localShopAnswer("أريني المنتجات المتاحة","sa",rows);
 expect(answer).toContain("منتج معتمد");expect(answer).not.toContain("خصم");
});
it("does not invent unsupported shipping, offers or supplier return windows",()=>{
 expect(localShopAnswer("كم يستغرق التوصيل؟","ae",[])).toContain(customerServiceCopy.ae.shipping);
 expect(localShopAnswer("كم يستغرق التوصيل؟","ae",[])).not.toMatch(/2–5 أيام|مجاني/);
 expect(localShopAnswer("هل لديك خصم؟","sa",[])).toContain("لا أذكر سعرًا أو خصمًا");
});
it("keeps assistant COD, shipping and returns consistent with published service copy",()=>{
 for(const market of ["sa","ae","om","eg","iq"] as const){
  expect(localShopAnswer("هل الدفع عند الاستلام؟",market,[])).toBe(customerServiceCopy[market].payment);
  expect(localShopAnswer("كم رسوم الشحن؟",market,[])).toContain(customerServiceCopy[market].shipping);
  expect(localShopAnswer("كيف الاسترجاع؟",market,[])).toBe(customerServiceCopy[market].returns);
  expect(localShopAnswer("كم رسوم الشحن؟",market,[])).not.toMatch(/شحن مجاني|حسب عنوانك/);
 }
});
