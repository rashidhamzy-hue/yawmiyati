import {describe,expect,it} from "vitest";
import {renderErrorPage} from "../lib/error-page";
import {chromeCopy,rightsLine} from "../lib/store/chrome-copy";

describe("the server's own error page",()=>{
 it("is Arabic, right to left, and reads its words from the dictionary",()=>{
  const html=renderErrorPage(),c=chromeCopy("sa");
  expect(html).toContain('<html lang="ar" dir="rtl">');
  for(const text of [c.errorTitle,c.errorBody,c.errorRetry,c.errorHome])expect(html).toContain(text);
  // No English sentence is left for the shopper (tag names, attributes and the style block aside).
  const seen=html.replace(/<style>[\s\S]*<\/style>/,"").replace(/<[^>]+>/g," ");
  expect(seen).not.toMatch(/[A-Za-z]{3,}/);
  for(const m of ["ae","om","eg","iq"] as const){const o=chromeCopy(m);expect([o.errorTitle,o.errorBody,o.errorRetry,o.errorHome]).toEqual([c.errorTitle,c.errorBody,c.errorRetry,c.errorHome]);}
 });
});
describe("the footer's rights line",()=>{
 it("carries the current year, never a typed one",()=>{
  expect(rightsLine(2027)).toBe("© 2027 يومياتي. جميع الحقوق محفوظة.");
  expect(chromeCopy("sa").rights).toBe(rightsLine(new Date().getUTCFullYear()));
 });
});
