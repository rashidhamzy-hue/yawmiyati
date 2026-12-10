/**
 * Editorial lifestyle photography — externally hosted Unsplash photographs,
 * not supplier merchandise or evidence of Yawmiyati stock.
 * All seven photographs were checked as Unsplash License (free commercial use)
 * on 2026-11-20. Sources and authors: docs/EDITORIAL-IMAGE-SOURCES.md.
 *
 * These replace Lovable-only /__l5e/ asset pointers which do not work in
 * standalone GitHub/Vite deployment. Hosting is the Unsplash image CDN (AVIF/WebP).
 * p1–p8 (legacy illustrative photos, never real merchandise) are bundled
 * from src/assets since the Lovable retirement on 26 Nov 2026.
 */
import {editorialMediaPath} from "./editorial-media";
import p1 from "@/assets/p1.jpg";
import p2 from "@/assets/p2.jpg";
import p3 from "@/assets/p3.jpg";
import p4 from "@/assets/p4.jpg";
import p5 from "@/assets/p5.jpg";
import p6 from "@/assets/p6.jpg";
import p7 from "@/assets/p7.jpg";
import p8 from "@/assets/p8.jpg";

const photo=(id:string,width:number)=>`https://images.unsplash.com/${id}?auto=format&fit=crop&w=${width}&q=78`;
/** Absolute originals, used only where an absolute URL is required (Open Graph / social previews). */
export const editorialRemote={
 "hero":photo("photo-1767720580810-58be50f89bf8",1800),
 "cat-home":photo("photo-1762529716272-b316f61502e7",1200),
 "cat-kitchen":photo("photo-1765341448915-57b22d2c53ae",1200),
 "cat-beauty":photo("photo-1778373620793-a369943bf9b3",1000),
 "cat-wellness":photo("photo-1675149476008-83dbfa2ee917",1000),
 "cat-organize":photo("photo-1652349566831-1b41ce15ba6c",1000),
 // Mother & kids: a white baby dress in a crib, by Marius Muresan on Unsplash (Unsplash License). No people in the frame.
 "cat-kids":photo("photo-1764665818844-7cb4f51935d5",1000),
} as const;
/**
 * Sections added on 10 Dec 2026 (cleaning, appliances, men's grooming, home tools, car accessories) borrow a photograph
 * already licensed above until each has its own. A section is listed only once it holds 3+ products, so a borrowed
 * photograph shows only then. Give a section its own photograph by adding a key to editorialRemote and pointing here.
 */
const borrowed={"cat-cleaning":"cat-organize","cat-appliances":"cat-home","cat-grooming":"cat-wellness","cat-tools":"cat-organize","cat-car":"hero"} as const;
/** Same-origin paths for the page itself (see editorial-media.ts): the Worker serves the
 * Unsplash CDN's AVIF/WebP rendition, so no second connection is opened on mobile. */
const local=(remote:string)=>{const u=new URL(remote);return editorialMediaPath(u.pathname.slice(1),Number(u.searchParams.get("w")),Number(u.searchParams.get("q")));};
export const editorialLocal=Object.fromEntries(Object.entries(editorialRemote).map(([k,v])=>[k,local(v)])) as {readonly [K in keyof typeof editorialRemote]:string};
export const img={
 ...editorialLocal,
 ...(Object.fromEntries(Object.entries(borrowed).map(([k,v])=>[k,editorialLocal[v]])) as {readonly [K in keyof typeof borrowed]:string}),
 "p1":p1,"p2":p2,"p3":p3,"p4":p4,
 "p5":p5,"p6":p6,"p7":p7,"p8":p8,
} as const;
export type ImgKey=keyof typeof img;
