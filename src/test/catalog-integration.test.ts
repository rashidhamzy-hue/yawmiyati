import {it,expect,vi} from "vitest";
import {fetchPublicCatalog} from "../lib/store/public-catalog";
it("reads only public catalog RPC",async()=>{
 const read=vi.fn(async()=>new Response("[]"));
 expect(await fetchPublicCatalog("https://db.example","public","sa",read)).toEqual([]);
 expect(read).toHaveBeenCalledTimes(1);
});
