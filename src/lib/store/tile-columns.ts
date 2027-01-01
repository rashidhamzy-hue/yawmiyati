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

/**
 * The home page's tiles with their two closing tiles (owner, 1 Jan 2027: never a hole). After the sections comes «العروض» in gold;
 * where that still leaves a phone row short, «كل المنتجات» joins it and widens to end the row. A phone always has four
 * in a row here; a tablet one row up to six, else two rows; a computer one row up to twelve, else two.
 * `phoneSpan` / `tabletSpan`: how many columns each closing tile takes ([offers, all products]).
 */
export function tilePlan(sections:number):{all:boolean;columns:{phone:number;tablet:number;wide:number};phoneSpan:[1,1|2|3];tabletSpan:[1,1|2]}{
 const n=Math.max(0,Math.floor(sections)),first=(n+1)%4,all=first!==0,total=n+1+(all?1:0),left=total%4;
 // «العروض» is always one column, the same square as its neighbours (owner, 1 Jan 2027: it holds a drawing of its own); only «كل المنتجات» widens.
 const phoneSpan:[1,1|2|3]=left===2?[1,3]:left===3?[1,2]:[1,1];
 const rows=total>6,odd=rows&&total%2===1,tabletSpan:[1,1|2]=odd?[1,2]:[1,1];
 return {all,columns:{phone:4,tablet:rows?Math.ceil(total/2):Math.max(total,4),wide:total<=12?Math.max(total,7):Math.ceil(total/2)},phoneSpan,tabletSpan};
}
export const planStyle=(sections:number):CSSProperties=>{const c=tilePlan(sections).columns;return {"--tiles":c.phone,"--tiles-sm":c.tablet,"--tiles-lg":c.wide} as CSSProperties;};

/**
 * A grid of products (`gridClass`: 2, 3 and 4 in a row) whose last row is not full gets one closing card as wide as the room that is
 * left (1 Jan 2027: nine offers left one alone on a phone, six left half a row empty on a computer). 0: the row is full, no card there.
 */
export const closingRoom=(n:number):{phone:0|1;tablet:0|1|2;wide:0|1|2|3}=>({phone:(n%2) as 0|1,tablet:((3-n%3)%3) as 0|1|2,wide:((4-n%4)%4) as 0|1|2|3});
