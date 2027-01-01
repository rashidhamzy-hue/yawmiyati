import {afterEach,beforeEach,expect,it,vi} from "vitest";
import {whenItOpens} from "@/lib/store/order-client";
import {shopCopy} from "@/lib/store/shop-copy";

// «الطلب يُفتح قريبًا» on a page that stayed open leaves by itself when the store opens (session M1, 1 Jan 2027).
beforeEach(()=>{vi.useFakeTimers();});
afterEach(()=>{vi.useRealTimers();});
it("asks once a minute while the store is closed, says it once when it opens, and then never asks again",async()=>{
 let on=false,asked=0;const opened=vi.fn();
 const stop=whenItOpens("om",opened,async()=>{asked++;return on;});
 await vi.advanceTimersByTimeAsync(5*61_000);expect(asked).toBe(5);expect(opened).not.toHaveBeenCalled();
 on=true;await vi.advanceTimersByTimeAsync(61_000);expect(opened).toHaveBeenCalledTimes(1);
 await vi.advanceTimersByTimeAsync(10*61_000);expect(asked).toBe(6);expect(opened).toHaveBeenCalledTimes(1);stop();
});
it("asks at once when she comes back to the page, and a failed question changes nothing",async()=>{
 const answers=[Promise.reject(Error("no line")),Promise.resolve(true)],opened=vi.fn();
 const stop=whenItOpens("sa",opened,()=>answers.shift()!);
 document.dispatchEvent(new Event("visibilitychange"));await vi.advanceTimersByTimeAsync(1);expect(opened).not.toHaveBeenCalled();
 document.dispatchEvent(new Event("visibilitychange"));await vi.advanceTimersByTimeAsync(1);expect(opened).toHaveBeenCalledTimes(1);stop();
});
it("says it in every store",()=>{for(const m of ["sa","ae","om","eg","iq"] as const)expect(shopCopy(m).orderingSoon).toContain("يُفتح قريبًا");});
