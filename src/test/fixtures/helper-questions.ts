/**
 * The shopping helper's question sets (26 Dec 2026): real questions in each country's own words, asked of that store's
 * real titles of 26 Dec 2026 (helper-catalogue-<store>.json: slug, title, shown price, section, flags; no cost).
 * Each case says what a good answer must and must not hold. Scored by src/test/helper-eval.ts.
 *
 * Patterns are regular-expression sources tested on a title after `searchText` (أ/إ/آ → ا, ة → ه, ى → ي, ئ → ي,
 * ؤ → و, no diacritics, lower case), so write them in that folded spelling.
 */
export type HelperTopic="payment"|"delivery"|"returns"|"warranty"|"original"|"cancel"|"bestsellers"|"discount"|"quantity"|"order_status"|"free_delivery";
export type HelperCase={
 /** The shopper's message. */
 q:string;
 /** Earlier messages of the same conversation, sent first, in order (for a follow-up). */
 before?:readonly string[];
 /**
  * products: product cards. The first card matches `good`, at least half of the cards match it, none matches `bad`.
  * nothing:  the store has nothing suitable: no card, and the answer says so.
  * ask:      one short question back with tap buttons, and no card.
  * facts:    the store's published sentence for every topic in `facts` (no unrelated card).
  * compare:  two products side by side: the first matches `good`, the second `good2`.
  * health:   the fixed health sentence, no card.
  */
 expect:"products"|"nothing"|"ask"|"facts"|"compare"|"health";
 good?:string;good2?:string;
 /** A product that would be absurd for this question (a cooking pot as a gift for a child). */
 bad?:string;
 /** With "products": the cards are in rising price order. */
 cheapestFirst?:boolean;
 /** With "products": every card costs at most this (in the store's currency, whole units). */
 maxPrice?:number;
 /** Topics the answer must also state (with "facts", or next to cards for two questions in one message). */
 facts?:readonly HelperTopic[];
 /** A follow-up about one of the cards shown before: the answer shows exactly that card (0 = the first card shown). */
 card?:number;
 note?:string;
};
