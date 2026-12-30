import {useEffect,useId,useRef,useState,type FormEvent} from "react";
import {Check,Mail} from "lucide-react";
import {newEventId} from "@/lib/analytics/ads-event";
import type {MarketCode} from "@/lib/store/markets";
import {messageCopy} from "@/lib/store/message-copy";
import {prepareRobotCheck} from "@/lib/store/robot-check";
import {phoneExample} from "@/lib/store/cod-checkout";
import {orderNumberExample} from "@/lib/store/order-lookup";
import {MESSAGE_MAX,sendMessage,wrongFields,type MessageAnswer,type MessageDraft,type MessageField,type MessageTopic} from "@/lib/store/customer-message";
import {Notice} from "./PageParts";

/**
 * The one message form of the five stores (owner, 27 Dec 2026): in the helper's answer, on the help page and under the
 * returns text. `folded`: a button first, the form after a tap. What is typed stays in this form until it is sent.
 */
const EMPTY:MessageDraft={message:"",contact:"",order:"",website:""};
export function CustomerMessageForm({market,topic,folded=false,heading=false,send=sendMessage}:{market:MarketCode;topic:MessageTopic;folded?:boolean;heading?:boolean;send?:typeof sendMessage}){
 const copy=messageCopy(market),uid=useId(),draftId=useRef("");
 const [open,setOpen]=useState(!folded),[draft,setDraft]=useState(EMPTY),[wrong,setWrong]=useState<MessageField[]>([]),[state,setState]=useState<"idle"|"sending"|MessageAnswer["state"]>("idle"),[number,setNumber]=useState("");
 useEffect(()=>open?prepareRobotCheck("message"):undefined,[open]);
 const refs={message:useRef<HTMLTextAreaElement>(null),contact:useRef<HTMLInputElement>(null),order:useRef<HTMLInputElement>(null)};
 const says:Record<MessageField,string>={message:copy.errMessage,contact:copy.errContact(phoneExample(market)),order:copy.errOrder(orderNumberExample(market))};
 const set=(k:keyof MessageDraft)=>(e:{target:{value:string}})=>{setDraft(d=>({...d,[k]:e.target.value}));setWrong(w=>w.filter(f=>f!==k));};
 const submit=async(e:FormEvent)=>{
  e.preventDefault();
  if(state==="sending")return;
  const found=wrongFields(market,draft);setWrong(found);
  if(found.length){setState("idle");refs[found[0]!].current?.focus();return;}
  draftId.current||=newEventId();
  setState("sending");
  const answer=await send(market,draftId.current,topic,draft);
  if(answer.state==="invalid"){setWrong([answer.field]);setState("idle");refs[answer.field].current?.focus();return;}
  if(answer.state==="saved"){setDraft(EMPTY);draftId.current="";setNumber(answer.case??"");}
  setState(answer.state);
 };
 if(state==="saved")return <p role="status" className="flex items-start gap-2 rounded-card bg-success/10 px-4 py-3 text-sm font-bold leading-7 text-success" data-customer-message="saved"><Check className="mt-1 h-5 w-5 shrink-0" aria-hidden="true"/><span>{copy.sent}{number&&<> <span data-case-number={number}>{copy.sentCase(number)}</span></>}</span></p>;
 if(!open)return <button type="button" className="btn-outline btn-compact" onClick={()=>setOpen(true)} data-customer-message="folded"><Mail className="h-4 w-4" aria-hidden="true"/>{copy.open}</button>;
 const field="field mt-1.5 block min-h-12 w-full text-base";
 const problem=(f:MessageField)=>wrong.includes(f)&&<p id={uid+f+"-error"} role="alert" className="mt-1 text-xs font-bold text-destructive">{says[f]}</p>;
 const props=(f:MessageField,hint:string)=>({id:uid+f,...(wrong.includes(f)?{"aria-invalid":true as const,"aria-describedby":uid+f+"-error "+uid+hint}:{"aria-describedby":uid+hint})});
 return <div className="rounded-card border border-border bg-surface p-4 text-start text-foreground" data-customer-message={state}>
  {heading&&<h3 className="ym-h3">{copy.title}</h3>}
  <p className="text-sm leading-7 text-muted-foreground">{copy.intro}</p>
  <form noValidate onSubmit={submit} className="mt-2 space-y-3" aria-busy={state==="sending"} data-private>
   <div><label htmlFor={uid+"message"} className="block text-sm font-extrabold">{copy.messageLabel}</label>
    <textarea ref={refs.message} className={field+" py-2 leading-7"} rows={4} maxLength={MESSAGE_MAX} required aria-required="true" value={draft.message} onChange={set("message")} {...props("message","message-hint")}/>
    <p id={uid+"message-hint"} className="mt-1.5 text-xs text-muted-foreground">{copy.messageHint}</p>{problem("message")}</div>
   <div><label htmlFor={uid+"contact"} className="block text-sm font-extrabold">{copy.contactLabel}</label>
    <input ref={refs.contact} dir="ltr" className={field} autoComplete="tel" maxLength={120} required aria-required="true" value={draft.contact} onChange={set("contact")} {...props("contact","contact-hint")}/>
    <p id={uid+"contact-hint"} className="mt-1.5 text-xs text-muted-foreground">{copy.example} <bdi dir="ltr">{phoneExample(market)}</bdi></p>{problem("contact")}</div>
   <div><label htmlFor={uid+"order"} className="block text-sm font-extrabold">{copy.orderLabel}</label>
    <input ref={refs.order} dir="ltr" className={field} autoComplete="off" autoCapitalize="characters" spellCheck={false} maxLength={20} value={draft.order} onChange={set("order")} {...props("order","order-hint")}/>
    <p id={uid+"order-hint"} className="mt-1.5 text-xs text-muted-foreground">{copy.example} <bdi dir="ltr">{orderNumberExample(market)}</bdi></p>{problem("order")}</div>
   {/* People never see or reach this field; a machine that fills every field gives itself away. */}
   <div className="hidden" aria-hidden="true"><label htmlFor={uid+"website"}>{copy.trap}</label><input id={uid+"website"} tabIndex={-1} autoComplete="off" value={draft.website} onChange={set("website")}/></div>
   {(state==="limited"||state==="failed")&&<Notice alert data-message-problem={state}>{state==="limited"?copy.limited:copy.failed}</Notice>}
   <button type="submit" className="btn-primary w-full" disabled={state==="sending"} data-message-submit="">{state==="sending"?copy.sending:copy.send}</button>
   <p className="text-xs leading-6 text-muted-foreground">{copy.keep} <a className="ym-link text-xs" href={"/"+market+"/info/privacy"}>{copy.privacyLink}</a></p>
  </form>
 </div>;
}
