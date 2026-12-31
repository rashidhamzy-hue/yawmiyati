import type {CSSProperties} from "react";
/**
 * How many section tiles stand in a row, so that no row ends with one tile alone or leaves a third of the page empty.
 * The stores list different numbers of sections (8 in one, 9 in another, 11 in three: a section shows only with 3 products), and
 * a fixed 4 / 6 / 11 left Oman's ninth tile alone on a phone, two tiles in a second row on a tablet, and a quarter of a
 * computer's row blank (31 Dec 2026). Phone: 4, or 3 where 4 would leave one alone. Tablet: one row up to 6, else two even rows.
 * Computer: one row. src/test/final-look.test.tsx walks every count from 1 to 14.
 */
export function tileColumns(n:number):{phone:number;tablet:number;wide:number}{
 const count=Math.max(1,Math.floor(n)),last=(c:number)=>count%c||c;
 const phone=count<4?Math.max(count,3):[4,3].find(c=>last(c)>=2)??4;
 const tablet=count<=6?Math.max(count,4):Math.ceil(count/2);
 return {phone,tablet,wide:Math.min(Math.max(count,7),12)};
}
/** The three numbers as the custom properties `.ym-section-tiles` reads (src/styles.css). */
export const tileStyle=(n:number):CSSProperties=>{const c=tileColumns(n);return {"--tiles":c.phone,"--tiles-sm":c.tablet,"--tiles-lg":c.wide} as CSSProperties;};
