/**
 * The brand, for the storefront. The ONE source is `supabase/functions/_shared/brand.ts` (the edge functions run on
 * Deno and cannot import from `src/`, so the file lives where both sides can read it, like `payment-policy.ts`).
 * Edit the name, the domain, the slogan, the logo paths and the social links THERE; this file only passes them on.
 * A rename, step by step: docs/handoff/BRAND-RENAME.md.
 */
export * from "../../supabase/functions/_shared/brand";
