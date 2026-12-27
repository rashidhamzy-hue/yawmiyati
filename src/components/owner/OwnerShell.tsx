// The frame of the owner's three pages (27 Dec 2026): the header, the sign-in and the way between Today, Analytics and
// Products. The session is the tab's own (useOwnerSession), so moving between the pages never asks for the password again.
import { LockKeyhole, LogOut } from "lucide-react";
import { useState, type FormEvent, type ReactNode } from "react";
import { BRAND } from "@/lib/brand";
import { publicBrowserConfig } from "@/lib/store/staging-public-config";
import { useOwnerSession } from "@/components/owner/useOwnerSession";

const inputClass = "block h-12 w-full rounded-card border bg-background px-4 text-base outline-none transition-shadow focus:border-primary focus:ring-2 focus:ring-primary/20";
const PAGES = [["today", "/admin", "Today"], ["analytics", "/admin/analytics", "Analytics"], ["products", "/admin/products", "Products"]] as const;
export type OwnerPageProps = { origin: string; publicKey: string; token: string };

function Pages({ current }: { current: typeof PAGES[number][0] }) {
  return <nav aria-label="Owner pages" className="order-last flex w-full gap-1 sm:order-none sm:w-auto">
    {PAGES.map(([id, to, name]) => <a key={id} href={to} aria-current={id === current ? "page" : undefined}
      className={"inline-flex min-h-11 flex-1 items-center justify-center border-b-2 px-3 text-sm font-semibold sm:flex-none " + (id === current ? "border-primary text-primary" : "border-transparent text-muted-foreground")}>{name}</a>)}
  </nav>;
}

export function OwnerShell({ page, children }: { page: typeof PAGES[number][0]; children: (p: OwnerPageProps) => ReactNode }) {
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
      <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-x-3 px-4 pt-1 sm:py-1 md:px-8">
        <span className="text-lg font-extrabold tracking-tight text-primary">{BRAND.nameLatin.toLowerCase()}<span className="text-gold">{BRAND.wordmarkMark}</span><span className="ml-2 rounded-full bg-primary-soft px-2.5 py-1 align-middle text-2xs font-bold uppercase tracking-wider text-primary">Owner</span></span>
        {signedIn && <Pages current={page} />}
        {signedIn ? <button type="button" onClick={session.signOut} className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-muted-foreground underline"><LogOut className="h-4 w-4" aria-hidden="true" />Sign out</button>
          : <span className="inline-flex items-center gap-2 text-xs font-semibold text-muted-foreground"><LockKeyhole className="h-4 w-4 text-primary" aria-hidden="true" />Private</span>}
      </div>
    </header>
    <div className="mx-auto max-w-5xl px-4 pt-3 md:px-8">
      {!origin || !key ? <p role="status" className="rounded-card border bg-card p-6 text-sm">This page is not connected to the store's database. Tell Claude: "the owner page says it is not connected".</p>
        : !signedIn && session.busy && !email ? <p role="status" className="py-6 text-center text-sm text-muted-foreground">Opening your page…</p>
        : !signedIn ? <form onSubmit={submit} className="mx-auto mt-6 max-w-sm space-y-5 rounded-media border bg-card p-7 shadow-soft">
            <div className="grid h-12 w-12 place-items-center rounded-card bg-primary-soft text-primary"><LockKeyhole className="h-6 w-6" aria-hidden="true" /></div>
            <div><h1 className="text-2xl font-extrabold">Owner sign in</h1><p className="mt-1 text-sm text-muted-foreground">{BRAND.nameLatin} · all five stores</p></div>
            <label className="block space-y-1.5 text-sm font-semibold"><span>Email</span><input className={inputClass} type="email" inputMode="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} /></label>
            <label className="block space-y-1.5 text-sm font-semibold"><span>Password</span><input className={inputClass} type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} /></label>
            {session.error && <p role="alert" className="rounded-card border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">{session.error}</p>}
            <button disabled={session.busy} className="btn-primary btn-compact w-full">{session.busy ? "Signing in…" : "Sign in"}</button>
          </form>
        : children({ origin, publicKey: key, token: session.token })}
    </div>
  </main>;
}
