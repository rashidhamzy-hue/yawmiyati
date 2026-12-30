import { chromeCopy } from "./store/chrome-copy";
import { BRAND } from "./brand";
import { marketIdentity } from "./store/market-identity";

const escapeHtml = (text: string) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
/** One declaration twice: hex for old browsers, then the token's own value. */
const both = (property: string, colour: keyof typeof BRAND.colours) => `${property}: ${BRAND.colours[colour].hex}; ${property}: ${BRAND.colours[colour].css};`;
const STORES = ["sa", "ae", "om", "eg", "iq"] as const;

/**
 * The server's own 500 page (server.ts, start.ts), shown when the app itself could not render.
 * Arabic and right to left, from the dictionary's error words (chrome.error*): the page knows no market and the four
 * texts are the same in all five, so it reads the Saudi dictionary (words audit, 25 Dec 2026: it was English).
 * It stands alone: no stylesheet, font, picture or script of the app (the app is what failed), and no request to any
 * other address. The brand's colours come from the brand configuration (hex, then the token's oklch value);
 * the neutral ones repeat src/styles.css. It offers the way back: try again, the
 * home (the visitor's own store, or the chooser), and each of the five stores by name. Never indexed.
 */
export function renderErrorPage(): string {
  const copy = chromeCopy("sa");
  const title = escapeHtml(copy.errorTitle), body = escapeHtml(copy.errorBody), retry = escapeHtml(copy.errorRetry), home = escapeHtml(copy.errorHome);
  const stores = STORES.map((m) => `<a href="/${m}">${escapeHtml(marketIdentity[m].name)}</a>`).join("");
  return `<!doctype html>
<html lang="ar" dir="rtl">
  <head>
    <meta charset="utf-8" />
    <title>${title}</title>
    <meta name="robots" content="noindex,nofollow" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <style>
      body { font: 16px/1.8 system-ui, -apple-system, "Segoe UI", Tahoma, sans-serif; ${both("background", "background")} ${both("color", "foreground")} display: grid; place-items: center; min-height: 100vh; margin: 0; padding: 1.5rem; box-sizing: border-box; }
      .card { max-width: 30rem; width: 100%; box-sizing: border-box; text-align: center; padding: 2rem 1.5rem; background: #fffefd; border: 1px solid #e3dfda; border-radius: 1.5rem; }
      .brand { font-size: 1.5rem; font-weight: 800; ${both("color", "primary")} margin: 0 0 1.25rem; }
      .brand span { ${both("color", "gold")} }
      h1 { font-size: 1.25rem; line-height: 1.5; margin: 0 0 0.5rem; }
      p { color: #685059; color: oklch(0.46 0.035 355); margin: 0 0 1.5rem; }
      .actions, nav { display: flex; gap: 0.5rem; justify-content: center; flex-wrap: wrap; }
      nav { margin-top: 1.25rem; padding-top: 1.25rem; border-top: 1px solid #e3dfda; }
      a, button { display: inline-flex; align-items: center; justify-content: center; min-height: 44px; box-sizing: border-box; padding: 0 1.1rem; border-radius: 999px; font: inherit; font-weight: 700; cursor: pointer; text-decoration: none; border: 1px solid transparent; }
      .primary { ${both("background", "primary")} color: #fefbfb; }
      .secondary, nav a { background: #fffefd; color: ${BRAND.colours.foreground.hex}; border-color: #e3dfda; }
      nav a { font-size: 0.875rem; }
      a:focus-visible, button:focus-visible { outline: 2px solid ${BRAND.colours.primary.hex}; outline-offset: 2px; }
    </style>
  </head>
  <body>
    <main class="card">
      <div class="brand">${escapeHtml(copy.brand)}<span aria-hidden="true">${escapeHtml(BRAND.wordmarkMark)}</span></div>
      <h1>${title}</h1>
      <p>${body}</p>
      <div class="actions">
        <button type="button" class="primary" onclick="location.reload()">${retry}</button>
        <a class="secondary" href="/">${home}</a>
      </div>
      <nav aria-label="${escapeHtml(copy.chooserStoresLabel)}">${stores}</nav>
    </main>
  </body>
</html>`;
}
