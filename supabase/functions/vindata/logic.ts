// VIN → gyári adatok és felszereltség (VINdata.io). Függőségmentes, hogy node-ban is tesztelhető legyen.
// Csak az alvázszám megy ki a szolgáltatóhoz; a válasz tisztítva (rövidítve) kerül vissza a kliensnek.

export const VIN_RE = /^[A-HJ-NPR-Z0-9]{17}$/;
export const ENDPOINT = "https://vindata.io/api/public/vin-decode";

const s = (v: unknown, n = 200): string | null => {
  const t = String(v ?? "").replace(/[\u0000-\u001f]/g, " ").trim().slice(0, n);
  return t || null;
};
// deno-lint-ignore no-explicit-any
type Any = any;

const VEHICLE_KEYS = [
  "make", "model", "year", "variant", "series", "generation", "body_type", "drive_type", "fuel_type",
  "engine_description", "displacement", "system_power_kw", "transmission_type", "exterior_color", "interior_color",
  "production_date", "steering_side",
];

// a szolgáltató válasza (alap vagy bővített szerkezet) → a kliens számára stabil, rövidített alak
export function normalise(raw: Any) {
  const v: Any = (raw && (raw.vehicle || raw.normalized)) || {};
  const vehicle: Record<string, string | number | null> = {};
  for (const k of VEHICLE_KEYS) {
    const x = v[k];
    vehicle[k] = typeof x === "number" ? x : s(x, 120);
  }
  const list: Any[] = Array.isArray(v.all_options) && v.all_options.length ? v.all_options : (Array.isArray(v.options) ? v.options : []);
  const options = list.slice(0, 600).map((o: Any) => ({ code: s(o?.code, 40), description: s(o?.description, 300) }))
    .filter((o) => o.code || o.description);
  const f: Any = raw?.equipment_features || raw?.enriched?.equipment_features || v.equipment_features || null;
  let features: Record<string, { name: string; source: { code: string | null; text: string | null }[] }[]> | null = null;
  if (f && typeof f === "object") {
    features = {};
    for (const [cat, items] of Object.entries(f)) {
      if (!Array.isArray(items)) continue;
      features[s(cat, 40) || "other"] = items.slice(0, 100).map((it: Any) => ({
        name: s(typeof it === "string" ? it : it?.name ?? it?.feature ?? it?.label, 160) || "",
        source: (Array.isArray(it?.source) ? it.source : Array.isArray(it?.sources) ? it.sources : []).slice(0, 6)
          .map((x: Any) => ({ code: s(x?.code, 40), text: s(typeof x === "string" ? x : x?.text ?? x?.description, 200) })),
      })).filter((x) => x.name);
    }
  }
  return { vin: s(raw?.vin, 17), source: s(raw?.source, 20), vehicle, options, features };
}

// a szolgáltató hibakódjai → magyar üzenet (a sikertelen lekérdezés nem fogyaszt keretet)
export function errorFor(status: number): { status: number; error: string } {
  if (status === 400) return { status: 400, error: "A szolgáltató nem fogadta el az alvázszámot." };
  if (status === 401 || status === 403) return { status: 502, error: "A VINdata API-kulcsa hibás vagy inaktív (admin: ellenőrizze a kulcsot)." };
  if (status === 404) return { status: 404, error: "Ehhez az alvázszámhoz nincs adat." };
  if (status === 429) return { status: 429, error: "A VINdata havi lekérdezési kerete elfogyott." };
  return { status: 502, error: "A VINdata szolgáltatás most nem válaszol, próbáld újra később." };
}
