import { createHash, randomBytes } from "node:crypto";
import { WEG } from "@/lib/daten";
import { adresse, angemeldet, db, inhalt, kurz, route } from "@/lib/server";

const ARTEN = ["galerie", "pass", "foto", "hochladen", "konto", "fehler"];
const nichts = () => new Response(null, { status: 204 });
const zahl = (v: unknown, max: number) => (typeof v === "number" && v > 0 ? Math.min(max, Math.round(v)) : 0);

/** Das Salz wechselt täglich und wird danach gelöscht. So lässt sich niemand über Tage wiedererkennen. */
let merk = { tag: "", salz: "" };
async function tagessalz() {
  const tag = new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Berlin" });
  if (merk.tag === tag) return merk.salz;
  await db.query("delete from tagessalz where tag < $1", [tag]);
  await db.query("delete from besuch where beginn < now() - interval '14 months'");
  await db.query("insert into tagessalz values ($1, $2) on conflict do nothing", [tag, randomBytes(24).toString("hex")]);
  const { rows } = await db.query("select salz from tagessalz where tag = $1", [tag]);
  merk = { tag, salz: rows[0].salz };
  return merk.salz;
}

function geraet(ua: string) {
  const system = /iPhone|iPad|iPod/.test(ua) ? "iOS" : /Android/.test(ua) ? "Android" : /Windows/.test(ua) ? "Windows" : /Mac OS/.test(ua) ? "Mac" : /Linux/.test(ua) ? "Linux" : "Sonstiges";
  const browser = /WhatsApp|FBAN|FBAV|Instagram/.test(ua) ? "In einer App" : /SamsungBrowser/.test(ua) ? "Samsung" : /Firefox|FxiOS/.test(ua) ? "Firefox"
    : /Edg/.test(ua) ? "Edge" : /Chrome|CriOS/.test(ua) ? "Chrome" : /Safari/.test(ua) ? "Safari" : "Sonstiger";
  const art = /iPad|Tablet/.test(ua) || (system === "Android" && !/Mobile/.test(ua)) ? "Tablet" : /Mobi|iPhone/.test(ua) ? "Handy" : "Computer";
  return { system, browser, art };
}

export const POST = route(async (req) => {
  const ua = req.headers.get("user-agent") ?? "";
  if (!ua || /bot|crawl|spider|preview|facebookexternalhit|headless/i.test(ua)) return nichts();
  const d = await inhalt(req);
  if (typeof d.id !== "string" || !/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(d.id)) return nichts();
  const n = await angemeldet();
  if (n?.chef) return nichts(); // eigene Besuche verfälschen die Zahlen

  const besucher = createHash("sha256").update((await tagessalz()) + adresse(req) + ua).digest("hex").slice(0, 24);
  const { rows: [menge] } = await db.query("select count(*)::int as n from besuch where besucher = $1", [besucher]);
  let herkunft = "";
  try {
    const h = new URL(String(d.herkunft)).hostname;
    if (h !== new URL(req.url).hostname && h !== req.headers.get("host")?.split(":")[0]) herkunft = h.replace(/^www\./, "").slice(0, 80);
  } catch {}
  const g = geraet(ua);
  const werte = [d.id, besucher, zahl(d.sekunden, 14400), zahl(d.station, WEG.length + 1), g.art, g.system, g.browser, herkunft, !!n, zahl(d.fps, 240) || null, d.ohne3d === true];
  // Ab 200 Besuchen am Tag von einem Gerät zählen nur noch laufende weiter
  const { rowCount } = menge.n < 200
    ? await db.query(
        `insert into besuch (id, besucher, sekunden, station, geraet, system, browser, herkunft, angemeldet, fps, ohne3d)
         values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
         on conflict (id) do update set zuletzt = now(), sekunden = greatest(besuch.sekunden, excluded.sekunden),
           station = greatest(besuch.station, excluded.station), angemeldet = besuch.angemeldet or excluded.angemeldet,
           fps = coalesce(excluded.fps, besuch.fps), ohne3d = besuch.ohne3d or excluded.ohne3d
         where besuch.besucher = excluded.besucher or besuch.beginn > now() - interval '1 day'`, werte)
    : await db.query("update besuch set zuletzt = now() where id = $1", [d.id]);
  if (!rowCount) return nichts();

  const liste = (Array.isArray(d.ereignisse) ? d.ereignisse : []).slice(0, 40)
    .filter((e): e is { art: string; wert?: unknown } => !!e && ARTEN.includes(e.art));
  if (liste.length) {
    await db.query(
      `insert into ereignis (besuch, art, wert) select $1, a, w from unnest($2::text[], $3::text[]) as x(a, w)
       where (select count(*) from ereignis where besuch = $1) < 300`,
      [d.id, liste.map((e) => e.art), liste.map((e) => kurz(e.wert, 200))],
    );
  }
  return nichts();
});
