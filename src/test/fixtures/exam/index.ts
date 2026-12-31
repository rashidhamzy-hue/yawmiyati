import type {MarketCode} from "../../../lib/store/markets";
import {SA} from "./sa";
import {AE} from "./ae";
import {OM} from "./om";
import {EG} from "./eg";
import {IQ} from "./iq";
/**
 * The helper's exam (owner, 31 Dec 2026, docs/handoff/SESSION-36.md): at least 60 real-style questions per country, written before
 * the helper was changed. src/test/exam.ts plays and marks them; the paid model must pass the same exam before it is ever switched on.
 * It marks what an answer MEANS (the fee, the days, the right product), not its exact words, so that rules and a model are judged alike.
 *
 * One line: [kind, want, ...messages]. Numbers of pretend orders as in ../support-conversations.ts ({shipped}, {p} ...).
 * `want`, several with "+":
 *   p:<re>          the first product fits (folded title); p:<re>|max=<n> none dearer than n     none   no product at all
 *   cmp:<re>~<re>   these two side by side                 avail  says that it is available       ask    asks one short question back
 *   pay fee time ret free how    the store's own fact is in the answer (paying, delivery fee, delivery time, returns, free delivery, ordering)
 *   notime          no delivery time is confirmed here: says so, names none
 *   ask:order ask:phone ask:contact    asks for that      said:<state>   the recorded state      case:<topic> nocase person
 *   nowarr noorig nodisc nopromise     makes no such promise and says what is true
 *   health          points to a doctor, shows nothing      refuse  politely does not do it        bot    says it is automatic
 *   dial:<gulf|eg|iq|std>   answers in that way of speaking, no word of another                   re:<re> the last answer matches (folded)
 * An answer to an English message must be in English: that is checked without being asked for.
 */
export type ExamLine=readonly [kind:string,want:string,...turns:string[]];
export const EXAM:Readonly<Record<MarketCode,readonly ExamLine[]>>={sa:SA,ae:AE,om:OM,eg:EG,iq:IQ};
