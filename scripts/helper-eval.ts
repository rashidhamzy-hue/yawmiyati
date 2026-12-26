// Prints the free shopping helper's score per store on the question sets (src/test/helper-eval.ts). `--misses` lists every miss.
import {HELPER_MARKETS,scoreStore} from "../src/test/helper-eval";
import {HOLDOUT} from "../src/test/fixtures/helper-holdout";
// `--holdout` scores the questions the helper was never tuned on (src/test/fixtures/helper-holdout.ts).
const holdout=process.argv.includes("--holdout"),misses=process.argv.includes("--misses"),only=process.argv.find(a=>/^(sa|ae|om|eg|iq)$/.test(a));
for(const m of HELPER_MARKETS){
 if(only&&only!==m)continue;
 const s=holdout?scoreStore(m,HOLDOUT[m]):scoreStore(m);
 console.log(`${m}: ${s.good}/${s.total} good (${Math.round(100*s.good/s.total)}%), ${s.absurd} absurd`);
 if(misses)for(const {c,v} of s.verdicts)if(!v.good)console.log(`  ${v.absurd?"ABSURD":"miss  "} [${c.expect}] ${c.before?c.before.join(" > ")+" > ":""}${c.q}\n     why: ${v.why}\n     text: ${v.text.slice(0,110)}\n     cards: ${v.cards.slice(0,4).map(t=>t.slice(0,48)).join(" | ")}`);
}
