import {Fragment,type ReactNode} from "react";
/**
 * A title that may be shortened to two or three lines (`line-clamp-*`) with its numbers kept whole.
 * A browser cuts a shortened Arabic line in the middle of a number and shows the wrong end of it: «بقدرة 1200 واط» became «00…»
 * and, one size on, «200» (home page, 360 px, 31 Dec 2026). A number drawn as one block is shown whole or not at all.
 * A measure («210 × 210 × 140») is one block too: it broke after its first number (1 Jan 2027).
 * Every shortened product title goes through this: src/test/final-look.test.tsx reads the components and fails on one that does not.
 */
const ONE=/(?:\d[\d.,٫٬]*\d|\d)/.source,NUMBER=new RegExp("("+ONE+"(?: ?× ?"+ONE+"){0,2})");
export function whole(text:string|null|undefined):ReactNode{
 if(!text||!/\d/.test(text))return text??"";
 return text.split(NUMBER).map((part,i)=>i%2?(part.includes("×")?<span key={i} className="inline-block" data-whole-number="">{part}</span>:<bdi key={i} className="inline-block" data-whole-number="">{part}</bdi>):<Fragment key={i}>{part}</Fragment>);
}
