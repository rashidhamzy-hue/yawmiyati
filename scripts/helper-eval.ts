// Prints the free shopping helper's score per store on the question sets (src/test/helper-eval.ts). `--misses` lists every miss.
import {HELPER_MARKETS,scoreStore} from "../src/test/helper-eval";
import {HOLDOUT} from "../src/test/fixtures/helper-holdout";
import {UNSEEN_1} from "../src/test/fixtures/helper-unseen-1";
import {UNSEEN_2} from "../src/test/fixtures/helper-unseen-2";
// `--holdout` scores the questions the helper was never tuned on (src/test/fixtures/helper-holdout.ts).
// `--unseen1`: the 100 questions of the second session, scored once before any change (src/test/fixtures/helper-unseen-1.ts).
const totals={good:0,total:0,absurd:0},unseen1=process.argv.includes("--unseen1"),unseen2=process.argv.includes("--unseen2");// `--unseen2`: 50 more, scored once after the fixes: the honest result.
const holdout=process.argv.includes("--holdout"),misses=process.argv.includes("--misses"),only=process.argv.find(a=>/^(sa|ae|om|eg|iq)$/.test(a));
for(const m of HELPER_MARKETS){
 if(only&&only!==m)continue;
 const s=unseen2?scoreStore(m,UNSEEN_2[m]):unseen1?scoreStore(m,UNSEEN_1[m]):holdout?scoreStore(m,HOLDOUT[m]):scoreStore(m);
 totals.good+=s.good;totals.total+=s.total;totals.absurd+=s.absurd;
 console.log(`${m}: ${s.good}/${s.total} good (${Math.round(100*s.good/s.total)}%), ${s.absurd} absurd`);
 if(misses)for(const {c,v} of s.verdicts)if(!v.good)console.log(`  ${v.absurd?"ABSURD":"miss  "} [${c.expect}] ${c.before?c.before.join(" > ")+" > ":""}${c.q}\n     why: ${v.why}\n     text: ${v.text.slice(0,110)}\n     cards: ${v.cards.slice(0,4).map(t=>t.slice(0,48)).join(" | ")}`);
}
console.log(`all: ${totals.good}/${totals.total} good (${Math.round(100*totals.good/totals.total)}%), ${totals.absurd} absurd`);
