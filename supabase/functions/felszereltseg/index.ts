// Felszereltségi szint javaslat (MI-becslés) a bejelölt extrák alapján.
// Csak bejelentkezett felmérő hívhatja. A Claude-hoz CSAK járműadat megy (gyártmány, modell, évjárat, motor,
// kivitel, bejelölt extrák) – rendszám, alvázszám, név, fotó soha.
// Kulcs: `supabase secrets set ANTHROPIC_API_KEY=...`
import Anthropic from "npm:@anthropic-ai/sdk@1.19.0";

const MODEL = "claude-opus-5-5";
const CORS = {
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, "Content-Type": "application/json" } });

// a válasz szerkezete: a modell ezzel az eszközzel adja vissza az eredményt
const REF_LIST = (d: string) => ({ type: "array", items: { type: "string" }, description: d });
const ANSWER_TOOL = {
  name: "javaslat",
  description: "A végeredmény átadása: 1–3 felszereltségi szint jelölt, valószínűség szerint csökkenő sorrendben. Pontosan egyszer hívd, a kutatás végén.",
  strict: true,
  input_schema: {
    type: "object",
    additionalProperties: false,
    required: ["candidates", "note", "sources"],
    properties: {
      candidates: {
        type: "array",
        items: {
          type: "object",
          additionalProperties: false,
          required: ["name", "likelihood", "reason", "matching", "optional", "typical_missing"],
          properties: {
            name: { type: "string", description: "A felszereltségi szint gyári neve (pl. Feel, Shine, Style, M Sport), ha kell, motorral/csomaggal pontosítva." },
            likelihood: { type: "integer", description: "Becsült valószínűség százalékban (0–100); a jelöltek összege legfeljebb 100." },
            reason: { type: "string", description: "1–3 mondat magyarul: miért ez, mi szól mellette / ellene." },
            matching: REF_LIST("A bejelölt extrák kódjai, amelyek ebben a szintben szériatartozékok."),
            optional: REF_LIST("A bejelölt extrák kódjai, amelyek ebben a szintben NEM szériák (felár, csomag vagy utólagos)."),
            typical_missing: REF_LIST("A katalógus kódjai, amelyek ebben a szintben (ebben a modellévben) szériák, de NINCSENEK bejelölve. Csak biztos szériatartozékot írj ide, opcionálisat ne."),
          },
        },
      },
      note: { type: "string", description: "Rövid, általános megjegyzés magyarul (pl. ha az adatok kevesek, vagy a modellév határán van)." },
      sources: {
        type: "array",
        items: { type: "object", additionalProperties: false, required: ["title", "url"], properties: { title: { type: "string" }, url: { type: "string" } } },
        description: "A felhasznált források (árlista, prospektus, szakcikk).",
      },
    },
  },
};

const SYSTEM = `Egy budapesti használtautó-kereskedő felmérőjének segítesz. A felmérő bejelölte, milyen extrák vannak az autóban; ebből kell megbecsülnöd, melyik GYÁRI FELSZERELTSÉGI SZINT (pl. Active / Ambition / Style) lehet az autó.

Szabályok:
- Az adott gyártmány, modell, modellév (generáció, facelift) és motor szerint az európai (lehetőleg a magyar) piacon forgalmazott szintekből válassz. Ellenőrizd webes kereséssel a szintek nevét és szériafelszereltségét (gyári árlista, prospektus, megbízható szaksajtó); ne találj ki szintnevet.
- Adj 1–3 jelöltet, a legvalószínűbbel kezdve. Egy bejelölt extra lehet felár ellenében rendelt opció is, ezért egy szint attól még lehetséges, hogy nem minden bejelölt extra széria benne – de a sok „optional” csökkenti a valószínűséget. A szériatartozék hiánya (ha a felmérő nem jelölte be) erősebben szól a szint ellen.
- A „matching”, „optional” és „typical_missing” listákban CSAK a katalógus kódjait használd, pontosan úgy, ahogy a katalógusban szerepelnek (a | előtti rész).
- Ha a modell vagy az évjárat hiányzik, vagy az adatokból nem dönthető el, mondd ki őszintén, alacsony valószínűségekkel.
- Minden szöveg magyarul legyen, tömören. A végén a javaslat eszközzel add meg az eredményt.`;

