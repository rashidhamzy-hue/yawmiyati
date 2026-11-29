/**
 * Prints the dictionary labels the browser checks look controls up by, as JSON on stdout.
 * The checks read this instead of repeating Arabic strings, so a wording change in the dictionary can never
 * break a check's own selectors again (that happened in session 4 and again in session 5).
 * Usage: bun scripts/qa-labels.ts
 */
import { marketDictionary } from "../src/lib/store/dictionary";
import type { MarketCode } from "../src/lib/store/markets";
const markets: MarketCode[] = ["sa", "ae", "om", "eg", "iq"];
const out = Object.fromEntries(markets.map((m) => {
  const d = marketDictionary(m);
  return [m, { heroSearch: d.experience.searchCta, searchDialog: d.pages.searchDialog, searchClose: d.pages.searchClose, searchInput: d.pages.searchInput,
    quickNav: d.chrome.quickNav, tabSearch: d.chrome.tabSearch, assistantOpen: d.assistant.openLabel, increase: d.shop.increase, confirmOrder: d.shop.confirmOrder }];
}));
process.stdout.write(JSON.stringify(out));
