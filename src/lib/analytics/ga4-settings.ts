/** The Google Analytics measurement ID (`VITE_GA4_ID`, "G-…"): public build configuration, printed in every page that uses it. */
export const validGa4Id=(id:unknown):id is string=>typeof id==="string"&&/^G-[A-Z0-9]{6,14}$/.test(id);
export function ga4IdFromBuild():string|null{
 const id=((import.meta.env??{}) as Record<string,string|undefined>)["VITE_GA4_ID"];
 return validGa4Id(id)?id:null;
}
/** The build allows it. The owner's own switch "Google Analytics" is asked for separately (tracking-switches.ts). */
export const ga4Configured=():boolean=>ga4IdFromBuild()!==null;
