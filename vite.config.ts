// @lovable.dev/vite-tanstack-config already includes the following — do NOT add them manually
// or the app will break with duplicate plugins:
//   - TanStack devtools (dev-only, first), tanstackStart, viteReact, tailwindcss, tsConfigPaths,
//     nitro (build-only using cloudflare as a default target), VITE_* env injection, @ path alias,
//     React/TanStack dedupe, error logger plugins, and sandbox detection (port/host/strictPort).
// Never set ssr.external or resolve.external: the Worker has no runtime module resolution, so
// the build fails. Never add compression (compressPublicAssets, vite-plugin-compression):
// hosting already compresses at the edge.
// You can pass additional config via defineConfig({ vite: { ... }, etc... }) if needed.
import { fileURLToPath } from "node:url";
import { defineConfig } from "@lovable.dev/vite-tanstack-config";

/**
 * A WebAssembly file (`x.wasm?module`, used by feed-picture.server.ts) passes untouched through the page build and is picked up by
 * the Worker build, which ships it beside the Worker as a compiled module: the runtime refuses to compile one from bytes.
 */
const wasmForTheWorker = {
  name: "wasm-for-the-worker",
  enforce: "pre" as const,
  resolveId(this: { environment?: { name: string } }, id: string) {
    if (!id.endsWith(".wasm?module") || this.environment?.name !== "ssr") return null;
    // The mark stays on the address: fileURLToPath drops it, and a file the Worker build cannot read itself (SIMD) would then be started without its imports.
    return { id: fileURLToPath(new URL("./node_modules/" + id, import.meta.url)) + "?module", external: "absolute" as const };
  },
};

/**
 * An ad blocker refuses files by their name. The store's own program is cut into files named after its modules, and the page cannot start without
 * `analytics-….js` or `tiktok-settings-….js`: one of them refused and the order button was dead (found on the live store, 1 Jan 2027).
 * They get a name that says nothing. Sentry's file keeps its own: it is asked for late and nothing waits for it. Checked by scripts/blocker-check.cjs.
 */
const BLOCKED_NAMES = /(^|[^a-z])ads?([^a-z]|$)|analytics|track|pixel|tiktok|snap|meta-|facebook|capi|consent|banner|utm|visit-source/i;

export default defineConfig({
  vite: {
    plugins: [wasmForTheWorker],
    // The page's code is written for phones down to iOS 14.5 and Android browser 88 (docs/handoff/OLD-PHONES.md); the build's own default would be
    // iOS 16.4 and Android 111. The stylesheet stays as it is: older phones get their own copy (src/lib/old-phones.ts).
    environments: { client: { build: { target: ["chrome88", "safari14.1", "ios14.5", "firefox85"], cssTarget: ["chrome111", "edge111", "firefox114", "safari16.4", "ios16.4"],
      rollupOptions: { output: { chunkFileNames: (chunk: { name: string }) => (BLOCKED_NAMES.test(chunk.name) ? "assets/part-[hash].js" : "assets/[name]-[hash].js") } } } } },
  },
  tanstackStart: {
    // Redirect TanStack Start's bundled server entry to src/server.ts (our SSR error wrapper).
    // nitro/vite builds from this
    server: { entry: "server" },
  },
});
