import {describe,expect,it} from "vitest";
import {render} from "@testing-library/react";
import {CodCheckoutForm} from "@/components/store/CodCheckoutForm";

describe("the order form names what is missing (25 Dec 2026)",()=>{
 it("shows no error before she has typed or pressed send",()=>{
  const {container}=render(<CodCheckoutForm market="sa"/>);
  expect(container.querySelectorAll("[role=alert]")).toHaveLength(0);
 });
 it("pressing send with an empty form names every required field and focuses the first",()=>{
  const {container}=render(<CodCheckoutForm market="sa" reveal={1}/>);
  expect([...container.querySelectorAll("[role=alert]")].map(e=>e.id)).toEqual(["cod-name-error","cod-phone-error","cod-city-error","cod-address-error"]);
  expect(document.activeElement?.id).toBe("cod-name");
 });
 it("the region choice sits between the mobile number and the city, and required fields are marked",()=>{
  const {container}=render(<CodCheckoutForm market="sa" region={<select data-order-region=""/>}/>);
  const order=[...container.querySelectorAll("input,textarea,select")].map(e=>e.id||"region");
  expect(order).toEqual(["cod-name","cod-phone","region","cod-city","cod-address","cod-notes"]);
  for(const id of ["cod-name","cod-phone","cod-city","cod-address"])expect(container.querySelector("#"+id)?.getAttribute("aria-required")).toBe("true");
  expect(container.querySelector("#cod-notes")?.hasAttribute("required")).toBe(false);
 });
});
