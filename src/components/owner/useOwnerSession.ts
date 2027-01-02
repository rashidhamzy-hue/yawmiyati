// The owner's sign-in for the short page (/admin): the same session the older page (/admin/details) keeps, so moving
// between the two in one tab never asks for the password twice. The refresh token lives in sessionStorage for this tab
// only; closing the tab or "Sign out" clears it.
import { useCallback, useEffect, useRef, useState } from "react";
import { dashboardClient, type OwnerSession } from "@/lib/store/dashboard-client";
import { keepOwnerAccess, OWNER_ACCESS_KEY, ownerAccessToken } from "@/lib/store/owner-session";

export const OWNER_REFRESH_KEY = "yawmiyati-owner-refresh";
/** The seconds the tab's own access token still has: a page opened from another page starts at once with it instead of asking for a new one first. */
function keptSeconds(): number { try { const v = JSON.parse(window.sessionStorage.getItem(OWNER_ACCESS_KEY) ?? "null") as { exp?: unknown } | null; return typeof v?.exp === "number" ? Math.floor((v.exp - Date.now()) / 1000) : 0; } catch { return 0; } }

export function useOwnerSession(origin: string, publicKey: string) {
  const [token, setToken] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const gen = useRef(0);
  const forget = () => { try { window.sessionStorage.removeItem(OWNER_REFRESH_KEY); } catch { /* no storage */ } };

  const keepAlive = useCallback((s: OwnerSession) => {
    if (timer.current) clearTimeout(timer.current);
    // The storefront reads this (same tab only) to offer the owner a test order; the server checks the token itself.
    keepOwnerAccess(s);
    if (!s.refresh) return;
    try { window.sessionStorage.setItem(OWNER_REFRESH_KEY, s.refresh); } catch { /* private mode: memory only */ }
    const refresh = s.refresh, mine = gen.current;
    // Renew shortly before the session expires, so the Live link stays signed in for a long sync.
    timer.current = setTimeout(async () => {
      try { const next = await dashboardClient(origin, publicKey).refreshSession(refresh); if (mine === gen.current) { setToken(next.access); keepAlive(next); } }
      catch { if (mine === gen.current) { setError("Your session ended. Sign in again."); setToken(""); forget(); } }
    }, Math.max(60, s.expiresIn - 120) * 1000);
  }, [origin, publicKey]);

  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);
  // After a reload, or when arriving from the older page: resume from the tab's saved refresh token.
  const resumed = useRef(false);
  useEffect(() => {
    if (resumed.current || !origin || !publicKey) return;
    resumed.current = true;
    let saved: string | null = null;
    try { saved = window.sessionStorage.getItem(OWNER_REFRESH_KEY); } catch { /* no storage */ }
    if (!saved) return;
    const mine = ++gen.current, kept = ownerAccessToken(), left = keptSeconds();
    // At least five minutes left: no need to wait for a new session. It is renewed in time, as always.
    if (kept && left > 300) { setToken(kept); keepAlive({ access: kept, refresh: saved, expiresIn: left }); return; }
    setBusy(true);
    dashboardClient(origin, publicKey).refreshSession(saved)
      .then((s) => { if (mine === gen.current) { setToken(s.access); keepAlive(s); } })
      .catch(() => { if (mine === gen.current) forget(); })
      .finally(() => { if (mine === gen.current) setBusy(false); });
  }, [origin, publicKey, keepAlive]);

  const signIn = useCallback(async (email: string, password: string) => {
    setBusy(true); setError("");
    const mine = ++gen.current;
    try { const s = await dashboardClient(origin, publicKey).signInSession(email, password); if (mine === gen.current) { setToken(s.access); keepAlive(s); } }
    catch { if (mine === gen.current) setError("Sign-in failed. Check your email and password."); }
    finally { if (mine === gen.current) setBusy(false); }
  }, [origin, publicKey, keepAlive]);

  const signOut = useCallback(() => {
    gen.current++;
    if (timer.current) clearTimeout(timer.current);
    keepOwnerAccess(null); forget();
    setToken(""); setError(""); setBusy(false);
  }, []);

  return { token, error, busy, signIn, signOut };
}
