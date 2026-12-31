# Session H (31 Dec 2026): e-mails become cases

Built beside session G, code and tests only. **Nothing is applied, deployed or merged.** It waits for the owner's "G is finished". Everything is in `EMAIL-CASES.md`: what it does, the order of going live, the way back, names of settings and secrets, figures, what is not proven.

- New: migration `20270127090000`, function `yawmiyati-mail`, the mail program `workers/mail`, workflows "Case e-mail key" and "Deploy e-mail functions" (both by hand), a card in Settings, e-mails inside the cases.
- Changed: the Telegram bot shows e-mails and drafts and understands typed words after "Change". Not touched: `brand.ts`, store pages and texts, the logo, `wrangler.jsonc`.
- After G: merge main in, run `npx --yes bun@1.3.14 scripts/mail/build.ts --write`, then the steps in `EMAIL-CASES.md`. The signature is the guide's name and the store's name from `brand.ts`; today the guide's name is empty there, so drafts are signed with the store's name alone.
- Decided here: the small line under each answer says that an AI helper prepared it and the team checked it. "No answer needed" closes a case that was only a question. A sender whose check failed still gets a draft, but one that only asks for the two numbers.
