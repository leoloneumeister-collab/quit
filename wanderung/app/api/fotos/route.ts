import { del, put } from "@vercel/blob";
import { TOUREN, type Foto } from "@/lib/daten";
import { alleFotos, angemeldet, db, fehler, inhalt, kurz, loeschSchluessel, route } from "@/lib/server";

/** Echte Größe aus den JPEG-Daten. Alles, was kein JPEG ist, ergibt null. */
function jpegGroesse(b: Buffer) {
  if (b.length < 4 || b.readUInt16BE(0) !== 0xffd8) return null;
  let i = 2;
  while (i + 9 < b.length) {
    if (b[i] !== 0xff) return null;
    const m = b[i + 1];
    if (m >= 0xc0 && m <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(m))
      return { h: b.readUInt16BE(i + 5), w: b.readUInt16BE(i + 7) };
    i += 2 + b.readUInt16BE(i + 2);
  }
  return null;
}

export const GET = route(async () => Response.json({ fotos: await alleFotos() }));

export const POST = route(async (req) => {
  const n = await angemeldet();
  if (!n) return fehler("Bitte melde dich an, dann kannst du Fotos hochladen.", 401);
  if (Number(req.headers.get("content-length") ?? 0) > 4_300_000) return fehler("Das Foto ist zu groß.", 413);
  const form = await req.formData().catch(() => null);
  if (!form) return fehler("Das Foto kam nicht vollständig an.", 400);
  const jahr = Number(form.get("jahr"));
  if (!TOUREN.some((t) => t.jahr === jahr)) return fehler("Bitte ein Jahr auswählen.", 400);
  const datei = form.get("datei");
  if (!(datei instanceof File) || datei.size > 4_000_000) return fehler("Das Foto fehlt oder ist zu groß.", 400);
  const daten = Buffer.from(await datei.arrayBuffer());
  const g = jpegGroesse(daten);
  if (!g || !g.w || !g.h) return fehler("Diese Datei ist kein lesbares Foto.", 400);

  let blob;
  try {
    blob = await put(`fotos/${jahr}/${crypto.randomUUID()}.jpg`, daten, {
      access: "public", contentType: "image/jpeg", addRandomSuffix: false, cacheControlMaxAge: 31536000,
    });
  } catch (e) {
    console.error("Upload fehlgeschlagen", e);
    return fehler("Der Speicher antwortet gerade nicht. Bitte gleich nochmal versuchen.", 502);
  }
  const foto: Foto = {
    id: blob.pathname, url: blob.url, jahr, name: n.name, text: kurz(form.get("text"), 120),
    typ: form.get("typ") === "pass" ? "pass" : "foto", ...g,
  };
  try {
    await db.query("insert into foto (id, url, jahr, name, text, typ, w, h, nutzer) values ($1,$2,$3,$4,$5,$6,$7,$8,$9)",
      [foto.id, foto.url, jahr, foto.name, foto.text, foto.typ, g.w, g.h, n.id]);
  } catch (e) {
    await del(blob.url).catch(() => {});
    throw e;
  }
  return Response.json({ foto });
});

export const DELETE = route(async (req) => {
  const { id, schluessel } = await inhalt(req);
  if (typeof id !== "string") return fehler("Foto nicht gefunden.", 404);
  const n = await angemeldet();
  const { rows } = await db.query("select url, nutzer from foto where id = $1", [id]);
  if (!rows[0]) return fehler("Das Foto ist schon weg.", 404);
  const darf = n && (n.rolle === "orga" || rows[0].nutzer === n.id);
  const alt = !rows[0].nutzer && !!process.env.ADMIN_CODE && schluessel === loeschSchluessel(id);
  if (!darf && !alt) return fehler("Das Foto kann nur löschen, wer es hochgeladen hat, oder die Organisation.", 403);
  await del(rows[0].url);
  await db.query("delete from foto where id = $1", [id]);
  return Response.json({ ok: true });
});
