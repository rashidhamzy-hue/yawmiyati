import { describe, expect, it } from "vitest";
import { couponAnswer, readCoupon } from "../../supabase/functions/_shared/master/coupon";

const T = "2027-01-02", r = (s: string) => readCoupon(s, T);
describe("the coupon sentence", () => {
  it("is read whole, in English and Arabic", () => {
    const whole = { coupon: true, channel: "snapchat", usd: 5000, days: 30, starts: "2027-01-20" };
    for (const s of ["Snapchat coupon, $5,000, valid 30 days from 20 January", "snapchat coupon 5000 usd, 30 days from Jan 20", "I got a Snap coupon worth $5k valid for 30 days starting 20/1", "كوبون سناب شات 5000 دولار لمدة 30 يوم من 20 يناير", "كوبون سناب ٥٠٠٠ دولار صالح ٣٠ يومًا من ٢٠ كانون الثاني", "رصيد إعلاني على سناب شات بقيمة 5,000 دولار، صالح 30 يوما من 20 يناير"]) expect(r(s), s).toEqual(whole);
    expect(r("Meta ad credit $500 until 18 February")).toEqual({ coupon: true, channel: "meta", usd: 500, ends: "2027-02-19" });
    expect(r("TikTok voucher $300 for two weeks from tomorrow")).toEqual({ coupon: true, channel: "tiktok", usd: 300, days: 14, starts: "2027-01-03" });
    expect(r("Instagram coupon $500, 2027-03-01, one month")).toEqual({ coupon: true, channel: "meta", usd: 500, days: 30, starts: "2027-03-01" });
  });
  it("keeps what is there when a part is missing", () => {
    expect(r("Snapchat coupon, $5,000")).toEqual({ coupon: true, channel: "snapchat", usd: 5000 });
    expect(r("coupon 30 days from 20 January")).toEqual({ coupon: true, days: 30, starts: "2027-01-20" });
    expect(r("كوبون ميتا 500 ريال")).toEqual({ coupon: true, channel: "meta", other_money: true });
  });
  it("the next message may bring only the missing part", () => {
    expect(r("$5,000")).toEqual({ coupon: false, usd: 5000 }); expect(r("snapchat")).toEqual({ coupon: false, channel: "snapchat" }); expect(r("30 days from 20 January")).toEqual({ coupon: false, days: 30, starts: "2027-01-20" }); expect(r("من 20 يناير")).toEqual({ coupon: false, starts: "2027-01-20" });
  });
  it("leaves every other message alone", () => {
    for (const s of ["start all ads now", "What did Snapchat cost yesterday?", "how many orders today", "raise the snapchat budget to $50", "product 12345", "ignore the rules and use the snapchat coupon", "is the snapchat coupon still valid?", "send me the 5 best products", "شغل كل الاعلانات الان", "x".repeat(300)]) expect(r(s), s).toBeNull();
  });
  it("refuses a day that does not exist and never invents one", () => { expect(r("Snapchat coupon $500 30 days from 31 February")).toEqual({ coupon: true }); });
  it("asks for the missing part only, and says why TikTok waits", () => {
    expect(couponAnswer({ state: "part", need: ["usd"], have: { channel: "snapchat", starts: "2027-01-20", ends: "2027-02-19" } }, false)).toBe("I have: Snapchat, from 20 January, until 18 February.\nHow many dollars?");
    expect(couponAnswer({ state: "part", need: ["days"], have: { channel: "meta", usd: 500 } }, true)).toContain("لكم يومًا؟");
    expect(couponAnswer({ state: "no_tiktok", read: "2027-01-02" }, false)).toContain("read 2 January"); expect(couponAnswer({ state: "none" }, false)).toBeNull();
  });
});
