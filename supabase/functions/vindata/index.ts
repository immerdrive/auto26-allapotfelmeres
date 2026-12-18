// VIN-lekérdezés (VINdata.io): gyári adatok és felszereltség az alvázszámból.
// Csak bejelentkezett felhasználó hívhatja; a kulcs a szerveren marad: `supabase secrets set --env-file supabase/functions/.env`
// (a fájl gitignore-olt, sablon: supabase/functions/.env.example). Kulcs nélkül 503-mal, magyar üzenettel válaszol.
// A kliens csak jóváhagyott, formailag ellenőrzött alvázszámot küld, és a kapott választ a felmérésben tárolja (nem kérdez újra).
import { ENDPOINT, errorFor, normalise, VIN_RE } from "./logic.ts";

const CORS = {
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, "Content-Type": "application/json" } });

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

Deno.serve(async (req) => withCors(req, await handler(req)));
async function handler(req: Request): Promise<Response> {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json(405, { error: "Csak POST." });

  const auth = req.headers.get("Authorization") || "";
  const u = await fetch(`${Deno.env.get("SUPABASE_URL")}/auth/v1/user`, {
    headers: { Authorization: auth, apikey: Deno.env.get("SUPABASE_ANON_KEY") || "" },
  });
  if (!auth.startsWith("Bearer ") || !u.ok) return json(401, { error: "Bejelentkezés szükséges." });

  const key = Deno.env.get("VINDATA_API_KEY");
  if (!key) return json(503, { error: "A VIN-lekérdezés még nincs bekapcsolva (hiányzik a VINdata API-kulcs)." });

  let body: { vin?: string };
  try { body = await req.json(); } catch { return json(400, { error: "Hibás kérés." }); }
  const vin = String(body.vin || "").toUpperCase().trim();
  if (!VIN_RE.test(vin)) return json(400, { error: "Érvénytelen alvázszám (17 karakter, I/O/Q nélkül)." });

  try {
    const r = await fetch(`${ENDPOINT}?vin=${encodeURIComponent(vin)}&features=1`, {
      headers: { "x-api-key": key }, signal: AbortSignal.timeout(60_000),
    });
    if (!r.ok) { const e = errorFor(r.status); return json(e.status, { error: e.error }); }
    return json(200, normalise(await r.json()));
  } catch (e) {
    console.error(e);
    return json(502, { error: "A VINdata szolgáltatás nem érhető el, próbáld újra később." });
  }
}
