/* The brand's plain values for scripts that run on Node and cannot import TypeScript: read from the one configuration
   (supabase/functions/_shared/brand.ts). In a shell: node scripts/brand-value.cjs origin */
const {readFileSync}=require("node:fs"),{join}=require("node:path");
const source=readFileSync(join(__dirname,"..","supabase","functions","_shared","brand.ts"),"utf8");
const field=name=>{const m=new RegExp("^  "+name+': "([^"]*)",$',"m").exec(source);if(!m)throw Error("brand.ts has no "+name);return m[1];};
const brand={nameAr:field("nameAr"),nameLatin:field("nameLatin"),domain:field("domain")};
// A move that is done (DOMAIN-MOVE.md): the new domain is the address.
const move=/^  move: \{ to: "([^"]*)", stage: "(\w+)" \}/m.exec(source);if(!move)throw Error("brand.ts has no move");
if(move[1]&&move[2]==="moved")brand.domain=move[1];
brand.origin="https://"+brand.domain;
module.exports=brand;
if(require.main===module)console.log(brand[process.argv[2]]??JSON.stringify(brand));
