// The frame of the owner's pages (27 Dec 2026; the new frame of session M8): the sign-in, the menu and the chat with the Master. On a phone the menu is a
// bar at the bottom, where the thumb is: Today, Orders, Chat, Money, More. On a laptop it stands at the side, and from 1280 px the chat stays open at the
// right. The session is the tab's own (useOwnerSession), so moving between the pages never asks for the password again. Signed out, nothing else is drawn.
import { ChartColumn, Ellipsis, LockKeyhole, LogOut, Megaphone, MessageCircle, Package, Settings, ShoppingBag, Sun, Users, Wallet } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { BRAND } from "@/lib/brand";
import { BrandLogo } from "@/components/store/BrandLogo";
import { publicBrowserConfig } from "@/lib/store/staging-public-config";
import { CHAT_KEY, ChatPanel, ChatProvider, useChat } from "@/components/owner/OwnerChat";
import { PageLink } from "@/components/owner/page-link";
import { useOwnerSession } from "@/components/owner/useOwnerSession";

const inputClass = "block h-12 w-full rounded-card border bg-background px-4 text-base outline-none transition-shadow focus:border-primary focus:ring-2 focus:ring-primary/20";
const PAGES = [["today", "/admin", "Today", Sun], ["orders", "/admin/orders", "Orders", ShoppingBag], ["customers", "/admin/customers", "Customers", Users], ["products", "/admin/products", "Products", Package],
  ["money", "/admin/money", "Money", Wallet], ["marketing", "/admin/marketing", "Marketing", Megaphone], ["insights", "/admin/insights", "Insights", ChartColumn], ["settings", "/admin/settings", "Settings", Settings]] as const;
export type OwnerPageId = typeof PAGES[number][0];
export type OwnerPageProps = { origin: string; publicKey: string; token: string };
const BAR: readonly OwnerPageId[] = ["today", "orders", "money"];

/** The menu at the side, from 1024 px. */
function Side({ current, signOut }: { current: OwnerPageId; signOut: () => void }) {
  const { open, setOpen } = useChat();
  return <div className="sticky top-0 hidden h-dvh flex-col border-r bg-card lg:flex">
    <div className="flex items-center px-5 py-4 text-lg font-extrabold text-primary"><BrandLogo slot="wide" name={BRAND.nameLatin} /></div>
    <nav aria-label="Owner pages" className="flex flex-1 flex-col gap-1 overflow-y-auto px-3">
      {PAGES.map(([id, to, name, Icon]) => <PageLink key={id} href={to} aria-current={id === current ? "page" : undefined}
        className="ym-menu-row"><Icon className="h-5 w-5 shrink-0" aria-hidden="true" />{name}</PageLink>)}
    </nav>
    <div className="space-y-1 border-t px-3 py-3">
      <button type="button" aria-expanded={open} aria-controls="owner-chat" onClick={() => setOpen(!open)} className="ym-menu-row w-full xl:hidden"><MessageCircle className="h-5 w-5 text-primary" aria-hidden="true" />Ask the Master</button>
      <button type="button" onClick={signOut} className="ym-menu-row w-full text-muted-foreground"><LogOut className="h-5 w-5" aria-hidden="true" />Sign out</button>
    </div>
  </div>;
}

/** The bar at the bottom, under 1024 px: five places, and everything else behind "More". */
function Bar({ current, signOut }: { current: OwnerPageId; signOut: () => void }) {
  const chat = useChat(), [more, setMore] = useState(false), rest = PAGES.filter(([id]) => !BAR.includes(id));
  useEffect(() => { if (!more) return; const key = (e: KeyboardEvent) => { if (e.key === "Escape") setMore(false); }; window.addEventListener("keydown", key); return () => window.removeEventListener("keydown", key); }, [more]);
  const look = (on: boolean) => "flex min-h-14 min-w-0 flex-col items-center justify-center gap-0.5 border-t-2 text-2xs font-semibold " + (on ? "border-primary text-primary" : "border-transparent text-muted-foreground");
  const link = (id: OwnerPageId) => { const [, to, name, Icon] = PAGES.find((p) => p[0] === id)!; return <PageLink key={id} href={to} onClick={() => { chat.setOpen(false); setMore(false); }} aria-current={id === current ? "page" : undefined} className={look(id === current && !chat.open && !more)}><Icon className="h-5 w-5 shrink-0" aria-hidden="true" />{name}</PageLink>; };
  return <div className="lg:hidden">
    {more && <><button type="button" aria-label="Close the menu" tabIndex={-1} onClick={() => setMore(false)} className="fixed inset-0 z-40 cursor-default bg-foreground/30" />
      <nav id="owner-more" aria-label="More pages" className="fixed inset-x-0 bottom-[calc(3.5rem+env(safe-area-inset-bottom))] z-50 border-t bg-card px-3 pb-3 pt-3 shadow-soft">
        <div className="mx-auto max-w-xl">{rest.map(([id, to, name, Icon]) => <PageLink key={id} href={to} onClick={() => setMore(false)} aria-current={id === current ? "page" : undefined} className="ym-menu-row text-base"><Icon className="h-5 w-5 shrink-0" aria-hidden="true" />{name}</PageLink>)}
          <button type="button" onClick={signOut} className="ym-menu-row mt-1 w-full text-base text-muted-foreground"><LogOut className="h-5 w-5" aria-hidden="true" />Sign out</button></div>
      </nav></>}
    <nav aria-label="Main pages" data-bar="" className="fixed inset-x-0 bottom-0 z-50 grid grid-cols-5 border-t bg-card pb-[env(safe-area-inset-bottom)]">
      {link("today")}{link("orders")}
      <button type="button" aria-expanded={chat.open} aria-controls="owner-chat" onClick={() => { setMore(false); chat.setOpen(!chat.open); }} className={look(chat.open)}><MessageCircle className="h-5 w-5 shrink-0" aria-hidden="true" />Chat</button>
      {link("money")}
      <button type="button" aria-expanded={more} aria-controls="owner-more" onClick={() => { chat.setOpen(false); setMore(!more); }} className={look(more || (!chat.open && !BAR.includes(current)))}><Ellipsis className="h-5 w-5 shrink-0" aria-hidden="true" />More</button>
    </nav>
  </div>;
}

