// The owner's page (26 Dec 2026): one short screen in plain English and US dollars. The older, longer page is kept
// unlinked at /admin/details (src/routes/admin_.details.tsx) behind the same sign-in.
import { createFileRoute } from "@tanstack/react-router";
import { LockKeyhole, LogOut } from "lucide-react";
import { useState, type FormEvent } from "react";
import { BRAND } from "@/lib/brand";
import { pageRobots } from "@/lib/seo/indexing";
import { publicBrowserConfig } from "@/lib/store/staging-public-config";
import { OwnerSimple } from "@/components/owner/OwnerSimple";
import { useOwnerSession } from "@/components/owner/useOwnerSession";

export const Route = createFileRoute("/admin")({
  head: () => ({ meta: [{ title: BRAND.nameLatin + " | Owner" }, { name: "robots", content: pageRobots("/admin") }] }),
  component: OwnerPage,
});

const inputClass = "block h-12 w-full rounded-card border bg-background px-4 text-base outline-none transition-shadow focus:border-primary focus:ring-2 focus:ring-primary/20";

function OwnerPage() {
  const { origin, key } = publicBrowserConfig(import.meta.env["VITE_YAWMIYATI_SUPABASE_URL"], import.meta.env["VITE_YAWMIYATI_SUPABASE_PUBLISHABLE_KEY"]);
  const session = useOwnerSession(origin, key);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const signedIn = Boolean(session.token);
  function submit(e: FormEvent) {
    e.preventDefault();
    void session.signIn(email, password).finally(() => setPassword(""));
  }
  return <main dir="ltr" className="min-h-screen bg-background pb-3 text-foreground">
    <header className="border-b border-border bg-card/95">
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-1 md:px-8">
        <span className="text-lg font-extrabold tracking-tight text-primary">{BRAND.nameLatin.toLowerCase()}<span className="text-gold">{BRAND.wordmarkMark}</span><span className="ml-2 rounded-full bg-primary-soft px-2.5 py-1 align-middle text-2xs font-bold uppercase tracking-wider text-primary">Owner</span></span>
        {signedIn ? <button type="button" onClick={session.signOut} className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-muted-foreground underline"><LogOut className="h-4 w-4" aria-hidden="true" />Sign out</button>
          : <span className="inline-flex items-center gap-2 text-xs font-semibold text-muted-foreground"><LockKeyhole className="h-4 w-4 text-primary" aria-hidden="true" />Private</span>}
      </div>
    </header>
    <div className="mx-auto max-w-5xl px-4 pt-3 md:px-8">
      {!origin || !key ? <p role="status" className="rounded-card border bg-card p-6 text-sm">This page is not connected to the store's database. Tell Claude: "the owner page says it is not connected".</p>
        : !signedIn ? <form onSubmit={submit} className="mx-auto mt-6 max-w-sm space-y-5 rounded-media border bg-card p-7 shadow-soft">
            <div className="grid h-12 w-12 place-items-center rounded-card bg-primary-soft text-primary"><LockKeyhole className="h-6 w-6" aria-hidden="true" /></div>
            <div><h1 className="text-2xl font-extrabold">Owner sign in</h1><p className="mt-1 text-sm text-muted-foreground">{BRAND.nameLatin} · all five stores</p></div>
            <label className="block space-y-1.5 text-sm font-semibold"><span>Email</span><input className={inputClass} type="email" inputMode="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} /></label>
            <label className="block space-y-1.5 text-sm font-semibold"><span>Password</span><input className={inputClass} type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} /></label>
            {session.error && <p role="alert" className="rounded-card border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">{session.error}</p>}
            <button disabled={session.busy} className="btn-primary btn-compact w-full">{session.busy ? "Signing in…" : "Sign in"}</button>
          </form>
        : <OwnerSimple origin={origin} publicKey={key} token={session.token} />}
    </div>
  </main>;
}
