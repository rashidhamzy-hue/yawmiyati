import {cleanup,fireEvent,render,screen,waitFor} from "@testing-library/react";
import {afterEach,beforeEach,describe,expect,it,vi} from "vitest";
import {readFileSync} from "node:fs";
import {markets,type MarketCode} from "../lib/store/markets";
import {marketDictionary} from "../lib/store/dictionary";
import {customerServiceCopy} from "../lib/store/customer-service-copy";
import {messageCopy} from "../lib/store/message-copy";
import {orderNumberExample} from "../lib/store/order-lookup";
const form=vi.hoisted(()=>({on:true}));
vi.mock("../lib/store/staging-public-config",()=>({publicBrowserConfig:()=>({origin:"https://sample.invalid",key:"fixture"})}));
vi.mock("../lib/store/public-catalog",async load=>({...(await load<typeof import("../lib/store/public-catalog")>()),fetchPublicCatalog:async()=>[]}));
vi.mock("../lib/store/customer-message",async load=>({...(await load<typeof import("../lib/store/customer-message")>()),useCustomerForm:(active:boolean)=>active&&form.on,customerFormOn:async()=>form.on}));
import {sendMessage,formIsOn,wrongFields,type MessageAnswer,type MessageDraft} from "../lib/store/customer-message";
import {CustomerMessageForm} from "../components/store/CustomerMessageForm";
import {StoreInfoPage} from "../components/store/StoreInfoPage";
import {ShoppingAssistant} from "../components/store/ShoppingAssistant";
import {assistantAnswer} from "../lib/store/shop-assistant";
import {storeFacts} from "../lib/seo/endpoints";
import {openCard} from "./helpers/setting-card";
import {OwnerTelegram} from "../components/owner/OwnerTelegram";
import {OwnerPageError,ownerPagesClient,type ChannelStatus,type OwnerPages} from "../lib/store/owner-pages-client";
import {contactOf,saveCustomerMessage} from "../../supabase/functions/_shared/channel/customer-form";
import {render as message} from "../../supabase/functions/_shared/channel/messages";
import {askQuestion} from "../../supabase/functions/_shared/channel/questions";
import {telegram} from "../../supabase/functions/_shared/channel/telegram";

const PHONE:Record<MarketCode,string>={sa:"0501234576",ae:"0501234576",om:"91234576",eg:"01012345687",iq:"07701234576"};
const all=Object.keys(markets) as MarketCode[],SENT="وصلتنا رسالتك، وسنتواصل معك قريبًا.";
beforeEach(()=>{form.on=true;Element.prototype.scrollTo??=(()=>{}) as never;});
afterEach(()=>{cleanup();vi.restoreAllMocks();});
const type=(label:string,value:string)=>fireEvent.change(screen.getByLabelText(label),{target:{value}});

describe("no store promises a WhatsApp number",()=>{
 it.each(all)("%s: not in the dictionary, not in the published facts",m=>{
  const words=JSON.stringify(marketDictionary(m),(_k,v)=>{if(typeof v!=="function")return v;try{return String(v("3",5));}catch{return "";}});
  expect(words).not.toMatch(/واتس|wa\.me|whats ?app/i);
  const facts=storeFacts(m);expect(facts.human).toBeNull();expect(JSON.stringify(facts)).not.toMatch(/واتس|wa\.me|whats ?app/i);
 });
});

