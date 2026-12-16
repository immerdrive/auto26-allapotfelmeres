// Felhasználókezelés az irodai felületről (csak adminnak): lista, meghívó, újraküldés, belépési link, letiltás.
// A logika külön fájlban van, hogy Denón kívül (node) is tesztelhető legyen; a bekötés az index.ts-ben.
// A szerepkör-ellenőrzés itt történik (a hívó JWT-jét az Auth szerver hitelesíti, a profil szerepkörét a service role olvassa).

export const ROLES = ["admin", "sales", "inspector"] as const;
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, "Content-Type": "application/json" } });

export type Env = { url: string; anonKey: string; appUrl: string };
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Admin = any;

const clean = (v: unknown, n: number) => String(v ?? "").replace(/[\u0000-\u001f]/g, " ").trim().slice(0, n);
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const FAR = "876000h"; // ~100 év: a „letiltás”

export async function handle(req: Request, env: Env, admin: Admin, fetchFn: typeof fetch = fetch): Promise<Response> {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json(405, { error: "Csak POST." });

  // 1) bejelentkezett felhasználó? (a tokent az Auth szerver ellenőrzi)
  const auth = req.headers.get("Authorization") || "";
  if (!auth.startsWith("Bearer ")) return json(401, { error: "Bejelentkezés szükséges." });
  const u = await fetchFn(`${env.url}/auth/v1/user`, { headers: { Authorization: auth, apikey: env.anonKey } });
  if (!u.ok) return json(401, { error: "Bejelentkezés szükséges." });
  const me = await u.json();
  if (!me || !me.id) return json(401, { error: "Bejelentkezés szükséges." });

  // 2) admin?
  const pr = await admin.from("profiles").select("role").eq("user_id", me.id).maybeSingle();
  if (pr.error || !pr.data || pr.data.role !== "admin") return json(403, { error: "Ehhez adminisztrátori jog kell." });

  let b: Record<string, unknown>;
  try { b = await req.json(); } catch { return json(400, { error: "Hibás kérés." }); }
  const action = String(b.action || "");

  // a célfelhasználó betöltése az azonosítóból
  const target = async () => {
    const id = clean(b.user_id, 64);
    if (!id) return null;
    const r = await admin.auth.admin.getUserById(id);
    return r.error || !r.data || !r.data.user ? null : r.data.user;
  };
  const pending = (x: { email_confirmed_at?: string | null; last_sign_in_at?: string | null }) => !x.email_confirmed_at && !x.last_sign_in_at;

  if (action === "list") {
    const [lu, lp] = await Promise.all([admin.auth.admin.listUsers({ page: 1, perPage: 200 }), admin.from("profiles").select("user_id, name, role")]);
    if (lu.error) return json(500, { error: "A felhasználók listája nem tölthető be." });
    const prof = new Map((lp.data || []).map((p: { user_id: string }) => [p.user_id, p]));
    const now = Date.now();
    const users = (lu.data.users || []).map((x: Record<string, any>) => {
      const p = (prof.get(x.id) || {}) as { name?: string; role?: string };
      const disabled = x.banned_until && new Date(x.banned_until).getTime() > now;
      return { id: x.id, email: x.email, name: p.name || x.user_metadata?.name || "", role: p.role || "inspector",
        status: disabled ? "disabled" : pending(x) ? "invited" : "active", last_sign_in_at: x.last_sign_in_at || null, invited_at: x.invited_at || null };
    });
    return json(200, { ok: true, users });
  }

  if (action === "invite") {
    const name = clean(b.name, 100), email = clean(b.email, 200).toLowerCase(), role = String(b.role || "");
    if (!name) return json(400, { error: "A név kötelező." });
    if (!EMAIL.test(email)) return json(400, { error: "Az e-mail-cím formátuma hibás." });
    if (!(ROLES as readonly string[]).includes(role)) return json(400, { error: "Ismeretlen szerepkör." });
    const r = await admin.auth.admin.inviteUserByEmail(email, { data: { name }, redirectTo: env.appUrl });
    if (r.error) {
      const m = String(r.error.message || "");
      if (/already.*regist|already been|exists/i.test(m)) return json(409, { error: "Ezzel az e-mail-címmel már van felhasználó." });
      // a felhasználó ilyenkor általában már létrejött: a „link” művelettel kézzel is el lehet juttatni neki a belépést
      return json(502, { error: "A meghívó e-mailt nem sikerült elküldeni: " + m, hint: "link" });
    }
    const id = r.data && r.data.user && r.data.user.id;
    if (id) {
      const up = await admin.from("profiles").update({ role, name }).eq("user_id", id);
      if (up.error) return json(500, { error: "A felhasználó létrejött, de a szerepkörét nem sikerült beállítani: " + up.error.message, user_id: id });
    }
    return json(200, { ok: true, user_id: id });
  }

  if (action === "resend") {
    const x = await target(); if (!x) return json(404, { error: "Ismeretlen felhasználó." });
    if (!pending(x)) return json(409, { error: "Ez a felhasználó már aktív; jelszó-emlékeztetőt a belépő oldalon kérhet." });
    const r = await admin.auth.admin.inviteUserByEmail(x.email, { data: x.user_metadata || {}, redirectTo: env.appUrl });
    if (r.error) return json(502, { error: "Nem sikerült elküldeni: " + r.error.message, hint: "link" });
    return json(200, { ok: true });
  }

  if (action === "link") {
    // belépési link kézi továbbításra (ha az e-mail nem megy): egyszer használatos, a jelszó-beállító oldalra visz
    const x = await target(); if (!x) return json(404, { error: "Ismeretlen felhasználó." });
    const r = await admin.auth.admin.generateLink({ type: "recovery", email: x.email, options: { redirectTo: env.appUrl } });
    const t = r.data && r.data.properties && r.data.properties.hashed_token;
    if (r.error || !t) return json(500, { error: "A linket nem sikerült előállítani." });
    return json(200, { ok: true, url: `${env.appUrl}?token_hash=${encodeURIComponent(t)}&type=recovery` });
  }

  if (action === "disable" || action === "enable") {
    const x = await target(); if (!x) return json(404, { error: "Ismeretlen felhasználó." });
    if (x.id === me.id) return json(400, { error: "Saját magadat nem tilthatod le." });
    const r = await admin.auth.admin.updateUserById(x.id, { ban_duration: action === "disable" ? FAR : "none" });
    if (r.error) return json(500, { error: "Nem sikerült: " + r.error.message });
    return json(200, { ok: true });
  }

  return json(400, { error: "Ismeretlen művelet." });
}
