import {render,screen,fireEvent} from "@testing-library/react";
import {expect,it,vi} from "vitest";
vi.mock("../lib/store/staging-public-config",()=>({publicBrowserConfig:()=>({origin:"",key:""})}));
import {StoreCommerceGuard} from "../components/store/StoreCommerceGuard";
for(const type of ["cart","checkout","order"] as const){
 it(type+" has branded navigation, genuine photo and no fake purchase execution",()=>{
  const {container}=render(<StoreCommerceGuard market="sa" type={type}/>);
  expect(screen.getByRole("navigation",{name:"التنقل الرئيسي"})).toBeTruthy();
  expect(container.querySelectorAll("img").length).toBeGreaterThan(0);
  expect(screen.getByRole("link",{name:/تصفّح الأقسام/}).getAttribute("href")).toBe("/sa#discover");
  expect(screen.queryByRole("button",{name:/ادفع|اشترِ الآن|تأكيد الدفع/})).toBeNull();
  // An order that was not found offers the way to write to the store; the cart and the order form offer search.
  if(type==="order"){expect(container.querySelector("[data-order-help]")!.getAttribute("href")).toBe("/sa/info/help");expect(container.querySelector("[data-order-check]")).toBeTruthy();return;}
  fireEvent.click(screen.getByRole("button",{name:/ابحث في سوق هنا/}));
  expect(screen.getByRole("dialog",{name:"البحث في سوق هنا"})).toBeTruthy();
 });
}