describe("the message form, in every store",()=>{
 it.each(all)("%s: says what is wrong, sends once, answers in the owner's words and promises no hour",async m=>{
  const copy=messageCopy(m),sent:unknown[][]=[],send=vi.fn(async(...a:unknown[]):Promise<MessageAnswer>=>{sent.push(a);return sent.length===1?{state:"failed"}:{state:"saved",case:"SA-C123456"};});
  render(<CustomerMessageForm market={m} topic="damaged" send={send as never}/>);
  fireEvent.click(screen.getByRole("button",{name:copy.send}));
  expect(send).not.toHaveBeenCalled();expect(document.activeElement).toBe(screen.getByLabelText(copy.messageLabel));expect(screen.getAllByRole("alert")).toHaveLength(2);
  type(copy.messageLabel,"وصل المنتج مكسورًا");type(copy.contactLabel,PHONE[m]);type(copy.orderLabel,orderNumberExample(m));
  fireEvent.click(screen.getByRole("button",{name:copy.send}));
  await screen.findByText(copy.failed);expect((screen.getByLabelText(copy.messageLabel) as HTMLTextAreaElement).value).toBe("وصل المنتج مكسورًا");
  fireEvent.click(screen.getByRole("button",{name:copy.send}));
  expect((await screen.findByRole("status")).textContent).toBe(SENT+" "+copy.sentCase("SA-C123456"));expect(SENT).not.toMatch(/ساعة|ساعات|يوم|دقيقة/);
  expect(sent[0]![1]).toBe(sent[1]![1]); // the same id: a second try is not a second message
  expect(sent[1]!.slice(0,3)).toEqual([m,sent[0]![1],"damaged"]);
 });
 it.each(all)("%s: the server accepts what the page accepts",async m=>{
  const d:MessageDraft={message:"أريد استرجاع المنتج",contact:PHONE[m],order:orderNumberExample(m),website:""};
  expect(wrongFields(m,d)).toEqual([]);expect(contactOf(d.contact,m)?.kind).toBe("phone");
  const calls:Record<string,unknown>[]=[],r=await saveCustomerMessage({market:m,id:crypto.randomUUID(),topic:"return",...d},{rpc:async(_f,a)=>{calls.push(a);return {state:"saved",case:"SA-C123456"};},hashKey:"k".repeat(32),address:"10.0.0.1"});
  expect(r.body).toEqual({status:"saved",case:"SA-C123456"});expect(calls[0]).toMatchObject({p_store:m,p_topic:"return",p_order:orderNumberExample(m)});
  for(const k of ["p_caller_hash","p_contact_hash"])expect(calls[0]![k]).toMatch(/^[0-9a-f]{64}$/);
  expect(JSON.stringify(calls[0])).not.toContain("10.0.0.1");
  for(const contact of ["12","abc","a@b","٠٥"]){expect(wrongFields(m,{...d,contact})).toEqual(["contact"]);expect(contactOf(contact,m)).toBeNull();}
  expect(wrongFields(m,{...d,contact:"Name@Mail.com"})).toEqual([]);expect(contactOf("Name@Mail.com",m)).toEqual({value:"name@mail.com",kind:"email"});
  // A Saudi number is a phone in the Saudi store only (owner, 30 Dec 2026): elsewhere the customer is asked for a number of that country or an e-mail.
  const saudi="+٩٦٦٥٠١٢٣٤٥٧٦";expect(wrongFields(m,{...d,contact:saudi})).toEqual(m==="sa"?[]:["contact"]);expect(contactOf(saudi,m)?.value??null).toBe(m==="sa"?"+966501234576":null);
 });
 it("a machine that fills the hidden field is told nothing and nothing is kept",async()=>{
  const rpc=vi.fn();expect((await saveCustomerMessage({market:"sa",id:crypto.randomUUID(),message:"buy now please",contact:"a@b.com",website:"http://x"},{rpc,hashKey:"k",address:""})).body.status).toBe("saved");expect(rpc).not.toHaveBeenCalled();
 });
 it.each(all)("%s: on the help page and under the returns text; the privacy page says what is kept and for how long",m=>{
  const help=render(<StoreInfoPage market={m} topic="help"/>);expect(help.container.querySelectorAll("#message [data-customer-message]")).toHaveLength(1);help.unmount();
  const back=render(<StoreInfoPage market={m} topic="shipping-returns"/>),box=back.container.querySelector("[data-info-message]")!;
  expect(box.parentElement!.textContent).toContain(customerServiceCopy[m].returns);expect(box.querySelector("[data-customer-message=folded]")).toBeTruthy();back.unmount();
  const privacy=render(<StoreInfoPage market={m} topic="privacy"/>);expect(privacy.container.textContent).toContain("نحذفها كلها بعد 90 يومًا");expect(privacy.container.textContent).toContain("تيليجرام");
 });
 it.each(all)("%s: switched off, no page shows it",m=>{
  form.on=false;
  for(const topic of ["help","shipping-returns"] as const){const {container,unmount}=render(<StoreInfoPage market={m} topic={topic}/>);expect(container.querySelector("[data-customer-message]")).toBeNull();unmount();}
 });
});

