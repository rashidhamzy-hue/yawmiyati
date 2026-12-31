/**
 * THE SWITCH for what the helper learns (docs/handoff/HELPER-LEARNS.md). On since migration 20270125100000_helper_learns.sql was applied (31 Dec 2026):
 * off, no browser asks or sends anything, and none of `helper-learning.ts` is downloaded. The owner's own switch in /admin comes after it.
 */
export const HELPER_LEARNS:boolean=true;
