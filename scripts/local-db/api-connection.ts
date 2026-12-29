// The connection the tests make API calls on. Supabase refuses an UPDATE or DELETE without WHERE there (safeupdate), so this one does too:
// "Connect Telegram" failed on the real store because the practice copy had not known that (29 Dec 2026).
import { SQL } from "bun";
export async function apiSql(url: string, max = 4): Promise<SQL> {
  const api = new SQL(url, { max, connection: { session_preload_libraries: "safeupdate" } } as SQL.Options);
  const said = await api.unsafe("update public.owner_channel set code_tries = code_tries").then(() => "accepted", (e: Error) => e.message);
  if (!said.includes("requires a WHERE clause")) throw Error("the API connection has no protection against an UPDATE without WHERE: " + said);
  return api;
}
