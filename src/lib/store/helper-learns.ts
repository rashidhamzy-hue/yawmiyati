/**
 * THE SWITCH for what the helper learns (docs/handoff/HELPER-LEARNS.md). It stays off until migration 20270125100000_helper_learns.sql is applied:
 * off, no browser asks or sends anything, and none of `helper-learning.ts` is downloaded. The owner's own switch in /admin comes after it.
 */
export const HELPER_LEARNS:boolean=false;
