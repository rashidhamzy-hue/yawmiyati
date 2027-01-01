import {render,screen,fireEvent,within} from "@testing-library/react";
import {afterEach,expect,it,vi} from "vitest";
vi.mock("../lib/store/staging-public-config",()=>({publicBrowserConfig:()=>({origin:"",key:""})}));
import {StoreFrame} from "../components/store/StoreChrome";
import {MarketPreview} from "../components/store/MarketPreview";
import {ApprovedCatalogBrowser} from "../lib/store/ApprovedProductExperience";
afterEach(()=>{document.body.innerHTML="";});
it("opens the same in-page search from mobile navigation, never changes routes",()=>{
 render(<StoreFrame market="sa"><h1>المتجر</h1></StoreFrame>);
 const nav=screen.getByRole("navigation",{name:"التنقل السريع"});
 fireEvent.click(within(nav).getByRole("button",{name:"البحث"}));
 expect(screen.getByRole("dialog",{name:"البحث في سوق هنا"})).toBeTruthy();
 expect(screen.getByRole("searchbox",{name:"ابحث في منتجات سوق هنا"})).toBeTruthy();
 fireEvent.change(screen.getByRole("searchbox",{name:"ابحث في منتجات سوق هنا"}),{target:{value:"دله"}});
 expect(screen.getByRole("link",{name:/المطبخ والقهوة/}).getAttribute("href")).toBe("/sa/c/kitchen");
 fireEvent.click(screen.getByRole("button",{name:"إغلاق البحث"}));
 expect(screen.queryByRole("dialog",{name:"البحث في سوق هنا"})).toBeNull();
});

it("routes the mobile category shortcut back to the storefront discovery section from any route",()=>{
 render(<StoreFrame market="sa"><h1>تفاصيل المنتج</h1></StoreFrame>);
 const nav=screen.getByRole("navigation",{name:"التنقل السريع"});
 expect(within(nav).getByRole("link",{name:"الأقسام"}).getAttribute("href")).toBe("/sa#discover");
});
it("shows product breadcrumbs with reliable home and catalogue destinations",()=>{
 render(<MarketPreview market="sa" slug="preview-sa-1"/>);
 const nav=screen.getByRole("navigation",{name:"مسار الصفحة"});
 expect(within(nav).getByRole("link",{name:"الرئيسية"}).getAttribute("href")).toBe("/sa");
 expect(within(nav).getByRole("link",{name:"كل المنتجات"}).getAttribute("href")).toBe("/sa/search");
});

it("keeps the all-products catalogue compact with one heading, search, filters and a sort that offers no popularity it cannot measure",()=>{render(<ApprovedCatalogBrowser market="sa" products={[{listing_id:"p1",slug:"p1",title:"منتج تجريبي",price_minor:"1000",currency:"SAR"}]}/>);expect(screen.getByRole("heading",{level:1,name:"كل المنتجات"})).toBeTruthy();expect(screen.getByRole("searchbox",{name:"البحث في المنتجات"})).toBeTruthy();expect(screen.queryByRole("combobox")).toBeNull();const sort=document.querySelector("[data-sort]")!;expect(sort.getAttribute("data-sort-value")).toBe("best");fireEvent.click(sort.querySelector("[data-sort-open]")!);const choices=within(screen.getByRole("dialog",{name:"الترتيب"})).getAllByRole("radio");expect(choices.map(o=>[o.getAttribute("data-sort-choice"),o.textContent,o.getAttribute("aria-checked")])).toEqual([["best","الأنسب","true"],["newest","الأحدث","false"],["low","السعر: من الأقل","false"],["high","السعر: من الأعلى","false"]]);expect(choices.some(o=>/اختيارات|الأكثر|الاسم/.test(o.textContent??""))).toBe(false);expect(document.querySelector("[data-filter-toggle]")!.getAttribute("aria-label")).toBe("السعر والعروض والقسم");expect(document.querySelector("[data-chip-price]")).not.toBeNull();expect(document.body.textContent).not.toContain("تصفية");});
