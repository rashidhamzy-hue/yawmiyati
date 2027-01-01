/** What was once read from a title is not read again: a catalogue is read anew every few minutes, its titles stay the same. Bounded, and never a promise (shared-read.ts). */
const MOST=8000;
export function byTitle<T>(read:(title:string)=>T):(title:string)=>T{
 const kept=new Map<string,T>();
 return title=>{const hit=kept.get(title);if(hit!==undefined)return hit;const v=read(title);if(kept.size>=MOST)kept.clear();kept.set(title,v);return v;};
}
