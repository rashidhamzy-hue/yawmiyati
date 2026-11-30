// The market's WooCommerce connector key, from Vault (stored by the one-click link, yawmiyati-woo-connect).
// The old WOO_<MKT>_* function secrets belong to the retired test store and are never read.
export type VaultWoo = { url: string; key: string; secret: string };
export async function vaultWoo(supabaseUrl: string, serviceKey: string, market: string, f: typeof fetch = fetch): Promise<VaultWoo | null> {
  try {
    const r = await f(supabaseUrl.replace(/\/$/, "") + "/rest/v1/rpc/woo_credentials", {
      method: "POST", headers: { apikey: serviceKey, authorization: "Bearer " + serviceKey, "content-type": "application/json" },
      body: JSON.stringify({ p_store: market }), signal: AbortSignal.timeout(8000),
    });
    if (!r.ok) return null;
    const v = await r.json() as Partial<VaultWoo> | null;
    return v && typeof v.url === "string" && typeof v.key === "string" && typeof v.secret === "string" && v.url.startsWith("https://") ? { url: v.url, key: v.key, secret: v.secret } : null;
  } catch { return null; }
}
