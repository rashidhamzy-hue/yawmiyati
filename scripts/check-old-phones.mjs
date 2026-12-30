/**
 * Reads the built page code (.output/public/assets) for anything a supported old phone cannot do: iPhone iOS 14.5, Android browser 88 (docs/handoff/OLD-PHONES.md).
 *   bun run build && node scripts/check-old-phones.mjs        (the owner's own pages are left out: they need a newer browser)
 * A newer function is allowed only when src/lib/old-phones.ts gives it to the old phone (GIVEN), or when the code asks first whether it is there (ASKED: file and why).
 */
import fs from "node:fs";
const dir=process.argv[2]||".output/public/assets",OWNER=/^(admin|Owner|Taager|brain-client|SupplierSync|dashboard)/;
const GIVEN=["randomUUID","AbortSignal.timeout","Object.hasOwn",".at("];
// [what, how it looks in built code, first iPhone version]
const NEWER=[
 ["pattern that looks back",/\(\?<[=!]/,"16.4"],["AbortSignal.timeout",/AbortSignal\.timeout/,"16.0"],["AbortSignal.any",/AbortSignal\.any\b/,"17.4"],["randomUUID",/\.randomUUID\b/,"15.4"],["structuredClone",/\bstructuredClone\(/,"15.4"],
 [".at(",/\.at\(-?\w/,"15.4"],["Object.hasOwn",/Object\.hasOwn\b/,"15.4"],["findLast",/\.findLast(Index)?\(/,"15.4"],["toSorted and its family",/\.(toSorted|toReversed|toSpliced)\(/,"16.0"],["Object.groupBy",/(Object|Map)\.groupBy\(/,"17.4"],
 ["Promise.withResolvers",/Promise\.withResolvers/,"17.4"],["Promise.try",/Promise\.try\b/,"18.2"],["Array.fromAsync",/Array\.fromAsync/,"16.4"],["Set algebra",/\.(isSubsetOf|isSupersetOf|symmetricDifference)\(/,"17.0"],["replaceChildren",/\.replaceChildren\(/,"14.0"],
 ["requestIdleCallback",/requestIdleCallback/,"none"],["showModal",/\.showModal\(/,"15.4"],["showPicker",/\.showPicker\(/,"16.0"],["startViewTransition",/startViewTransition/,"18.0"],["navigator.locks",/navigator\.locks/,"15.4"],
 ["BroadcastChannel",/new BroadcastChannel|new [\w.]*\.BroadcastChannel/,"15.4"],["checkVisibility",/\.checkVisibility\(/,"17.4"],["scheduler",/\bscheduler\.(postTask|yield)/,"none"],["CompressionStream",/new (De)?[Cc]ompressionStream/,"16.4"],
 ["Intl.Segmenter family",/Intl\.(Segmenter|DurationFormat|ListFormat)/,"14.5 to 16.4"],["class static block",/[;{}]static\{/,"16.4"],["v pattern",/\/[dgimsuy]*v[dgimsuy]*\.(test|exec)/,"17.0"],["#x in object",/#\w+ in \w/,"15.0"],["reportError",/\breportError\(/,"15.4"],["Error cause",/\.hasIndices/,"15.0"],
];
const ASKED={
 "requestIdleCallback":"every use asks first (when-idle.ts, ReleasedProductPage, ShoppingAssistantDeferred)","showModal":"ProductGallery opens the picture without it",
 "startViewTransition":"the router asks first","BroadcastChannel":"inside Sentry's replay, never started","reportError":"React and the router ask first",
};
const files=fs.readdirSync(dir).filter(f=>f.endsWith(".js")&&!OWNER.test(f)),bad=[];
if(files.length<30)throw Error("too few files in "+dir+": build first");
for(const f of files){const t=fs.readFileSync(dir+"/"+f,"utf8");for(const [what,re,since] of NEWER){if(GIVEN.includes(what)||Object.hasOwn(ASKED,what))continue;const m=re.exec(t);if(m)bad.push(`${f}: ${what} (iPhone ${since}): …${t.slice(Math.max(0,m.index-40),m.index+50).replace(/\s+/g," ")}…`);}}
console.log(`${files.length} files read, ${bad.length} problems`);for(const b of bad)console.log("  "+b);
process.exitCode=bad.length?1:0;
