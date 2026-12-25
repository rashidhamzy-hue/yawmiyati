/**
 * Small accessibility helpers shared by the store's sheets and menus (26 Dec 2026, the accessibility and RTL pass).
 */

/** "smooth" unless the shopper asked the device for less motion: a scroll started from code ignores the CSS rule. */
export const scrollBehavior=():ScrollBehavior=>
 typeof window!=="undefined"&&typeof window.matchMedia==="function"&&window.matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth";

const FOCUSABLE='a[href],button:not([disabled]),input:not([disabled]):not([type="hidden"]),select:not([disabled]),textarea:not([disabled]),summary,[tabindex]:not([tabindex="-1"])';
/** What Tab can reach inside `root` right now (drawn, not disabled, not inert). */
export function focusableIn(root:HTMLElement|null):HTMLElement[]{
 if(!root)return [];
 return Array.from(root.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(el=>el.getClientRects().length>0&&!el.closest("[inert]"));
}
/**
 * Keeps Tab and Shift+Tab inside an open sheet: from the last control Tab goes to the first, and back. Also brings the
 * focus back in when it was lost (a control that was removed or disabled while it had the focus).
 */
export function trapTab(e:{key:string;shiftKey:boolean;preventDefault():void},root:HTMLElement|null):void{
 if(e.key!=="Tab"||!root)return;
 const els=focusableIn(root);
 if(!els.length)return;
 const first=els[0]!,last=els[els.length-1]!,active=document.activeElement;
 if(!active||!root.contains(active)){e.preventDefault();(e.shiftKey?last:first).focus();}
 else if(e.shiftKey&&active===first){e.preventDefault();last.focus();}
 else if(!e.shiftKey&&active===last){e.preventDefault();first.focus();}
}
