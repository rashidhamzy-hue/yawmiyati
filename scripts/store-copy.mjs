/** A throw-away copy of this repository, changed, built and served in Cloudflare's own runtime on made-up data. Used by brand-rename-proof.mjs and domain-move-proof.mjs. */
import { execFileSync, spawn } from "node:child_process";
import { cpSync, existsSync, mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
/** `db`: the port of the stand-in database. EDGE_TOOLS names a folder with wrangler installed. */
export function storeCopy(name, db) {
  const tools = process.env.EDGE_TOOLS, wrangler = tools && join(tools, "node_modules/.bin/wrangler");
  if (!wrangler || !existsSync(wrangler)) { console.error("EDGE_TOOLS must name a folder with wrangler installed"); process.exit(2); }
  const work = mkdtempSync(join(tmpdir(), name + "-")), copy = join(work, "store"), started = [];
  const key = join(work, "key.pem"), cert = join(work, "cert.pem"), database = `https://127.0.0.1:${db}`;
  mkdirSync(copy);
  for (const f of execFileSync("git", ["ls-files", "-co", "--exclude-standard", "-z"], { cwd: ROOT, maxBuffer: 1 << 28 }).toString().split("\0")) if (f && existsSync(join(ROOT, f))) cpSync(join(ROOT, f), join(copy, f));
  execFileSync("cp", ["-al", join(ROOT, "node_modules"), join(copy, "node_modules")]);
  execFileSync("openssl", ["req", "-x509", "-newkey", "rsa:2048", "-nodes", "-keyout", key, "-out", cert, "-days", "2", "-subj", "/CN=127.0.0.1", "-addext", "subjectAltName=IP:127.0.0.1"], { stdio: "ignore" });
  const run = (cmd, args, env = {}) => execFileSync(cmd, args, { cwd: copy, env: { ...process.env, ...env }, stdio: ["ignore", "pipe", "inherit"], maxBuffer: 1 << 28 }).toString();
  const start = (cmd, args, cwd, env) => { const p = spawn(cmd, args, { cwd, env: { ...process.env, ...env }, stdio: "ignore", detached: true }); started.push(p); return p; };
  const end = (p) => { try { process.kill(-p.pid); } catch { /* already gone */ } };
  return {
    copy, work, run, end, key, cert,
    data: join(copy, "scripts/local-shop/fixtures-cases"),
    build: () => run("bun", ["run", "build"], { VITE_YAWMIYATI_SUPABASE_URL: database }),
    standIn: () => start("node", ["scripts/local-shop/mock-supabase.mjs"], copy, { PORT: String(db), FIXTURES: "fixtures-cases", LOCAL_PICTURES: "1", PICTURES: "off", QUIET: "1", CHECKOUT_ON: "1", TLS_KEY: key, TLS_CERT: cert }),
    /** Serves the built store. With `host` the store is told it stands on https://<host>. */
    serve: async (port, host) => {
      const p = start(wrangler, ["dev", "--ip", "127.0.0.1", "--port", String(port), "--inspector-port", String(port + 100), "--persist-to", join(work, "state-" + port), ...(host ? ["--host", host] : [])], join(copy, ".output"),
        { NODE_EXTRA_CA_CERTS: cert, NO_PROXY: "127.0.0.1", no_proxy: "127.0.0.1", WRANGLER_SEND_METRICS: "false" });
      for (let i = 0; i < 120; i++) { try { if ((await fetch(`http://127.0.0.1:${port}/robots.txt`, { redirect: "manual" })).status < 500) return p; } catch { /* not up yet */ } await new Promise((r) => setTimeout(r, 500)); }
      throw new Error("the store did not start on port " + port);
    },
    stop: () => { started.forEach(end); if (process.env.KEEP) console.log("Copy kept in " + copy); else rmSync(work, { recursive: true, force: true }); },
  };
}