type Car = Record<string, string | number | undefined>;
const S = (v: unknown, n = 120) => String(v ?? "").replace(/[\u0000-\u001f]/g, " ").slice(0, n).trim();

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

  // bejelentkezett felhasználó? (a felhasználói tokent az Auth szerver ellenőrzi)
  const auth = req.headers.get("Authorization") || "";
  const u = await fetch(`${Deno.env.get("SUPABASE_URL")}/auth/v1/user`, {
    headers: { Authorization: auth, apikey: Deno.env.get("SUPABASE_ANON_KEY") || "" },
  });
  if (!auth.startsWith("Bearer ") || !u.ok) return json(401, { error: "Bejelentkezés szükséges." });

  const key = Deno.env.get("ANTHROPIC_API_KEY");
  if (!key) return json(503, { error: "A szolgáltatás még nincs bekapcsolva (hiányzik az Anthropic API-kulcs)." });

  let body: { car?: Car; checked?: string[]; catalogue?: [string, string, string][] };
  try { body = await req.json(); } catch { return json(400, { error: "Hibás kérés." }); }
  const car = body.car || {};
  const catalogue = (body.catalogue || []).slice(0, 500).map(([r, l, s]) => [S(r, 80), S(l), S(s, 60)]);
  const refs = new Set(catalogue.map((c) => c[0]));
  const checked = [...new Set((body.checked || []).map((r) => S(r, 80)))].filter((r) => refs.has(r));
  if (!S(car.make) || !S(car.model)) return json(400, { error: "Előbb add meg a gyártmányt és a modellt." });

  // a katalógus változatlan → a rendszerprompttal együtt gyorsítótárazható
  const catText = catalogue.map(([r, l, s]) => `${r} | ${l} (${s})`).join("\n");
  const label = new Map(catalogue.map(([r, l]) => [r, l]));
  const carText = [
    ["Gyártmány", car.make], ["Modell", car.model], ["Évjárat", [car.year, car.year_m].filter(Boolean).join("/")],
    ["Kivitel", car.body], ["Üzemanyag", car.fuel], ["Teljesítmény", car.kw && `${S(car.kw, 6)} kW`],
    ["Hengerűrtartalom", car.ccm && `${S(car.ccm, 6)} cm³`], ["Váltó", car.gearbox],
  ].filter(([, v]) => S(v)).map(([k, v]) => `${k}: ${S(v)}`).join("\n");
  const user = `Az autó:\n${carText}\n\nBejelölt extrák (${checked.length}):\n${checked.map((r) => `${r} | ${label.get(r)}`).join("\n") || "–"}`;

  const client = new Anthropic({ apiKey: key, timeout: 140_000, maxRetries: 1 });
  const tools = [{ type: "web_search_20260318", name: "web_search", max_uses: 4 }, ANSWER_TOOL];
  const system = [{ type: "text", text: `${SYSTEM}\n\nAz extrák katalógusa (kód | megnevezés (rovat)):\n${catText}`, cache_control: { type: "ephemeral" } }];
  // deno-lint-ignore no-explicit-any
  const messages: any[] = [{ role: "user", content: user }];

  try {
    for (let turn = 0; turn < 6; turn++) {
      // deno-lint-ignore no-explicit-any
      const r: any = await client.messages.create({ model: MODEL, max_tokens: 16000, system, tools, messages } as any);
      if (r.stop_reason === "refusal") return json(502, { error: "Az MI ezt a kérést nem válaszolta meg." });
      // deno-lint-ignore no-explicit-any
      const call = r.content.find((b: any) => b.type === "tool_use" && b.name === "javaslat");
      if (call && r.stop_reason !== "max_tokens") {
        const keep = (a: unknown) => (Array.isArray(a) ? a.map((x) => S(x, 80)).filter((x) => refs.has(x)) : []);
        const inp = call.input || {};
        // deno-lint-ignore no-explicit-any
        const candidates = (Array.isArray(inp.candidates) ? inp.candidates : []).slice(0, 3).map((c: any) => ({
          name: S(c.name, 80), likelihood: Math.max(0, Math.min(100, Math.round(Number(c.likelihood) || 0))), reason: S(c.reason, 600),
          matching: keep(c.matching), optional: keep(c.optional),
          typical_missing: keep(c.typical_missing).filter((x) => !checked.includes(x)),
        })).filter((c: { name: string }) => c.name);
        // deno-lint-ignore no-explicit-any
        const sources = (Array.isArray(inp.sources) ? inp.sources : []).slice(0, 8).map((s: any) => ({ title: S(s.title, 160), url: S(s.url, 400) }))
          .filter((s: { url: string }) => /^https?:\/\//.test(s.url));
        return json(200, { model: MODEL, candidates, note: S(inp.note, 600), sources, usage: r.usage });
      }
      if (r.stop_reason === "max_tokens") return json(502, { error: "Az MI válasza túl hosszú lett, próbáld újra." });
      messages.push({ role: "assistant", content: r.content });
      // a szerveroldali keresés szünetet tartott: folytatás; különben emlékeztető az eredmény-eszközre
      if (r.stop_reason !== "pause_turn") messages.push({ role: "user", content: "Add meg az eredményt a javaslat eszközzel." });
    }
    return json(502, { error: "Az MI nem adott eredményt, próbáld újra." });
  } catch (e) {
    console.error(e);
    if (e instanceof Anthropic.APIError) return json(502, { error: `Az MI-szolgáltatás hibát jelzett (${e.status ?? "hálózat"}).` });
    return json(500, { error: "Váratlan hiba." });
  }
}