/** "/admin/orders#stock": the part is often drawn after its figures came, so the page waits for it, opens it and goes there. */
function useAnchor(ready: boolean) {
  useEffect(() => {
    if (!ready) return; let stop = 0;
    const look = () => {
      clearInterval(stop); const id = decodeURIComponent(window.location.hash.slice(1)); if (!id) return; let left = 40;
      stop = window.setInterval(() => { const at = document.getElementById(id); if (at && !at.hidden) { clearInterval(stop); const box = at instanceof HTMLDetailsElement ? at : at.querySelector<HTMLDetailsElement>(":scope > details"); if (box) box.open = true; at.scrollIntoView?.({ block: "start" }); } else if (--left <= 0) clearInterval(stop); }, 250);
    };
    look(); window.addEventListener("hashchange", look); return () => { clearInterval(stop); window.removeEventListener("hashchange", look); };
  }, [ready]);
}

export function OwnerShell({ page, children }: { page: OwnerPageId; children: (p: OwnerPageProps) => ReactNode }) {
  const { origin, key } = publicBrowserConfig(import.meta.env["VITE_YAWMIYATI_SUPABASE_URL"], import.meta.env["VITE_YAWMIYATI_SUPABASE_PUBLISHABLE_KEY"]);
  const session = useOwnerSession(origin, key);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const signedIn = Boolean(session.token), was = useRef(false);
  useAnchor(signedIn);
  // The talk with the Master belongs to the session: signed out, or ended, it is gone from the tab too.
  useEffect(() => { if (signedIn) was.current = true; else if (was.current) { was.current = false; try { window.sessionStorage.removeItem(CHAT_KEY); } catch { /* no storage */ } } }, [signedIn]);
  function submit(e: FormEvent) {
    e.preventDefault();
    void session.signIn(email, password).finally(() => setPassword(""));
  }
  const pill = <span className="rounded-full bg-primary-soft px-2.5 py-1 text-2xs font-bold uppercase tracking-wider text-primary">Owner</span>;
  if (signedIn) {
    const props: OwnerPageProps = { origin, publicKey: key, token: session.token };
    return <ChatProvider {...props}><div dir="ltr" className="min-h-screen bg-background text-foreground lg:grid lg:grid-cols-[13rem_minmax(0,1fr)] xl:grid-cols-[13rem_minmax(0,1fr)_21rem]" data-owner-frame="">
      <Side current={page} signOut={session.signOut} />
      <div className="min-w-0 pb-24 lg:pb-8">
        <header className="flex items-center justify-between gap-3 border-b bg-card px-4 py-1.5 lg:hidden"><span className="inline-flex min-h-11 items-center text-lg font-extrabold text-primary"><BrandLogo slot="wide" name={BRAND.nameLatin} /></span>{pill}</header>
        <main className="mx-auto max-w-6xl px-4 pt-3 lg:px-6 lg:pt-5">{children(props)}</main>
      </div>
      <ChatPanel {...props} />
      <Bar current={page} signOut={session.signOut} />
    </div></ChatProvider>;
  }
  return <main dir="ltr" className="min-h-screen bg-background pb-6 text-foreground">
    <header className="border-b border-border bg-card/95"><div className="mx-auto flex max-w-5xl items-center justify-between gap-x-3 px-4 py-1 md:px-8">
      <span className="inline-flex min-h-11 items-center gap-2 text-lg font-extrabold tracking-tight text-primary"><BrandLogo slot="wide" name={BRAND.nameLatin} />{pill}</span>
      <span className="inline-flex items-center gap-2 text-xs font-semibold text-muted-foreground"><LockKeyhole className="h-4 w-4 text-primary" aria-hidden="true" />Private</span></div></header>
    <div className="mx-auto max-w-5xl px-4 pt-3 md:px-8">
      {!origin || !key ? <p role="status" className="rounded-card border bg-card p-6 text-sm">This page is not connected to the store's database. Tell Claude: "the owner page says it is not connected".</p>
        : session.busy && !email ? <p role="status" className="py-6 text-center text-sm text-muted-foreground">Opening your page…</p>
        : <form onSubmit={submit} className="mx-auto mt-6 max-w-sm space-y-5 rounded-media border bg-card p-7 shadow-soft">
            <div className="grid h-12 w-12 place-items-center rounded-card bg-primary-soft text-primary"><LockKeyhole className="h-6 w-6" aria-hidden="true" /></div>
            <div><h1 className="text-2xl font-extrabold">Owner sign in</h1><p className="mt-1 text-sm text-muted-foreground">{BRAND.nameLatin} · all five stores</p></div>
            <label className="block space-y-1.5 text-sm font-semibold"><span>Email</span><input className={inputClass} type="email" inputMode="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} /></label>
            <label className="block space-y-1.5 text-sm font-semibold"><span>Password</span><input className={inputClass} type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} /></label>
            {session.error && <p role="alert" className="rounded-card border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">{session.error}</p>}
            <button disabled={session.busy} className="btn-primary btn-compact w-full">{session.busy ? "Signing in…" : "Sign in"}</button>
          </form>}
    </div>
  </main>;
}
