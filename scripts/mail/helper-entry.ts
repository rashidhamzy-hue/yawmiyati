/** The helper's rules and words that the mail function needs (docs/handoff/EMAIL-CASES.md). Bundled by scripts/mail/build.ts into
 *  supabase/functions/_shared/mail/helper.gen.js, because an edge function cannot import the storefront's files. No rule is written twice. */
import {dialectOf} from "../../src/lib/store/assistant-dialect";
import {askedIn} from "../../src/lib/store/assistant-voice";
import {spokenService} from "../../src/lib/store/assistant-facts";
import {heard} from "../../src/lib/store/support-flow";
import {guarded} from "../../src/lib/store/guard-words";
import {understood,latinKind} from "../../src/lib/store/customer-language";
import {orderNumberExample} from "../../src/lib/store/order-lookup";
import {phoneExample} from "../../src/lib/store/cod-checkout";
// Imported first and named here: the bundler of Bun 1.3 drops files that are only passed on.
export const mailHelper={dialectOf,askedIn,spokenService,heard,guarded,understood,latinKind,orderNumberExample,phoneExample};
