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
// CORS: csak a saját oldalaink (GitHub Pages, később a Cloudflare Pages-domain: ALLOWED_ORIGINS, vesszővel) és a helyi fejlesztés.
const ORIGINS = (Deno.env.get("ALLOWED_ORIGINS") ?? "https://immerdrive.github.io").split(",").map((s) => s.trim()).filter(Boolean);
const originOk = (o: string) => ORIGINS.includes(o) || /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(o);
const withCors = (req: Request, res: Response) => {
  const o = req.headers.get("Origin") || "";
  const h = new Headers(res.headers);
  h.set("Vary", "Origin");
  if (o && originOk(o)) h.set("Access-Control-Allow-Origin", o);
  return new Response(res.body, { status: res.status, headers: h });
};

Deno.serve(async (req) => withCors(req, await handle(req, env, admin)));
