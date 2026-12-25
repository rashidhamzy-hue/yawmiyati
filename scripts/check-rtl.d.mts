/** Types of scripts/check-rtl.mjs for the test that imports it. */
export type RtlFinding={line:number;kind:"class"|"arrow"|"css";text:string};
export const ALLOW:readonly (readonly [string,string])[];
export const PHYSICAL_CLASS:RegExp;
export const PHYSICAL_CSS:RegExp;
export const RIGHT_ARROW:RegExp;
export function stripComments(source:string):string;
export function scanSource(source:string):RtlFinding[];
export function scanCss(source:string):RtlFinding[];
