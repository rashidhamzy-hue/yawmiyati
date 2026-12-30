/**
 * The one id a product or a set has at the ad platforms: in every product list (feed) and in every event, so a platform can
 * match the two. It is the slug, unless the slug is over 50 characters: Google refuses a longer id (its product data
 * specification, read 30 Dec 2026), and 41 products had one. Such a slug keeps its beginning and gets a short mark worked out
 * from the whole slug, so two long slugs that begin alike never become one id. The link in the feed is always the real slug.
 */
export const FEED_ID_MAX=50;
export function feedId(slug:string):string{
 if(slug.length<=FEED_ID_MAX)return slug;
 let h=0x811c9dc5;
 for(let i=0;i<slug.length;i++)h=Math.imul(h^slug.charCodeAt(i),0x01000193)>>>0;
 const mark="-x"+h.toString(36).padStart(7,"0");
 return slug.slice(0,FEED_ID_MAX-mark.length).replace(/[-_]+$/,"")+mark;
}
