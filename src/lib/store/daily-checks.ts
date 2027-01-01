/**
 * Do the stores' prices and stock get looked at every day? No, since 31 Dec 2026: the catalogue pause stops the syncs and the nightly price
 * work (docs/handoff/CATALOGUE-PAUSE.md). While this is false no page says "every day" (story-copy.ts, `dailyLine`; story.test.tsx).
 * Whoever ends the pause turns it to true once the first full night has passed.
 */
export const DAILY_CHECKS_RUN:boolean=false;
