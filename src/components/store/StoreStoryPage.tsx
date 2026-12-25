import {pageCopy} from "@/lib/store/page-copy";
import {ArrowLeft,BookOpen,Heart,Lightbulb,PackageCheck,Sparkles,Store,ArrowUpLeft} from "lucide-react";
import {StoreFrame} from "./StoreChrome";
import {img} from "@/lib/store/images";
import {editorialSrcSet} from "@/lib/store/editorial-srcset";
import {brandStory} from "@/lib/store/brand-story";
import {marketExperience} from "@/lib/store/market-experience";
import type {MarketCode} from "@/lib/store/markets";

export function StoreStoryPage({market}:{market:MarketCode}){
 const pc=pageCopy(market),story=brandStory[market],experience=marketExperience[market],path="/"+market;
 const highlights=[
  {icon:Lightbulb,number:"01",title:story.originTitle,body:story.origin,image:img["cat-kitchen"],alt:pc.altCoffee},
  {icon:BookOpen,number:"02",title:story.turningTitle,body:story.turning,image:img["cat-home"],alt:pc.altHome},
  {icon:Heart,number:"03",title:story.promiseTitle,body:story.promise,image:img["cat-beauty"],alt:pc.altBeauty},
 ];
 return <StoreFrame market={market}>
  <div id="story-page" className="pb-14 sm:pb-20">
   <div className="mx-auto max-w-7xl px-4 pt-3 sm:px-6 lg:px-8">
    <nav aria-label={pc.crumbs} className="mb-2 text-sm text-muted-foreground"><a href={path} className="inline-flex min-h-11 items-center hover:text-primary hover:underline">{pc.crumbHome}</a><span aria-hidden="true"> / </span><span aria-current="page">{pc.storyCrumb}</span></nav>
    <section className="relative isolate overflow-hidden rounded-media bg-foreground text-photo-foreground">
     <img src={img[experience.heroImage]} srcSet={editorialSrcSet(img[experience.heroImage])} sizes="100vw" alt={experience.heroAlt} width={1600} height={1067} className="absolute inset-0 h-full w-full object-cover" fetchPriority="high"/>
     <div className="absolute inset-0 bg-gradient-to-l from-photo-scrim/85 via-photo-scrim/60 to-photo-scrim/25"/>
     <div className="relative flex min-h-96 flex-col items-start justify-center px-5 py-10 sm:min-h-[480px] sm:px-14 sm:py-16 lg:min-h-[565px] lg:px-20">
      <span className="inline-flex items-center gap-2 rounded-full border border-photo-foreground/35 bg-photo-foreground/10 px-4 py-2 text-xs font-bold text-photo-foreground"><Sparkles className="h-4 w-4" aria-hidden="true"/>{story.kicker}</span>
      <h1 className="mt-5 max-w-3xl font-display text-3xl font-extrabold leading-[1.4] sm:mt-7 sm:text-5xl lg:text-6xl">{story.headline}<span className="mt-1 block text-photo-accent">{story.highlight}</span></h1>
      <p className="mt-4 max-w-2xl text-body leading-8 text-photo-foreground/90 sm:mt-7 sm:text-lg sm:leading-9">{story.lead}</p>
      <a href={path+"#discover"} className="btn-primary btn-photo mt-6 sm:mt-8">{story.shopCta}<ArrowLeft className="h-4 w-4" aria-hidden="true"/></a>
     </div>
    </section>
   </div>
   <section aria-label={pc.journeyLabel} className="mx-auto max-w-7xl px-4 py-10 sm:px-6 sm:py-16 lg:px-8">
    <div className="mx-auto max-w-2xl text-center"><p className="text-xs font-extrabold tracking-wider text-primary">{pc.journey}</p><h2 className="mt-2 font-display text-2xl font-extrabold leading-snug sm:mt-3 sm:text-4xl">{pc.storyTitle}</h2><p className="mt-4 text-sm leading-8 text-muted-foreground">{pc.storyIntro}</p></div>
    <div className="mt-7 grid gap-4 sm:mt-10 sm:gap-5 lg:grid-cols-3">
     {highlights.map(({icon:Icon,number,title,body,image,alt})=><article key={number} className="overflow-hidden rounded-media border border-border/80 bg-card shadow-soft"><div className="relative h-40 overflow-hidden bg-primary-soft sm:h-52"><img loading="lazy" decoding="async" src={image} srcSet={editorialSrcSet(image)} sizes="(max-width: 1024px) 100vw, 33vw" alt={alt} width={1200} height={800} className="h-full w-full object-cover"/><div className="absolute bottom-3 start-4 rounded-full bg-background/95 px-4 py-1.5 text-sm font-extrabold text-primary">{number}</div></div><div className="p-5 sm:p-7"><div className="hidden h-12 w-12 place-items-center rounded-card bg-primary-soft text-primary sm:grid"><Icon className="h-6 w-6" aria-hidden="true"/></div><h3 className="font-display text-xl font-extrabold leading-8 sm:mt-5">{title}</h3><p className="mt-3 text-sm leading-8 text-muted-foreground">{body}</p></div></article>)}
    </div>
   </section>
   <section className="bg-primary-soft py-10 sm:py-20"><div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
    <div className="mx-auto max-w-2xl text-center"><p className="text-xs font-extrabold text-primary">{pc.difference}</p><h2 className="mt-2 font-display text-2xl font-extrabold leading-snug sm:mt-3 sm:text-4xl">{story.sectionTitle}</h2><p className="mt-4 text-sm leading-8 text-muted-foreground">{story.sectionLead}</p></div>
    <div className="mt-7 grid gap-3 sm:mt-10 sm:gap-4 md:grid-cols-3">{story.pillars.map((p,i)=>{const Icon=[Lightbulb,PackageCheck,Store][i];return <article key={p.label} className="rounded-card bg-card p-5 shadow-soft sm:p-8"><div className="flex items-center justify-between"><div className="grid h-12 w-12 place-items-center rounded-card bg-primary-soft text-primary"><Icon className="h-6 w-6" aria-hidden="true"/></div><span className="text-xl font-extrabold text-primary/80">{p.label}</span></div><h3 className="mt-5 text-lg font-extrabold">{p.title}</h3><p className="mt-3 text-sm leading-8 text-muted-foreground">{p.description}</p></article>})}</div>
   </div></section>
   <section className="mx-auto max-w-5xl px-4 pt-10 text-center sm:px-6 sm:pt-16"><div className="rounded-media border border-border/80 bg-card px-5 py-9 shadow-soft sm:px-12 sm:py-12">
     <span className="mx-auto grid h-14 w-14 place-items-center rounded-card bg-primary-soft text-primary"><Heart className="h-7 w-7" aria-hidden="true"/></span>
     <h2 className="mt-5 font-display text-2xl font-extrabold leading-snug sm:text-3xl">{story.endingTitle}</h2>
     <p className="mx-auto mt-5 max-w-2xl text-sm leading-9 text-muted-foreground">{story.ending}</p>
     <div className="mt-8 flex flex-wrap justify-center gap-3"><a href={path+"#discover"} className="btn-primary">{story.shopCta}<ArrowLeft className="h-4 w-4" aria-hidden="true"/></a><a href={path+"/info/help"} className="btn-outline">{pc.question} <ArrowUpLeft className="h-4 w-4" aria-hidden="true"/></a></div>
    </div></section>
  </div>
 </StoreFrame>;
}
