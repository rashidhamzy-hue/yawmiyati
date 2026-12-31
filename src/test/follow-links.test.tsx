import {render,waitFor} from "@testing-library/react";
import {expect,it} from "vitest";
import {FollowLinks} from "@/components/store/FollowLinks";
import {StoreCommerceGuard} from "@/components/store/StoreCommerceGuard";
import {BRAND} from "@/lib/brand";
/** The real configuration: no account exists today, so the thank-you page shows no heading and no empty box. With accounts: brand-config.test.tsx. */
it("draws nothing while the store has no social account",()=>{
 const {container}=render(<FollowLinks market="sa"/>);
 if(BRAND.social.length)expect(container.querySelectorAll("a")).toHaveLength(BRAND.social.length);
 else expect(container.innerHTML).toBe("");
});

/** Owner, 31 Dec 2026: nothing may lead away from the order in the cart and in the order form. */
it("leaves the accounts out of the cart and the order form, and keeps them on the order look-up",async()=>{
 localStorage.clear();
 for(const type of ["cart","checkout"] as const){
  const {container,unmount}=render(<StoreCommerceGuard market="sa" type={type}/>);
  await waitFor(()=>expect(container.querySelector("[data-cart-pending]")).toBeNull());
  expect(container.querySelectorAll("footer,[data-social]").length,type).toBeGreaterThan(0);
  expect(container.querySelectorAll("[data-social]"),type).toHaveLength(0);
  unmount();
 }
 const {container}=render(<StoreCommerceGuard market="sa" type="order"/>);
 await waitFor(()=>expect(container.querySelectorAll("footer [data-social]")).toHaveLength(BRAND.social.length));
});
