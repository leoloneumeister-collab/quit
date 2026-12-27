import "server-only";
import { createHash, createHmac, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { cookies } from "next/headers";
import { Pool } from "pg";
import type { Foto, Ich } from "./daten";

const g = globalThis as { pool?: Pool };
export const db = (g.pool ??= new Pool({ connectionString: process.env.DATABASE_URL, max: 5, idleTimeoutMillis: 10_000 }));
db.on("error", (e) => console.error("Datenbankverbindung verloren", e.message));

const sha = (s: string) => createHash("sha256").update(s).digest();
const hex = (s: string) => sha(s).toString("hex");
export const fehler = (text: string, status: number) => Response.json({ fehler: text }, { status });
export const kurz = (v: unknown, n: number) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, n) : "");

export function codeStimmt(eingabe: unknown, env: "WANDER_CODE" | "ADMIN_CODE" | "CHEF_CODE") {
  const soll = process.env[env];
  if (!soll || typeof eingabe !== "string") return false;
  return timingSafeEqual(sha(eingabe.trim().toLowerCase()), sha(soll.toLowerCase()));
}

/** Löschschlüssel für Fotos, die vor den Konten hochgeladen wurden. */
export const loeschSchluessel = (pfad: string) =>
  createHmac("sha256", process.env.ADMIN_CODE!).update(pfad).digest("base64url");

/** Fängt Serverfehler ab und lässt nur Anfragen der eigenen Seite zu. */
export function route(f: (req: Request) => Promise<Response>) {
  return async (req: Request) => {
    const herkunft = req.headers.get("origin");
    if (req.method !== "GET" && herkunft && new URL(herkunft).host !== req.headers.get("host")) return fehler("Nicht erlaubt.", 403);
    try {
      return await f(req);
    } catch (e) {
      console.error(req.method, new URL(req.url).pathname, e);
      return fehler("Da ging bei uns etwas schief. Bitte gleich nochmal versuchen.", 500);
    }
  };
}
export const inhalt = async (req: Request): Promise<Record<string, unknown>> => {
  const d = await req.json().catch(() => null);
  return d && typeof d === "object" ? d : {};
};

// Passwörter
const ableiten = promisify(scrypt) as (p: string, s: Buffer, n: number, o: object) => Promise<Buffer>;
const KOSTEN = { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };
export async function passwortHash(p: string) {
  const salz = randomBytes(16);
  return `${salz.toString("hex")}:${(await ableiten(p.normalize("NFKC"), salz, 32, KOSTEN)).toString("hex")}`;
}
export async function passwortStimmt(p: string, gespeichert?: string) {
  // Auch ohne Konto wird gerechnet, damit die Antwortzeit nichts verrät.
  const [salz, soll] = (gespeichert ?? `${"0".repeat(32)}:${"0".repeat(64)}`).split(":");
  const ist = await ableiten(p.normalize("NFKC"), Buffer.from(salz, "hex"), 32, KOSTEN);
  return timingSafeEqual(ist, Buffer.from(soll, "hex")) && !!gespeichert;
}

// Bremse gegen Durchprobieren: gezählt werden nur Fehlversuche
export async function gesperrt(wer: string, max: number) {
  const { rows } = await db.query("select count(*)::int as n from fehlversuch where wer = $1 and zeit > now() - interval '15 minutes'", [hex(wer)]);
  return rows[0].n >= max;
}
export async function fehlversuch(...wer: string[]) {
  await db.query("delete from fehlversuch where zeit < now() - interval '1 day'");
  for (const w of wer) await db.query("insert into fehlversuch (wer) values ($1)", [hex(w)]);
}
export const adresse = (req: Request) => `ip:${req.headers.get("x-real-ip") ?? "lokal"}`;

// Sitzungen: im Cookie liegt der Schlüssel, in der Datenbank nur sein Hash
const COOKIE = "wanderung";
const TAGE = 400;
export async function sitzungStarten(nutzer: string) {
  const schluessel = randomBytes(32).toString("base64url");
  await db.query("delete from sitzung where ablauf < now()");
  await db.query("insert into sitzung (schluessel, nutzer, ablauf) values ($1, $2, now() + make_interval(days => $3))", [hex(schluessel), nutzer, TAGE]);
  (await cookies()).set(COOKIE, schluessel, {
    httpOnly: true, secure: process.env.NODE_ENV === "production" && !process.env.LOKAL, sameSite: "lax", path: "/", maxAge: TAGE * 86400,
  });
}
export async function sitzungBeenden() {
  const c = await cookies();
  const s = c.get(COOKIE)?.value;
  if (s) await db.query("delete from sitzung where schluessel = $1", [hex(s)]);
  c.delete(COOKIE);
}
export async function neuerLink(nutzer: string) {
  const schluessel = randomBytes(24).toString("base64url");
  await db.query("delete from ruecksetzen where nutzer = $1 or ablauf < now()", [nutzer]);
  await db.query("insert into ruecksetzen values ($1, $2, now() + interval '3 days')", [hex(schluessel), nutzer]);
  return schluessel;
}
export async function linkEinloesen(schluessel: string): Promise<string | undefined> {
  const { rows } = await db.query("delete from ruecksetzen where schluessel = $1 and ablauf > now() returning nutzer", [hex(schluessel)]);
  return rows[0]?.nutzer;
}

export type Nutzer = { id: string; email: string; name: string; rolle: "wanderer" | "orga"; chef: boolean; passwort: string };
export async function angemeldet(): Promise<Nutzer | null> {
  const s = (await cookies()).get(COOKIE)?.value;
  if (!s) return null;
  const { rows } = await db.query(
    "select n.id, n.email, n.name, n.rolle, n.chef, n.passwort from sitzung s join nutzer n on n.id = s.nutzer where s.schluessel = $1 and s.ablauf > now()",
    [hex(s)],
  );
  return rows[0] ?? null;
}

export async function ichDaten(): Promise<Ich | null> {
  const n = await angemeldet();
  if (!n) return null;
  await db.query("update nutzer set zuletzt = now() where id = $1 and (zuletzt is null or zuletzt < now() - interval '5 minutes')", [n.id]);
  const [p, s, f] = await Promise.all([
    db.query("select bild, to_char(erstellt at time zone 'Europe/Berlin', 'DD.MM.YYYY') as seit from nutzer where id = $1", [n.id]),
    db.query("select jahr, bestaetigt is not null as ok, (bestaetigt is not null and not gesehen) as neu from stempel where nutzer = $1 order by jahr", [n.id]),
    db.query("select id from foto where nutzer = $1", [n.id]),
  ]);
  return {
    name: n.name, email: n.email, orga: n.rolle === "orga", chef: n.chef, bild: p.rows[0].bild ?? "", seit: p.rows[0].seit,
    stempel: s.rows, fotos: f.rows.map((x) => x.id),
  };
}

const FELDER = "id, url, jahr, name, text, typ, w, h, art, video, dauer, fehler, case when stand = 'arbeitet' and erstellt < now() - interval '15 minutes' then 'fehler' else stand end as stand";
/** Was noch umgewandelt wird, sieht nur, wer es hochgeladen hat. */
export async function alleFotos(): Promise<Foto[]> {
  const n = await angemeldet();
  const { rows } = await db.query(`select ${FELDER} from foto where stand = 'fertig' or nutzer = $1 order by erstellt desc`, [n?.id ?? null]);
  return rows;
}
export async function einFoto(id: string): Promise<Foto> {
  return (await db.query(`select ${FELDER} from foto where id = $1`, [id])).rows[0];
}
