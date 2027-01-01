#!/usr/bin/env node
/* WCAG AA contrast for the storefront palette. Reads the colour tokens from src/styles.css (the one place they are set)
   and checks every text/background pair the storefront uses: 4.5:1 for text, 3:1 for a focus ring or an icon-only mark.
   Run: node scripts/contrast.cjs   (also called by scripts/design-qa.cjs and by CI). Add a pair here when a component
   starts putting one token's text on another token's background. */
const fs=require("node:fs");
const path=require("node:path");
function tokens(css){
 const root=/:root\s*\{([\s\S]*?)\n\}/.exec(css);
 if(!root)throw Error("no :root block in styles.css");
 const raw={};for(const m of root[1].matchAll(/--([a-z-]+):\s*([^;]+);/g))raw[m[1]]=m[2].trim();
 const resolve=(name,depth=0)=>{const v=raw[name];if(!v||depth>5)return null;const ref=/^var\(--([a-z-]+)\)$/.exec(v);return ref?resolve(ref[1],depth+1):v;};
 const out={};for(const k of Object.keys(raw)){const v=resolve(k),m=v&&/^oklch\(\s*([0-9.]+)\s+([0-9.]+)\s+([0-9.]+)\s*\)$/.exec(v);if(m)out[k]=[Number(m[1]),Number(m[2]),Number(m[3])];}
 return out;
}
function linearRgb([L,C,h]){
 const a=C*Math.cos(h*Math.PI/180),b=C*Math.sin(h*Math.PI/180);
 const l=(L+0.3963377774*a+0.2158037573*b)**3,m=(L-0.1055613458*a-0.0638541728*b)**3,s=(L-0.0894841775*a-1.2914855480*b)**3;
 return [4.0767416621*l-3.3077115913*m+0.2309699292*s,-1.2684380046*l+2.6097574011*m-0.3413193965*s,-0.0041960863*l-0.7034186147*m+1.7076147010*s].map(v=>Math.min(1,Math.max(0,v)));
}
const luminance=c=>{const [r,g,b]=linearRgb(c);return 0.2126*r+0.7152*g+0.0722*b;};
const ratio=(x,y)=>{const a=luminance(x),b=luminance(y);return (Math.max(a,b)+0.05)/(Math.min(a,b)+0.05);};
// A tint: "success@10/card" is --success at 10% over --card (what bg-success/10 paints on a card), mixed as the screen mixes it.
const encode=v=>v<=0.0031308?12.92*v:1.055*v**(1/2.4)-0.055,decode=v=>v<=0.04045?v/12.92:((v+0.055)/1.055)**2.4;
const relative=rgb=>0.2126*rgb[0]+0.7152*rgb[1]+0.0722*rgb[2];
function tintLuminance(t,name){const m=/^([a-z-]+)@(\d+)\/([a-z-]+)$/.exec(name);if(!m||!t[m[1]]||!t[m[3]])return null;
 const top=linearRgb(t[m[1]]).map(encode),under=linearRgb(t[m[3]]).map(encode),a=Number(m[2])/100;return relative(top.map((v,i)=>decode(v*a+under[i]*(1-a))));}