describe("the helper hands over to a person",()=>{
 const CASES:[string,string|undefined][]=[["أريد التحدث مع موظف","person"],["عندي شكوى","complaint"],["وصلني المنتج مكسور","damaged"],["استلمت الطلب ناقص","damaged"],["وصلني منتج غير الذي طلبته","damaged"],["أريد إرجاع المنتج","return"],["أريد إلغاء الطلب","cancel"],
  ["غراء للزجاج المكسور",undefined],["كيف أدفع؟",undefined],["متى يصل الطلب؟",undefined],["عندي ألم في الظهر",undefined]];
 it.each(all)("%s: knows when a person is needed, and never for a health or a product question",m=>{
  for(const [q,person] of CASES){const a=assistantAnswer(q,m,[]);if(person)expect([q,a.person]).toEqual([q,person]);else expect([q,["return","damaged","cancel","person","complaint"].includes(a.person??"")]).toEqual([q,false]);}
  expect(assistantAnswer("وصلني المنتج مكسور",m,[]).text).toContain(customerServiceCopy[m].returns);
 });
 const ask=async(m:MarketCode,q:string)=>{const v=render(<ShoppingAssistant market={m} products={[]}/>),c=marketDictionary(m).assistant;fireEvent.click(screen.getByRole("button",{name:c.openLabel}));type(c.inputLabel,q);fireEvent.submit(screen.getByLabelText(c.inputLabel).closest("form")!);await waitFor(()=>expect(v.container.querySelectorAll("[data-assistant-message=assistant]")).toHaveLength(2));return v.container;};
 it.each(all)("%s: the form opens in the answer; a return gets the rule and a button; off, the help page",async m=>{
  const c=marketDictionary(m).assistant;
  let el=await ask(m,"أريد التحدث مع موظف");expect(el.textContent).toContain(c.personForm);expect(el.querySelector("[data-customer-message=idle]")).toBeTruthy();cleanup();
  el=await ask(m,"أريد إرجاع المنتج");expect(el.textContent).toContain(customerServiceCopy[m].returns);expect(el.querySelector("[data-customer-message=folded]")).toBeTruthy();cleanup();
  form.on=false;el=await ask(m,"أريد التحدث مع موظف");expect(el.querySelector("[data-customer-message]")).toBeNull();expect(el.textContent).toContain(c.humanNo);
 });
});

describe("the form's calls",()=>{
 const reply=(status:number,body:unknown)=>vi.fn(async()=>new Response(JSON.stringify(body),{status})) as unknown as typeof fetch,d={message:"رسالة",contact:"a@b.com",order:"",website:""};
 it("says saved only when the server says so",async()=>{
  expect(await sendMessage("sa","1","other",d,reply(200,{status:"saved"}))).toEqual({state:"saved"});expect(await sendMessage("sa","1","other",d,reply(200,{status:"saved",case:"SA-C123456"}))).toEqual({state:"saved",case:"SA-C123456"});expect(await sendMessage("sa","1","other",d,reply(200,{status:"saved",case:"<b>"}))).toEqual({state:"saved"});expect(await sendMessage("sa","1","other",d,reply(200,{}))).toEqual({state:"failed"});
  expect(await sendMessage("sa","1","other",d,reply(429,{status:"limited"}))).toEqual({state:"limited"});expect(await sendMessage("sa","1","other",d,reply(422,{status:"invalid",field:"order"}))).toEqual({state:"invalid",field:"order"});
  expect(await sendMessage("sa","1","other",d,vi.fn(async()=>{throw new TypeError("network");}) as never)).toEqual({state:"failed"});
 });
 it("is off for every answer that is not a plain yes (also before the database update)",async()=>{
  expect(await formIsOn(reply(200,true))).toBe(true);expect(await formIsOn(reply(200,false))).toBe(false);expect(await formIsOn(reply(404,{code:"PGRST202"}))).toBe(false);expect(await formIsOn(reply(200,"true"))).toBe(false);
 });
});

