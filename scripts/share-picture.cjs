/* The share picture (public/share.jpg, 1200x630): what WhatsApp, Snapchat and the other apps show beside a link.
   Built from the owner's own files, cropped and never redrawn: the opening scene of the home page (the guide at her
   stall stands in it, 1 Jan 2027) and the stacked logo on the pale arch beside her. The logo and the slogan sit inside the middle 630x630 square, because a small preview shows only that
   square (src/test/share-picture.test.ts measures it). After a change of logo, slogan or these pictures:
     node scripts/share-picture.cjs            writes public/share.jpg
     node scripts/share-picture.cjs out.jpg    writes somewhere else, to look first */
const fs = require("fs"), path = require("path");
const root = path.join(__dirname, ".."), out = process.argv[2] || path.join(root, "public/share.jpg");
const slogan = /^  slogan: "([^"]*)",$/m.exec(fs.readFileSync(path.join(root, "supabase/functions/_shared/brand.ts"), "utf8"))[1];
/** Where the logo and the slogan stand: the test reads these, so the picture and its proof cannot drift apart. */
const CARD = { left: 480, top: 60, size: 430 };
/** How much of the scene's left edge is cropped: her face, her hand and the awning stay whole. */
const SCENE_LEFT = 120;
if (require.main !== module) { module.exports = { CARD, WIDTH: 1200, HEIGHT: 630 }; return; }
const { chromium } = require("playwright");
const b64 = (f, mime) => `data:${mime};base64,` + fs.readFileSync(path.join(root, f)).toString("base64");
const pic = (place) => { const fsn = fs.readdirSync(path.join(root, "public/pictures")).filter((n) => new RegExp(`^${place}-[0-9a-f]{8}-\\d+\\.webp$`).test(n)).sort((a, b) => +a.match(/-(\d+)\.webp/)[1] - +b.match(/-(\d+)\.webp/)[1]); return b64("public/pictures/" + fsn.at(-1), "image/webp"); };
(async () => {
  const br = await chromium.launch(), p = await br.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
  const html = `<html dir="ltr"><head><style>
  @font-face{font-family:H;src:url(${b64("src/fonts/heading-arabic.woff2", "font/woff2")})}
  body{margin:0;width:1200px;height:630px;position:relative;overflow:hidden;background:#fbf9f5}
  .scene{position:absolute;top:0;left:${-SCENE_LEFT}px;height:100%}
  .card{position:absolute;left:${CARD.left}px;top:${CARD.top}px;width:${CARD.size}px;height:${CARD.size}px;text-align:center}
  .glow{position:absolute;left:${CARD.left - 60}px;top:${CARD.top - 60}px;width:${CARD.size + 120}px;height:${CARD.size + 120}px;background:radial-gradient(closest-side,rgba(251,249,245,.95) 55%,rgba(251,249,245,0))}
  .card img{height:340px}
  .slogan{margin-top:14px;font:700 40px H;color:#2c3446}
  </style></head><body>
  <img class="scene" src="${pic("home-hero")}"><div class="glow"></div>
  <div class="card"><img src="${b64("public/logo/stacked.svg", "image/svg+xml")}"><div class="slogan" dir="rtl">${slogan}</div></div>
  </body></html>`;
  await p.setContent(html); await p.waitForTimeout(600);
  await p.screenshot({ path: out, type: "jpeg", quality: 86 }); await br.close();
})();