// [text token, background token, minimum, where it is used]
const PAIRS=[
 ["foreground","background",4.5,"body text on the page"],["foreground","card",4.5,"text on a card"],["foreground","blush",4.5,"text on a blush band, the footer, the assistant header"],
 ["foreground","muted",4.5,"text on a muted box"],["foreground","surface",4.5,"text on a picture placeholder"],["foreground","accent",4.5,"text on a highlight"],
 ["muted-foreground","background",4.5,"secondary text on the page"],["muted-foreground","card",4.5,"secondary text on a card"],["muted-foreground","muted",4.5,"secondary text on a muted box"],
 ["muted-foreground","blush",4.5,"secondary text in the footer and the assistant header"],["muted-foreground","surface",4.5,"secondary text on a surface"],
 ["primary-foreground","primary",4.5,"main buttons, the announcement bar, filled chips"],["primary-foreground","primary-hover",4.5,"a main button under the pointer"],
 ["primary","background",4.5,"links and the active tab on the page"],["primary","card",4.5,"links and outline buttons on a card"],["primary","blush",4.5,"links and chips on blush"],
 ["primary","muted",4.5,"a link on a muted box"],["primary","accent",4.5,"a link on a highlight"],["primary","surface",4.5,"a link on a surface"],
 ["accent-foreground","accent",4.5,"highlight chips"],
 ["gold-foreground","gold",4.5,"offer badges, the countdown, free-delivery labels"],["gold-foreground","gold-soft",4.5,"offer notes on a soft gold box"],
 ["sale","background",4.5,"an offer price or a saving on the page"],["sale","card",4.5,"an offer price or a saving on a card"],["sale","gold-soft",4.5,"a saving on a soft gold box"],["sale","blush",4.5,"a saving in the selected quantity option"],
 ["success","background",4.5,"a confirmation on the page"],["success","gold-soft",4.5,"free delivery reached, in the free-delivery box"],["muted-foreground","gold-soft",4.5,"the note under the free-delivery bar"],["success","card",4.5,"a confirmation on a card"],
 ["destructive","background",4.5,"an error on the page"],["destructive","card",4.5,"an error on a card"],["destructive-foreground","destructive",4.5,"text on an error fill"],
 ["photo-foreground","photo-scrim",4.5,"text over a photograph's scrim"],
 ["heading","background",4.5,"section and page headings"],["heading","card",4.5,"headings on a card"],["heading","blush",4.5,"headings on a blush band"],["heading","muted",4.5,"headings on a muted box"],
 ["wordmark","background",7,"the wordmark"],["primary","gold-soft",4.5,"a price on a soft gold box"],
 ["primary-foreground","success",4.5,"the added-to-cart mark, a status that is on (owner pages)"],["foreground","photo-foreground",4.5,"a button over a photograph (btn-photo)"],
 ["success","success@10/card",4.5,"a confirmation on its own soft box (owner pages)"],["destructive","destructive@10/card",4.5,"an error on its own soft box (owner pages)"],
 ["foreground","success@10/card",4.5,"text on a soft confirmation box"],["foreground","destructive@10/card",4.5,"text on a soft error box"],
 ["foreground","emerald-soft",4.5,"text on a soft emerald box"],["primary-foreground","success",4.5,"the sign of a pair on its emerald label"],["success","emerald-soft",4.5,"free delivery and confirmations on a soft emerald box"],["foreground","rose",4.5,"text on a rose fill"],["emerald","background",3,"an emerald mark on the page"],["emerald","card",3,"an emerald mark on a card"],
 ["ring","background",3,"the focus ring on the page"],["ring","card",3,"the focus ring on a card"],["ring","blush",3,"the focus ring on blush"],
];
function check(file=path.join(__dirname,"..","src","styles.css")){
 const t=tokens(fs.readFileSync(file,"utf8")),problems=[],lines=[];
 for(const [fg,bg,min,where] of PAIRS){
  if(bg.includes("@")){const under=tintLuminance(t,bg);if(!t[fg]||under===null){problems.push(`tint ${bg} or token --${fg} cannot be read (${where})`);continue;}
   const top=luminance(t[fg]),r=(Math.max(top,under)+0.05)/(Math.min(top,under)+0.05);lines.push(`${r.toFixed(2).padStart(6)}  --${fg} on ${bg}  (${where})`);
   if(r<min)problems.push(`--${fg} on ${bg} is ${r.toFixed(2)}:1, under ${min}:1 (${where})`);continue;}
  if(!t[fg]||!t[bg]){problems.push(`token --${!t[fg]?fg:bg} is missing or not an oklch() colour (${where})`);continue;}
  const r=ratio(t[fg],t[bg]);lines.push(`${r.toFixed(2).padStart(6)}  --${fg} on --${bg}  (${where})`);
  if(r<min)problems.push(`--${fg} on --${bg} is ${r.toFixed(2)}:1, under ${min}:1 (${where})`);
 }
 // Black is for text and the wordmark only: the main button must not be near-black again.
 if(t.primary&&(t.primary[1]<0.08||t.primary[0]<0.3))problems.push("--primary is close to black or grey: the main colour is berry rose");
 return {pairs:PAIRS.length,problems,lines};
}
module.exports={check,ratio,tokens,PAIRS};
if(require.main===module){const r=check();console.log(r.lines.join("\n"));if(r.problems.length){console.error("\nCONTRAST PROBLEMS\n"+r.problems.join("\n"));process.exit(1);}console.log(`\n${r.pairs} pairs pass WCAG AA.`);}
