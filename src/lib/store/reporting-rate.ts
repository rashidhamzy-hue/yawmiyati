import { MARKETS, minorToUsd, reported, type Market } from "../../../supabase/functions/_shared/brain/markets";

// The dollar rate the owner reads (reporting_rates, Settings): kept here once the owner's page has read it. Until then, and
// before its database update, dollars are shown at the rate that sets the prices.
const rates: Partial<Record<Market, number>> = {};
export function keepRates(rows: readonly { store: Market; per_usd: number }[] | null | undefined): void { for (const r of rows ?? []) if (Number(r.per_usd) > 0) rates[r.store] = Number(r.per_usd); }
export const reportUsd = (minor: number, market: Market): number => minorToUsd(minor, reported(MARKETS[market], rates[market]));
