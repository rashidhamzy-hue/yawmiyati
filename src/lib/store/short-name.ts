/**
 * A product's name cut to what fits one line of a small card (a pair shows two names on two lines, never two cut titles joined
 * by "+"): the words before the first comma, dash, colon or bracket, at most four of them, and never ending on a joining word or a bare number.
 */
const JOINING=/^(مع|و|أو|من|في|على|إلى|عن|بـ|لـ|ذات|ذو)$/;
export function shortName(title:string,words=4):string{
 const head=title.split(/\s*[،,(\[–—|]\s*|\s+-\s+|\s*:\s+|\s+:\s*/)[0]!.trim()||title.trim();
 const parts=head.split(/\s+/).slice(0,words);
 while(parts.length>1&&(JOINING.test(parts[parts.length-1]!)||/^[\d٠-٩.,×x]+$/.test(parts[parts.length-1]!)))parts.pop();
 return parts.join(" ");
}
