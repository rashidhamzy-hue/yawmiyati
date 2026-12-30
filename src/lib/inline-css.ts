/**
 * Writes the storefront stylesheet into every HTML page, just before </head>, so the first paint needs one request
 * instead of two (the 20 KB stylesheet used to block rendering for 0.5–0.8 s on a phone connection).
 * The root route links no stylesheet in production, so React finds the same head on the server and in the browser.
 * Works on the response stream: nothing is buffered beyond a few characters.
 */
export const INLINE_STYLE_MARK = "data-ym-css";
export function inlineStylesheet(response: Response, css: string, after = ""): Response {
  const type = response.headers.get("content-type") ?? "";
  if (!css || !response.body || !type.includes("text/html")) return response;
  const tag = `<style ${INLINE_STYLE_MARK}="">${css.replace(/<\/style/gi, "<\\/style")}</style>${after}`;
  // Works on bytes, never decoded text: "</head>" is plain ASCII, and decoding would drop the first bytes of an Arabic
  // letter that ends a chunk once the tag is found (the page then showed "�" in place of a letter).
  const tagBytes = new TextEncoder().encode(tag), mark = new TextEncoder().encode("</head>");
  let done = false, tail = new Uint8Array(0);
  const body = response.body.pipeThrough(new TransformStream<Uint8Array, Uint8Array>({
    transform(chunk, controller) {
      if (done) { controller.enqueue(chunk); return; }
      const bytes = tail.length ? concat(tail, chunk) : chunk;
      const at = indexOf(bytes, mark);
      if (at >= 0) { done = true; tail = new Uint8Array(0); controller.enqueue(concat(bytes.subarray(0, at), tagBytes, bytes.subarray(at))); return; }
      // "</head>" may be split across two chunks: hold back its length minus one.
      const keep = Math.min(mark.length - 1, bytes.length);
      if (bytes.length > keep) controller.enqueue(bytes.slice(0, bytes.length - keep));
      tail = bytes.slice(bytes.length - keep);
    },
    flush(controller) { if (tail.length) controller.enqueue(tail); },
  }));
  const headers = new Headers(response.headers);
  headers.delete("content-length");
  return new Response(body, { status: response.status, statusText: response.statusText, headers });
}

function concat(...parts: Uint8Array[]): Uint8Array {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) { out.set(p, at); at += p.length; }
  return out;
}
function indexOf(hay: Uint8Array, needle: Uint8Array): number {
  outer: for (let i = 0; i + needle.length <= hay.length; i++) {
    for (let j = 0; j < needle.length; j++) if (hay[i + j] !== needle[j]) continue outer;
    return i;
  }
  return -1;
}
