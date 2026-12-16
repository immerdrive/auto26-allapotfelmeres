// Felhasználókezelés (csak admin). A logika a logic.ts-ben van. Titkot nem kell beállítani: a SUPABASE_* változókat
// a futtatókörnyezet adja. Opcionális: `supabase secrets set APP_URL=https://…/web/` (a jelszó-beállító oldal címe).
import { createClient } from "npm:@supabase/supabase-js@2.120.0";
import { handle } from "./logic.ts";

const url = Deno.env.get("SUPABASE_URL") || "";
const admin = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "", { auth: { persistSession: false, autoRefreshToken: false } });
const env = {
  url,
  anonKey: Deno.env.get("SUPABASE_ANON_KEY") || "",
  appUrl: Deno.env.get("APP_URL") || "https://immerdrive.github.io/auto26-allapotfelmeres/web/",
};
Deno.serve((req) => handle(req, env, admin));
