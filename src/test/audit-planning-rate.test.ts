import {describe,expect,it} from "vitest";
import {MARKETS} from "../../supabase/functions/_shared/brain/markets.ts";
import {auditPlanningBps} from "../../supabase/functions/_shared/learn/daily.ts";

// The price audit judges prices with the delivery rate the nightly re-price used (14 Dec 2026: Egypt's audit used the
// market default, the re-price the latest build's measured rate, so prices set seconds earlier were flagged).
const db=(settings:unknown[],runs:unknown[])=>({select:async<T>(table:string,_q:string)=>(table==="brain_settings"?settings:table==="brain_runs"?runs:[]) as T[]});

describe("auditPlanningBps", () => {
  it("uses the store's own setting first", async () => {
    expect(await auditPlanningBps(db([{delivery_rate_bps:6000}],[{summary:{prefilter:{taager_success_median_bps:3417}}}]),"eg",MARKETS.eg)).toBe(6000);
  });
  it("else the latest build's measured Taager rate, as the re-price does", async () => {
    expect(await auditPlanningBps(db([{delivery_rate_bps:null}],[{summary:{prefilter:{taager_success_median_bps:3417}}}]),"eg",MARKETS.eg)).toBe(3417);
  });
  it("else, or when the read fails, the market default", async () => {
    expect(await auditPlanningBps(db([],[]),"eg",MARKETS.eg)).toBe(MARKETS.eg.defaultDeliveryRateBps);
    const broken={select:async()=>{throw new Error("down");}};
    expect(await auditPlanningBps(broken,"eg",MARKETS.eg)).toBe(MARKETS.eg.defaultDeliveryRateBps);
  });
});
