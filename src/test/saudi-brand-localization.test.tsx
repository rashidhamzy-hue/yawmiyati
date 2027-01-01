import {render,screen,fireEvent,within} from "@testing-library/react";
import {expect,it} from "vitest";
import {StoreHeader,StoreFooter,StoreFrame} from "../components/store/StoreChrome";
import {marketIdentity} from "../lib/store/market-identity";
it("names the country and the local riyal in the header, with no emoji flag and no orphan SAR badge",()=>{
 render(<StoreHeader market="sa"/>);
 const chooser=screen.getByText("البلد والعملة: المملكة العربية السعودية، ريال سعودي").closest("summary")!;
 expect(chooser).toBeTruthy();
 expect(chooser.textContent).toContain("السعودية");expect(chooser.textContent).not.toMatch(/[\u{1F1E6}-\u{1F1FF}]/u);
 // Since 1 Jan 2027 the chip shows the flag and the short name only. The riyal is still said: to a screen reader in the chip's own
 // sentence (above), and to the eye in the list of countries, in words, beside the store she is in. No loose "SAR" anywhere in the header.
 const shown=Array.from(chooser.children).filter(e=>!e.classList.contains("sr-only"));
 expect(shown.map(e=>e.textContent).join("")).toBe("السعودية");expect(chooser.querySelector("img,svg")).not.toBeNull();
 const here=within(chooser.closest("details")!).getByRole("link",{current:"page"});
 expect(here.getAttribute("href")).toBe("/sa");expect(here.textContent).toContain("السعودية");expect(here.textContent).toContain("ريال سعودي");
 expect(document.querySelector("header")!.textContent).not.toMatch(/SAR|[\u{1F1E6}-\u{1F1FF}]/u);
 expect(screen.getByRole("button",{name:"فتح البحث في سوق هنا"})).toBeTruthy();
 fireEvent.click(screen.getByRole("button",{name:"فتح البحث في سوق هنا"}));
 expect(screen.getByRole("dialog",{name:"البحث في سوق هنا"})).toBeTruthy();
 expect(screen.getByRole("searchbox",{name:"ابحث في منتجات سوق هنا"})).toBeTruthy();
 fireEvent.click(screen.getByRole("button",{name:"إغلاق البحث"}));
 expect(screen.queryByRole("dialog",{name:"البحث في سوق هنا"})).toBeNull();
 expect(screen.getByRole("navigation",{name:"التنقل الرئيسي"})).toBeTruthy();
});
it("provides mobile-menu navigation with real section links",()=>{
 render(<StoreHeader market="sa"/>);
 fireEvent.click(screen.getByRole("button",{name:"فتح القائمة"}));
 expect(screen.getByRole("navigation",{name:"القائمة"})).toBeTruthy();
 const menu=within(screen.getByRole("navigation",{name:"القائمة"}));
 // 25 Dec 2026: the menu lists the sections themselves (each a real section address) and the delivery and help pages.
 expect(menu.getByRole("link",{name:"المطبخ والقهوة"}).getAttribute("href")).toBe("/sa/c/kitchen");
 expect(menu.getByRole("link",{name:"الدفع والتوصيل والاسترجاع"}).getAttribute("href")).toBe("/sa/info/shipping-returns");
 expect(menu.getByRole("link",{name:"مركز المساعدة"}).getAttribute("href")).toBe("/sa/info/help");
});
it("keeps all five flags and local currencies independent",()=>{
 expect(Object.keys(marketIdentity)).toEqual(["sa","ae","om","eg","iq"]);
 expect(new Set(Object.values(marketIdentity).map(x=>x.flag)).size).toBe(5);
 expect(marketIdentity.sa.currencyLabel).toBe("ر.س");
 render(<StoreFooter market="sa"/>);
 expect(screen.getByRole("link",{name:"متجر سلطنة عُمان"}).getAttribute("href")).toBe("/om");
 expect(screen.getByRole("link",{name:"سياسة الخصوصية"}).getAttribute("href")).toBe("/sa/info/privacy");
});
