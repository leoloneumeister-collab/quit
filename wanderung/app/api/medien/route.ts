import { createReadStream } from "node:fs";
import { rm } from "node:fs/promises";
import { after } from "next/server";
import { del, head, list, put } from "@vercel/blob";
import { JAHRE } from "@/lib/daten";
import { angemeldet, db, einFoto, fehler, inhalt, kurz, route } from "@/lib/server";
import { umwandeln, Unlesbar } from "@/lib/umwandeln";

export const maxDuration = 800;

async function bearbeiten(id: string) {
  const { rows: [f] } = await db.query("select roh, art, jahr from foto where id = $1 and stand = 'arbeitet'", [id]);
  if (!f?.roh) return;
  let ordner = "";
  const fertig: string[] = [];
  try {
    const e = await umwandeln(f.roh, f.art);
    ordner = e.ordner;
    const name = crypto.randomUUID();
    const ziel = { access: "public" as const, addRandomSuffix: false, cacheControlMaxAge: 31536000 };
    const bild = await put(`fotos/${f.jahr}/${name}.jpg`, e.bild, { ...ziel, contentType: "image/jpeg" });
    fertig.push(bild.url);
    let video: string | null = null;
    if (e.video) {
      video = (await put(`videos/${f.jahr}/${name}.mp4`, createReadStream(e.video), { ...ziel, contentType: "video/mp4", multipart: true })).url;
      fertig.push(video);
    }
    const { rowCount } = await db.query(
      "update foto set stand = 'fertig', fehler = null, roh = null, url = $2, video = $3, dauer = $4, w = $5, h = $6, art = $7 where id = $1",
      [id, bild.url, video, e.dauer ?? null, e.w, e.h, video ? "video" : "bild"]);
    // Inzwischen gelöscht? Dann auch die neuen Dateien wieder weg.
    await del(rowCount ? f.roh : [...fertig, f.roh]).catch(() => {});
  } catch (x) {
    console.error("Umwandeln fehlgeschlagen", id, x);
    if (fertig.length) await del(fertig).catch(() => {});
    await db.query("update foto set stand = 'fehler', fehler = $2 where id = $1",
      [id, x instanceof Unlesbar ? x.message : "Beim Vorbereiten ging etwas schief. Bitte versuch es nochmal."]);
  } finally {
    if (ordner) await rm(ordner, { recursive: true, force: true });
  }
}

/** Abgebrochene Uploads bleiben höchstens zwei Tage liegen. */
async function aufraeumen() {
  const { blobs } = await list({ prefix: "roh/", limit: 200 });
  const alt = blobs.filter((b) => Date.now() - +b.uploadedAt > 2 * 86400_000).map((b) => b.url);
  if (!alt.length) return;
  await del(alt);
  await db.query("update foto set roh = null, stand = 'fehler', fehler = 'Die Datei ist nicht mehr da. Bitte lade sie neu hoch.' where roh = any($1)", [alt]);
}

export const POST = route(async (req) => {
  const n = await angemeldet();
  if (!n) return fehler("Bitte melde dich an, dann kannst du etwas hochladen.", 401);
  const d = await inhalt(req);

  if (d.aktion === "nochmal") {
    const { rows } = await db.query(
      `update foto set stand = 'arbeitet', fehler = null, erstellt = now() where id = $1 and nutzer = $2 and roh is not null
       and (stand = 'fehler' or (stand = 'arbeitet' and erstellt < now() - interval '15 minutes')) returning id`, [String(d.id), n.id]);
    if (!rows[0]) return fehler("Das geht gerade nicht. Bitte lade die Datei neu hoch.", 409);
    after(() => bearbeiten(rows[0].id));
    return Response.json({ foto: await einFoto(rows[0].id) });
  }

  if (!JAHRE.some((t) => t.jahr === d.jahr)) return fehler("Bitte ein Jahr auswählen.", 400);
  const blob = typeof d.url === "string" ? await head(d.url).catch(() => null) : null;
  if (!blob?.pathname.startsWith("roh/")) return fehler("Die Datei kam nicht vollständig an.", 400);
  const id = `medien/${crypto.randomUUID()}`;
  const art = d.art === "video" ? "video" : "bild";
  const { rowCount } = await db.query(
    `insert into foto (id, url, jahr, name, text, typ, w, h, nutzer, art, stand, roh) values ($1,'',$2,$3,$4,$5,4,3,$6,$7,'arbeitet',$8) on conflict (roh) do nothing`,
    [id, d.jahr, n.name, kurz(d.text, 120), d.typ === "pass" && art === "bild" ? "pass" : "foto", n.id, art, blob.url]);
  if (!rowCount) return fehler("Diese Datei ist schon da.", 409);
  after(async () => { await bearbeiten(id); await aufraeumen().catch((e) => console.error("Aufräumen", e)); });
  return Response.json({ foto: await einFoto(id) });
});
