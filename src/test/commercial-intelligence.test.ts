import {it,expect} from "vitest";
import {estimateContribution} from "../lib/store/pricing";
it("accounts for delivered and failed order economics",()=>{
 expect(estimateContribution({price:3000,deliveredCost:2000,failedCost:200,adCost:100,deliveryBps:7500})).toEqual({expectedContributionMinor:"600",positive:true});
 expect(estimateContribution({price:0,deliveredCost:1,failedCost:0,adCost:0,deliveryBps:1}).expectedContributionMinor).toBe("-1");
});