describe("Telegram in the owner's Settings",()=>{
 const base:ChannelStatus={linked:false,name:null,bot:null,linked_at:null,form:false,questions:false,email:false,waiting:0,messages:0,log:[]};
 const pages=(over:Partial<Record<keyof OwnerPages,unknown>>)=>({channelStatus:async()=>base,channelReady:async()=>({bot:true,email:false,questions:false}),...over}) as unknown as OwnerPages;
 it("before the update says when it works",async()=>{render(<OwnerTelegram pages={pages({channelStatus:async()=>{throw new OwnerPageError("not_ready","x");}})}/>);await screen.findByText("Available after Tuesday's update.");});
 it("shows the code, the link and until when; says plainly when the bot has no token",async()=>{
  const connect=vi.fn(async()=>({code:"AB12CD34",until:new Date(Date.now()+6e5).toISOString(),bot:"TestBot",link:"https://t.me/TestBot?start=AB12CD34"}));
  render(<OwnerTelegram pages={pages({channelConnect:connect})}/>);fireEvent.click(await screen.findByRole("button",{name:"Connect Telegram"}));
  await screen.findByText("AB12CD34");expect(screen.getByRole("link").getAttribute("href")).toBe("https://t.me/TestBot?start=AB12CD34");cleanup();
  render(<OwnerTelegram pages={pages({channelConnect:async()=>{throw new OwnerPageError("failed","no_token");}})}/>);fireEvent.click(await screen.findByRole("button",{name:"Connect Telegram"}));await screen.findByText(/The bot is not set up yet/);
 });
 it("connected: the form can be switched on, the e-mail and the questions cannot until they are ready; disconnecting asks first",async()=>{
  const flip=vi.fn(async()=>true),off=vi.fn(async()=>true);vi.spyOn(window,"confirm").mockReturnValue(false);
  const {container}=render(<OwnerTelegram pages={pages({channelStatus:async()=>({...base,linked:true,name:"Owner",waiting:2,log:[{at:"2026-12-29T10:00:00Z",you:true,via:"telegram",store:"sa",what:"Send to Taager",subject:"SA-1234567"}]}),channelSwitch:flip,channelDisconnect:off})}/>);
  await openCard("telegram");fireEvent.click(await screen.findByRole("button",{name:"Switch on"}));await waitFor(()=>expect(flip).toHaveBeenCalledWith("form",true));
  expect(container.querySelectorAll("[data-channel-switch=email] button,[data-channel-switch=questions] button")).toHaveLength(0);
  expect(container.textContent).toContain("2 messages are still trying");expect(container.textContent).toContain("Send to Taager, SA-1234567, Saudi Arabia (you, Telegram)");
  fireEvent.click(screen.getByRole("button",{name:"Disconnect Telegram"}));expect(off).not.toHaveBeenCalled();
 });
 it("a function that was never deployed is told from a lost connection by the database",async()=>{
  const c=ownerPagesClient("https://x.invalid","k","t",(async(u:URL)=>{if(String(u).includes("/functions/"))throw new TypeError("cors");return new Response(JSON.stringify({code:"PGRST202"}),{status:404});}) as never);
  await expect(c.channelConnect()).rejects.toMatchObject({kind:"not_ready"});
 });
});

describe("the bot's own words and limits",()=>{
  it("text from outside cannot become Telegram formatting",()=>{
  const out=message({id:1,kind:"customer_message",store:"sa",payload:{},buttons:null,message:{topic:"other",text:"<b>x</b> & <a href='https://x'>y</a>",contact:"a@b.com",order:null}} as never);
  expect(JSON.stringify(out)).not.toMatch(/<a href|<b>x/);expect(JSON.stringify(out)).toContain("&lt;b&gt;x");
 });
 it("a free question is never sent to the model past the day's limit, and an error settles nothing for free",async()=>{
  const call=vi.fn();for(const no of ["off","paused","limit"])expect(await askQuestion("كم طلبًا؟",{},{apiKey:"k",fetch:call as never,take:async()=>no,settle:async()=>null})).toBeTruthy();
  expect(call).not.toHaveBeenCalled();
 });
 it("the token is in no log and no error",async()=>{
  const said=[vi.spyOn(console,"log"),vi.spyOn(console,"error"),vi.spyOn(console,"warn")];const tg=telegram("123:SECRET",(async()=>{throw new TypeError("https://api.telegram.org/bot123:SECRET/x failed");}) as never);
  const r=await tg.call("getMe",{}).catch((e:Error)=>e);expect(JSON.stringify(r,Object.getOwnPropertyNames(r??{}))).not.toContain("SECRET");for(const s of said)expect(JSON.stringify(s.mock.calls)).not.toContain("SECRET");
 });
 it("nothing private is written in the repository: no address, no token",()=>{
  for(const f of ["supabase/migrations/20261231110000_owner_channel.sql","supabase/functions/yawmiyati-telegram/index.ts","supabase/functions/yawmiyati-message/index.ts",".github/workflows/deploy-channel.yml"])expect(readFileSync(f,"utf8")).not.toMatch(/@gmail\.com|\b\d{8,10}:[A-Za-z0-9_-]{35}\b/);
 });
});
