import {render,screen,waitFor,fireEvent} from "@testing-library/react";
import {describe,it,expect,vi} from "vitest";
vi.mock("../lib/store/staging-public-config",()=>({publicBrowserConfig:()=>({origin:"",key:""})}));
import {customerServiceCopy} from "../lib/store/customer-service-copy";
import {MarketPreview} from "../components/store/MarketPreview";
import {shopCopy} from "../lib/store/shop-copy";
describe("SouqHana premium storefront",()=>{
 it("shows original brand identity, clear prelaunch states and real-country selector",async()=>{
  render(<MarketPreview market="sa"/>);
  expect(screen.getByRole("heading",{level:1,name:/كل ما يحتاج إليه بيتك/})).toBeTruthy();
  expect(screen.getByRole("navigation",{name:"التنقل الرئيسي"})).toBeTruthy();
  expect(screen.getByText("البلد والعملة: المملكة العربية السعودية، ريال سعودي").closest("summary")!).toBeTruthy();
  expect(screen.getByRole("link",{name:/الانتقال إلى المحتوى/})).toBeTruthy();
  expect(screen.getByRole("heading",{name:"اختيارات «هنا»"})).toBeTruthy();
  // The guide greets in the first person and says what she is (30 Dec 2026).
  expect(document.querySelector("[data-guide-says]")!.textContent).toContain("مساعدتك الذكية");
  // Her name stands in her speech bubble, not on a tag over the scene (1 Jan 2027); the search names what to look for and gives examples.
  // She stands in the picture itself: no second figure of her over it (owner, 1 Jan 2027).
  expect(document.querySelector("#store-hero [data-picture-place^=guide-]")).toBeNull();
  expect(document.querySelector("#store-hero .ym-hero-tag,#store-hero [data-guide-tag]")).toBeNull();
  const heroSearch=screen.getByRole("button",{name:/^ابحث عمّا تريد/});
  expect(heroSearch.matches("#store-hero [data-hero-search]")).toBe(true);
  expect(heroSearch.querySelector("[data-search-examples]")!.textContent).toBe(shopCopy("sa").searchExamples);
  fireEvent.click(heroSearch);
  expect(screen.getByRole("dialog",{name:"البحث في سوق هنا"})).toBeTruthy();
  fireEvent.click(screen.getByRole("button",{name:"إغلاق البحث"}));
  expect(screen.getByRole("heading",{name:"أسئلة شائعة"})).toBeTruthy();
  expect(screen.queryByRole("button",{name:/أضف إلى السلة|شراء الآن|اطلب الآن/})).toBeNull();
  expect(screen.queryByText(/قريبًا|قريباً|مرحلة التحضير|قبل الإطلاق/)).toBeNull();
  // The assistant loads once the browser is idle, after the first paint.
  fireEvent.click(await waitFor(()=>{const b=document.querySelector<HTMLElement>("[data-shopping-assistant] button");if(!b)throw Error("not yet");return b;},{timeout:4000}));
  expect(screen.getByRole("dialog",{name:"هنا"})).toBeTruthy();
  // A suggested question is answered from the store's published policy text.
  fireEvent.click(screen.getByRole("button",{name:"كيف أدفع ومتى يصل الطلب؟"}));
  const answers=await screen.findAllByText(/الدفع/,{selector:"p.whitespace-pre-wrap"});
  expect(answers.some(p=>p.textContent!.includes(customerServiceCopy.sa.payment)&&p.textContent!.includes(customerServiceCopy.sa.delivery))).toBe(true);
 });
 it("renders a focused search page without homepage hero clutter",()=>{
  render(<MarketPreview market="sa" searchOnly initialSearch="قهوة"/>);
  expect(screen.getByRole("heading",{level:1,name:"كل المنتجات"})).toBeTruthy();
  expect(screen.queryByRole("heading",{level:1,name:/كل ما يحتاج إليه بيتك/})).toBeNull();
  expect(screen.getByRole("searchbox",{name:"البحث في المنتجات"})).toBeTruthy();
 });
 it("keeps a protected product detail unavailable without a configured catalog",()=>{
  render(<MarketPreview market="ae" slug="not-a-product"/>);
  expect(screen.getByText("اكتشف أقسام سوق هنا")).toBeTruthy();
  expect(screen.queryByText(/سعر تجريبي/)).toBeNull();
 });
});
