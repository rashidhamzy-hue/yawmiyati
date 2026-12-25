/**
 * THE indexing switch: the one place that says whether search engines may index yawmiyati.shop.
 *
 * OFF. Turning it on is the owner's launch decision (CLAUDE.md: "Needs the owner's explicit yes"). Nothing else in the
 * repository decides indexing: every page's robots tag, robots.txt and the X-Robots-Tag header read this constant
 * through `indexing.ts`. The guards `scripts/check-storefront-truth.mjs` and `scripts/check-m4g-release-boundary.mjs`
 * fail while it is not `false`, so a launch PR changes this line and those two guards, and nothing else.
 *
 * This file holds the constant alone so that a test can put the switch on (vi.mock) without touching the rules.
 */
export const INDEXING_LIVE=false as boolean;
