/**
 * What belongs to this tab only: `sessionStorage`, and where an app's browser refuses it the tab's own name (`window.name`), which goes along from
 * page to page and ends with the tab (docs/handoff/IN-APP-BROWSERS.md). The name can be read by a page of another address opened in the same tab,
 * so nothing personal may ever be written with `tabSet`: products, quantities, an order number, totals, a random id.
 */
function named():Record<string,unknown>{
 try{const v:unknown=JSON.parse(window.name||"null");return v&&typeof v==="object"&&!Array.isArray(v)?v as Record<string,unknown>:{};}catch{return {};}
}
export function nameGet(key:string):string|null{const v=named()[key];return typeof v==="string"?v:null;}
export function nameSet(key:string,value:string|null){
 try{const all=named();if(value===null){if(!(key in all))return;delete all[key];}else all[key]=value;window.name=JSON.stringify(all);}catch{/* this page only */}
}
/** This tab's value; from the tab's name only where storage is refused or full. */
export function tabGet(key:string):string|null{
 try{const v=window.sessionStorage.getItem(key);if(v!==null)return v;}catch{/* refused */}
 return nameGet(key);
}
export function tabSet(key:string,value:string){
 try{window.sessionStorage.setItem(key,value);nameSet(key,null);return;}catch{/* refused or full */}
 nameSet(key,value);
}
export function tabRemove(key:string){try{window.sessionStorage.removeItem(key);}catch{/* refused */}nameSet(key,null);}
