/**
 * Starts the page's code just after the first paint, instead of with the page.
 *
 * Every page is drawn by the server (products, prices, pictures), so the shopper sees it without any of the page's
 * code. But the page used to ask for its code (about 20 files, 210-300 KB) at the same moment as its main picture and
 * fonts. On Lighthouse's slow phone everything asked for before the first paint shares one slow connection, so the
 * code made the picture and the text wait: about 300 ms on a real visit, 2.9-4.6 s in Lighthouse (5 Dec 2026).
 *
 * This removes the code's <link rel="modulepreload"> tags from the head and replaces the code's <script> at the end of
 * the page with a tiny script that adds the same links and script once the page's pictures are in and drawn (its load
 * event, then two frames), at once if she touches or types first, and in any case after 1.5 s (a background tab runs no
 * frames). The first version waited for one frame only: the product page's main picture is drawn a frame after the
 * first text, so the code still raced it (product page 87 on 5 Dec, others 97-98). The code itself is unchanged and
 * still fetched in parallel; on a real phone the page becomes interactive a little later, never more than 1.5 s.
 *
 * Streaming: the head is held until "</head>" (it is small: the stylesheet is added after this step), then the body
 * passes through with only a short tail held back to find the closing script tag across chunk boundaries. Text is
 * decoded with a streaming decoder, so an Arabic letter split across two chunks stays whole.
 */
const PRELOAD = /<link rel="modulepreload" href="(\/assets\/[^"<>]+\.js)"\s*\/?>/g;
const ENTRY = /<script type="module" async="" src="(\/assets\/[^"<>]+\.js)"><\/script>/;
const HOLD = 200; // longer than the entry script tag

export function loaderScript(preloads: readonly string[], entry: string): string {
  const data = JSON.stringify({ p: preloads, e: entry }).replace(/</g, "\\u003c");
  return `<script data-ym-defer="">(function(d){var o=${data},n=0;function g(){if(n)return;n=1;`
    + `for(var i=0;i<o.p.length;i++){var l=d.createElement("link");l.rel="modulepreload";l.href=o.p[i];d.head.appendChild(l);}`
    + `var s=d.createElement("script");s.type="module";s.src=o.e;d.body.appendChild(s);}`
    + `function a(){requestAnimationFrame(function(){requestAnimationFrame(function(){setTimeout(g,0);});});}`
    + `if(d.readyState==="complete")a();else addEventListener("load",a,{once:true});`
    + `["pointerdown","keydown","touchstart"].forEach(function(t){addEventListener(t,g,{once:true,passive:true,capture:true});});`
    + `setTimeout(g,1500);})(document)</script>`;
}

/** The same change on a whole page as text (used by the stream below, and by tests). */
export function deferHydrationText(html: string): string {
  const end = html.indexOf("</head>");
  if (end < 0) return html;
  const preloads: string[] = [];
  const head = html.slice(0, end).replace(PRELOAD, (_m, href: string) => { preloads.push(href); return ""; });
  const body = html.slice(end);
  const entry = ENTRY.exec(body);
  if (!entry) return html; // no entry script found: leave the page exactly as it was
  return head + body.slice(0, entry.index) + loaderScript(preloads, entry[1]!) + body.slice(entry.index + entry[0].length);
}

export function deferHydration(response: Response): Response {
  const type = response.headers.get("content-type") ?? "";
  if (!response.body || !type.includes("text/html")) return response;
  const decoder = new TextDecoder(), encoder = new TextEncoder();
  let head = "", tail = "", preloads: string[] = [], state: "head" | "body" | "done" = "head";
  const body = response.body.pipeThrough(new TransformStream<Uint8Array, Uint8Array>({
    transform(chunk, controller) {
      const text = decoder.decode(chunk, { stream: true });
      if (state === "done") { controller.enqueue(encoder.encode(text)); return; }
      if (state === "head") {
        head += text;
        const end = head.indexOf("</head>");
        if (end < 0) {
          // A page without a head close (an error page streamed oddly): never hold more than 64 KB.
          if (head.length > 65536) { state = "done"; controller.enqueue(encoder.encode(head)); head = ""; }
          return;
        }
        const before = head.slice(0, end).replace(PRELOAD, (_m, href: string) => { preloads.push(href); return ""; });
        tail = head.slice(end); head = "";
        controller.enqueue(encoder.encode(before));
        state = "body";
      } else tail += text;
      const entry = ENTRY.exec(tail);
      if (entry) {
        controller.enqueue(encoder.encode(tail.slice(0, entry.index) + loaderScript(preloads, entry[1]!) + tail.slice(entry.index + entry[0].length)));
        tail = ""; state = "done"; return;
      }
      if (tail.length > HOLD) { controller.enqueue(encoder.encode(tail.slice(0, tail.length - HOLD))); tail = tail.slice(tail.length - HOLD); }
    },
    flush(controller) {
      const rest = decoder.decode();
      if (state === "head") { controller.enqueue(encoder.encode(head + rest)); return; }
      let out = tail + rest;
      // The entry script was not in the expected form, so it was left untouched and still starts the page; give the
      // removed preloads back (at the end of the page) so its files are still fetched in parallel.
      if (state === "body") out += preloads.map(href => `<link rel="modulepreload" href="${href}"/>`).join("");
      if (out) controller.enqueue(encoder.encode(out));
    },
  }));
  const headers = new Headers(response.headers);
  headers.delete("content-length");
  return new Response(body, { status: response.status, statusText: response.statusText, headers });
}
