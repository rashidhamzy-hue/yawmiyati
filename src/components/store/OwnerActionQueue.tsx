import type {MarketCode} from "@/lib/store/markets";
import type {AiPolicy,CatalogRow,Recommendation} from "@/lib/store/dashboard-client";
import {summarizeOwnerActions} from "@/lib/store/owner-action-queue";

export function OwnerActionQueue({market,catalog,recommendations,policy}:{
 market:MarketCode;catalog:readonly CatalogRow[]|null;
 recommendations:readonly Recommendation[]|null;policy:AiPolicy|null;
}){
 const view=summarizeOwnerActions(market,catalog,recommendations,policy);
 return <section aria-label="Owner action queue" className="space-y-4 rounded-media border bg-card p-5 shadow-soft sm:p-6">
  <div className="flex flex-wrap items-start justify-between gap-3">
   <div><h2 className="text-xl font-extrabold">What needs your attention</h2>
    <p className="mt-1 text-sm leading-6 text-muted-foreground">
     Actions for the selected market only. This is a read-only operational checklist.</p>
   </div>
   <span className="rounded-full border border-border px-3 py-1.5 text-xs font-semibold">
    Release not verified
   </span>
  </div>
  <div className="grid gap-3 md:grid-cols-2">
   {view.actions.map(action=><article key={action.code} className="flex flex-col justify-between gap-4 rounded-card border bg-background p-4">
    <div><p className={"text-2xs font-bold uppercase tracking-wide "+(action.urgency==="review"?"text-sale ":"text-muted-foreground")}>
      {action.urgency==="review"?"Review required":"Information"}
     </p>
     <h3 className="mt-1 text-sm font-extrabold">{action.title}</h3>
     <p className="mt-2 text-xs leading-6 text-muted-foreground">{action.explanation}</p>
    </div>
    <a href={action.destination} className="btn-outline btn-compact w-fit text-xs">
     View relevant section
    </a>
   </article>)}
  </div>
 </section>;
}
