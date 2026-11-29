import {render,screen,fireEvent,within} from "@testing-library/react";
import {expect,it} from "vitest";
import {StoreHeader,StoreFooter,StoreFrame} from "../components/store/StoreChrome";
import {marketIdentity} from "../lib/store/market-identity";
it("names the country and the local riyal in the header, with no emoji flag and no orphan SAR badge",()=>{
 render(<StoreHeader market="sa"/>);
 const chooser=screen.getByText("البلد والعملة: المملكة العربية السعودية، ريال سعودي").closest("summary")!;
 expect(chooser).toBeTruthy();
 expect(chooser.textContent).toContain("السعودية");expect(chooser.textContent).not.toMatch(/[\u{1F1E6}-\u{1F1FF}]/u);
 expect(chooser.textContent).toContain("ر.س");
 expect(screen.getByRole("button",{name:"فتح البحث في يومياتي"})).toBeTruthy();
 fireEvent.click(screen.getByRole("button",{name:"فتح البحث في يومياتي"}));
 expect(screen.getByRole("dialog",{name:"البحث في يومياتي"})).toBeTruthy();
 expect(screen.getByRole("searchbox",{name:"ابحثي في منتجات يومياتي"})).toBeTruthy();
 fireEvent.click(screen.getByRole("button",{name:"إغلاق البحث"}));
 expect(screen.queryByRole("dialog",{name:"البحث في يومياتي"})).toBeNull();
 expect(screen.getByRole("navigation",{name:"التنقل الرئيسي"})).toBeTruthy();
});
it("provides mobile-menu navigation with real section links",()=>{
 render(<StoreHeader market="sa"/>);
 fireEvent.click(screen.getByRole("button",{name:"فتح القائمة"}));
 expect(screen.getByRole("navigation",{name:"القائمة"})).toBeTruthy();
 expect(within(screen.getByRole("navigation",{name:"القائمة"})).getByRole("link",{name:"الأقسام"}).getAttribute("href")).toBe("/sa#discover");
});
it("keeps all five flags and local currencies independent",()=>{
 expect(Object.keys(marketIdentity)).toEqual(["sa","ae","om","eg","iq"]);
 expect(new Set(Object.values(marketIdentity).map(x=>x.flag)).size).toBe(5);
 expect(marketIdentity.sa.currencyLabel).toBe("ر.س");
 render(<StoreFooter market="sa"/>);
 expect(screen.getByRole("link",{name:"متجر سلطنة عُمان"}).getAttribute("href")).toBe("/om");
 expect(screen.getByRole("link",{name:"سياسة الخصوصية"}).getAttribute("href")).toBe("/sa/info/privacy");
});
