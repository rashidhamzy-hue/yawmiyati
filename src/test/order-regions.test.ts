import {describe,expect,it} from "vitest";
import {ORDER_REGIONS,WOO_COUNTRY,regionFor} from "../../supabase/functions/_shared/order/regions";
import {connectorOrder} from "../../supabase/functions/_shared/order/woo-order";
import {deliveryFeeFor,requiredRegions} from "../../supabase/functions/_shared/order/price-order";
import {deliveryFee,orderRegions} from "@/lib/store/delivery-fees";

// The supplier's own lists (stores.api.taager.com/stores/WOOCOMMERCE/zones, 8 Dec 2026): sizes and a few exact spellings.
describe("order regions = the supplier's provinces",()=>{
 it("every store asks for a region from the supplier's list, with unique values",()=>{
  const sizes={sa:13,ae:7,om:53,eg:24,iq:17};
  for(const [m,n] of Object.entries(sizes)){const list=ORDER_REGIONS[m as keyof typeof sizes];
   expect(list).toHaveLength(n);expect(new Set(list.map(r=>r.value)).size).toBe(n);
   expect(requiredRegions(m as keyof typeof sizes)).toEqual(list.map(r=>r.value));
   expect(orderRegions(m as keyof typeof sizes)).toBe(list);}
 });
 it("sends the supplier's spelling and shows the correct one",()=>{
  expect(regionFor("eg","الأسكندرية")?.label).toBe("الإسكندرية");
  expect(regionFor("eg","الإسكندرية")).toBeNull();
  expect(regionFor("iq","موصل")?.label).toBe("نينوى (الموصل)");
  expect(regionFor("om","صحـم")?.label).toBe("صحم");
  expect(ORDER_REGIONS.ae.some(r=>r.value==="الكويت")).toBe(false);
  for(const list of Object.values(ORDER_REGIONS))for(const r of list)expect(r.label).not.toMatch(/ـ/);
 });
 it("Egypt's fee follows the supplier's governorate table; the other stores keep their flat fee",()=>{
  expect(deliveryFee("eg","القاهرة")).toBe(9500);expect(deliveryFee("eg","المنوفية")).toBe(10000);expect(deliveryFee("eg","منيا")).toBe(10500);
  for(const r of ORDER_REGIONS.eg){expect(r.fee_minor).toBeDefined();expect(deliveryFeeFor("eg",r.value)).toBe(r.fee_minor);}
  expect(deliveryFeeFor("eg","طنطا")).toBeNull();
  expect(deliveryFee("om","مسقط")).toBe(3000);
 });
 it("the order carries the region as its state, and Iraq the plugin's country code",()=>{
  expect(WOO_COUNTRY.iq).toBe("IR");
  const quote={items:[{sku:"X1",slug:"x",quantity:1,total_minor:7000000}],subtotal_minor:7000000,saving_minor:0,delivery_minor:7000000,total_minor:14000000,free_delivery:"" as const,lines:1,pieces:1,slugs:["x"]};
  const o=connectorOrder("iq","IQ-1","00000000-0000-4000-8000-000000000000",quote,{name:"نور",phone:"9647701234567",city:"الكرادة",address:"شارع 52 قرب الجامع",notes:"",destination:"بغداد"},{} as never,"allow");
  expect(o.billing.state).toBe("بغداد");expect(o.billing.country).toBe("IR");expect(o.shipping.state).toBe("بغداد");
 });
});

import {WHATSAPP_CONFIRMATIONS,withoutWhatsApp} from "../../supabase/functions/_shared/order/submit";
describe("no WhatsApp number yet (8 Dec 2026)",()=>{
 it("an order that would wait for WhatsApp confirmation goes on like any other (Taager's call confirms it)",()=>{
  expect(WHATSAPP_CONFIRMATIONS).toBe(false);
  expect(withoutWhatsApp("confirm_whatsapp")).toBe("allow");
  expect(withoutWhatsApp("hold")).toBe("hold");expect(withoutWhatsApp("refuse")).toBe("refuse");expect(withoutWhatsApp("allow")).toBe("allow");
 });
});
