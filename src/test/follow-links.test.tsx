import {render} from "@testing-library/react";
import {expect,it} from "vitest";
import {FollowLinks} from "@/components/store/FollowLinks";
import {BRAND} from "@/lib/brand";
/** The real configuration: no account exists today, so the thank-you page shows no heading and no empty box. With accounts: brand-config.test.tsx. */
it("draws nothing while the store has no social account",()=>{
 const {container}=render(<FollowLinks market="sa"/>);
 if(BRAND.social.length)expect(container.querySelectorAll("a")).toHaveLength(BRAND.social.length);
 else expect(container.innerHTML).toBe("");
});
