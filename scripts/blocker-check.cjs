/**
 * No file the store's pages need may carry a name an ad blocker refuses (1 Jan 2027, vite.config.ts). Reads the built files:
 *   bun run build && node scripts/blocker-check.cjs
 */
const {readdirSync}=require("node:fs"),{join}=require("node:path");
const dir=process.argv[2]??join(__dirname,"..",".output","public","assets");
// The eight signs of the fingerprint at the end are chance, not a name. The owner's pages are not a shopper's.
const bad=readdirSync(dir).filter(f=>/\.js$/.test(f)&&!/^(admin|Owner)/.test(f)&&/(^|[^a-z])ads?[^a-z]|analytics|track|pixel|tiktok|snapchat|facebook|banner/i.test(f.replace(/-.{8}\.js$/,"")));
for(const f of bad)console.log("a blocker may refuse "+f);
console.log(bad.length?bad.length+" file(s) to rename (BLOCKED_NAMES in vite.config.ts)":"no file name a blocker would refuse");
process.exit(bad.length?1:0);
