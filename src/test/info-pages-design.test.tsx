import {fireEvent,render,screen} from "@testing-library/react";
import {expect,it,vi} from "vitest";
vi.mock("../lib/store/staging-public-config",()=>({publicBrowserConfig:()=>({origin:"",key:""})}));
import {StoreInfoPage} from "../components/store/StoreInfoPage";
import {customerServiceCopy} from "../lib/store/customer-service-copy";
// 25 Dec 2026: the information pages lost their decorative photographs (they pushed the first answer off a phone's
// first screen); the header is text, and the store's confirmed facts open the help and delivery pages.
it("displays a help page that states each fact once, without decorative photographs, and with a working search action",()=>{
 const {container}=render(<StoreInfoPage market="sa" topic="help"/>);
 expect(screen.getByRole("heading",{level:1,name:"كيف يمكننا مساعدتك؟"})).toBeTruthy();
 expect(container.querySelectorAll("main img:not([data-picture-place] img)")).toHaveLength(0);expect(container.querySelectorAll("[data-page-picture] img")).toHaveLength(1);
 // The answers below state the facts: no box says them a second time above (27 Dec 2026).
 expect(container.querySelector("[data-service-facts]")).toBeNull();
 const eventSpy=vi.fn();
 document.addEventListener("yawmiyati:open-search",eventSpy,{once:true});
 fireEvent.click(screen.getByRole("button",{name:"البحث في سوق هنا"}));
 expect(eventSpy).toHaveBeenCalledTimes(1);
});
it("shows verified-safe Saudi service details and protected navigation",()=>{
 const {container}=render(<StoreInfoPage market="sa" topic="shipping-returns"/>);
 expect(container.querySelectorAll("main img:not([data-picture-place] img)")).toHaveLength(0);expect(container.querySelectorAll("[data-page-picture] img")).toHaveLength(1);
 expect(screen.getByRole("link",{name:"الخصوصية"}).getAttribute("href")).toBe("/sa/info/privacy");
 expect(container.textContent).toContain(customerServiceCopy.sa.shipping);
 expect(container.textContent).toContain(customerServiceCopy.sa.payment);
 expect(container.textContent).toContain(customerServiceCopy.sa.returns);
 expect(container.textContent).not.toMatch(/المتوقعة|سيكون متاحاً|سيتم نشر|٢٨ ريالاً|Taager/);
});
it("states the one Egyptian fee",()=>{
 const {container}=render(<StoreInfoPage market="eg" topic="shipping-returns"/>);
 expect(container.textContent).toContain(customerServiceCopy.eg.shipping);
 expect(container.textContent).toContain("105");expect(container.textContent).not.toMatch(/95 جنيه|100 جنيه/);
});

it("removes the repeated Saudi payment question and adapts help microcopy per country",()=>{
 const sa=render(<StoreInfoPage market="sa" topic="help"/>);
 expect(screen.getAllByText("كيف أدفع؟")).toHaveLength(1);
 sa.unmount();
 // One language for every market since 29 Nov 2026: the same sentence in Egypt and Iraq.
 for(const m of ["eg","iq"] as const){const page=render(<StoreInfoPage market={m} topic="help"/>);expect(screen.getByText("نسهّل عليك الاختيار")).toBeTruthy();page.unmount();}
});
