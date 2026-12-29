import {render,screen,fireEvent} from "@testing-library/react";
import {describe,it,expect,vi} from "vitest";
vi.mock("../lib/store/staging-public-config",()=>({publicBrowserConfig:()=>({origin:"",key:""})}));
import {customerServiceCopy} from "../lib/store/customer-service-copy";
import {MarketPreview} from "../components/store/MarketPreview";
describe("Yawmiyati premium storefront",()=>{
 it("shows original brand identity, clear prelaunch states and real-country selector",async()=>{
  render(<MarketPreview market="sa"/>);
  expect(screen.getByRole("heading",{level:1,name:/كل ما يحتاج إليه بيتك/})).toBeTruthy();
  expect(screen.getByRole("navigation",{name:"التنقل الرئيسي"})).toBeTruthy();
  expect(screen.getByText("البلد والعملة: المملكة العربية السعودية، ريال سعودي").closest("summary")!).toBeTruthy();
  expect(screen.getByRole("link",{name:/الانتقال إلى المحتوى/})).toBeTruthy();
  expect(screen.getByRole("heading",{name:"اختيارات تناسب يومك"})).toBeTruthy();
  expect(screen.getByRole("link",{name:/اكتشف منتجات العناية/}).getAttribute("href")).toBe("/sa/c/beauty");
  expect(screen.getByRole("link",{name:/اكتشف لمسات البيت/}).getAttribute("href")).toBe("/sa/c/home");
  fireEvent.click(screen.getByRole("button",{name:"ابحث عمّا تريد"}));
  expect(screen.getByRole("dialog",{name:"البحث في يومياتي"})).toBeTruthy();
  fireEvent.click(screen.getByRole("button",{name:"إغلاق البحث"}));
  expect(screen.getByRole("heading",{name:"أسئلة شائعة"})).toBeTruthy();
  expect(screen.queryByRole("button",{name:/أضف إلى السلة|شراء الآن|اطلب الآن/})).toBeNull();
  expect(screen.queryByText(/قريبًا|قريباً|مرحلة التحضير|قبل الإطلاق/)).toBeNull();
  // The assistant loads once the browser is idle, after the first paint.
  fireEvent.click(await screen.findByRole("button",{name:"اسأل مساعدة يومياتي"},{timeout:4000}));
  expect(screen.getByRole("dialog",{name:"مساعدة يومياتي"})).toBeTruthy();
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
  expect(screen.getByText("اكتشف أقسام يومياتي")).toBeTruthy();
  expect(screen.queryByText(/سعر تجريبي/)).toBeNull();
 });
});
