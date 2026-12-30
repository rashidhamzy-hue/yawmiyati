import {fireEvent,render} from "@testing-library/react";
import {afterEach,describe,expect,it,vi} from "vitest";
import {forgetTyped,keepTyped,sweepTyped,typedBefore,TYPED_FOR} from "@/lib/store/typed-form";
import {CodCheckoutForm} from "@/components/store/CodCheckoutForm";
import {pageCopy} from "@/lib/store/page-copy";
/** @vitest-environment jsdom */

// A call in the middle of the form (owner, 30 Dec 2026): what she typed stays in this tab, two hours at most.
const form={name:"سارة أحمد",phone:"0512345678",city:"الرياض",address:"شارع الملك فهد، مبنى 12",notes:""};
afterEach(()=>{window.sessionStorage.clear();window.localStorage.clear();window.name="";vi.restoreAllMocks();});

describe("what she typed",()=>{
 it("comes back for two hours in this tab only",()=>{
  keepTyped("sa",form,"0555555551",1000);
  expect(typedBefore("sa",1000+TYPED_FOR-1)).toEqual({form,second:"0555555551"});expect(typedBefore("ae",2000)).toBeNull();expect(window.localStorage.length).toBe(0);
  expect(typedBefore("sa",1000+TYPED_FOR)).toBeNull();expect(window.sessionStorage.length).toBe(0);
  keepTyped("om",form,"",1000);sweepTyped(1000+TYPED_FOR);expect(window.sessionStorage.length).toBe(0);
  keepTyped("sa",form,"");forgetTyped("sa");expect(typedBefore("sa")).toBeNull();
 });
 it("is back in the form, which says it is complete; the preview's form keeps nothing",()=>{
  const valid=vi.fn(),change=vi.fn();keepTyped("sa",form,"");
  const {unmount}=render(<CodCheckoutForm keep market="sa" onValidityChange={valid} onChange={change}/>);
  expect((document.getElementById("cod-phone") as HTMLInputElement).value).toBe(form.phone);expect(valid).toHaveBeenLastCalledWith(true);expect(change).toHaveBeenLastCalledWith(form);
  unmount();window.sessionStorage.clear();
  render(<CodCheckoutForm market="sa"/>);fireEvent.change(document.getElementById("cod-name")!,{target:{value:"سارة"}});expect(window.sessionStorage.length).toBe(0);
 });
 it("the privacy page says so",()=>{for(const m of ["sa","ae","om","eg","iq"] as const)expect(JSON.stringify(pageCopy(m).privacyGroups)).toContain("ساعتين على الأكثر");});
 it("where storage is refused nothing is kept anywhere",()=>{
  vi.spyOn(Storage.prototype,"setItem").mockImplementation(()=>{throw new DOMException("refused","SecurityError");});
  keepTyped("sa",form,"");expect(typedBefore("sa")).toBeNull();expect(window.name).toBe("");
 });
});
