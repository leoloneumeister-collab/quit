import { del, put } from "@vercel/blob";
import { revalidateTag } from "next/cache";
import { TOUREN } from "@/lib/daten";
import { codeStimmt, loeschSchluessel, pfadBauen, pfadLesen } from "@/lib/server";

const fehler = (text: string, status: number) => Response.json({ fehler: text }, { status });
const kurz = (v: unknown, n: number) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, n) : "");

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

export async function POST(req: Request) {
  if (Number(req.headers.get("content-length") ?? 0) > 4_300_000) return fehler("Das Foto ist zu groß.", 413);
  const form = await req.formData().catch(() => null);
  if (!form) return fehler("Das Foto kam nicht vollständig an.", 400);
  if (!codeStimmt(form.get("code"), "WANDER_CODE"))
    return fehler("Der Wandercode stimmt nicht. Er steht im Link aus der Gruppe.", 401);

  const jahr = Number(form.get("jahr"));
  if (!TOUREN.some((t) => t.jahr === jahr)) return fehler("Bitte ein Jahr auswählen.", 400);
  const datei = form.get("datei");
  if (!(datei instanceof File) || datei.size > 4_000_000) return fehler("Das Foto fehlt oder ist zu groß.", 400);
  const daten = Buffer.from(await datei.arrayBuffer());
  const g = jpegGroesse(daten);
  if (!g || !g.w || !g.h) return fehler("Diese Datei ist kein lesbares Foto.", 400);

  const pfad = pfadBauen(jahr, {
    name: kurz(form.get("name"), 40),
    text: kurz(form.get("text"), 120),
    typ: form.get("typ") === "pass" ? "pass" : "foto",
    ...g,
  });
  try {
    const blob = await put(pfad, daten, {
      access: "public", contentType: "image/jpeg", addRandomSuffix: false, cacheControlMaxAge: 31536000,
    });
    revalidateTag("fotos", { expire: 0 });
    return Response.json({ foto: pfadLesen(blob.pathname, blob.url), schluessel: loeschSchluessel(blob.pathname) });
  } catch (e) {
    console.error("Upload fehlgeschlagen", e);
    return fehler("Der Speicher antwortet gerade nicht. Bitte gleich nochmal versuchen.", 502);
  }
}

export async function DELETE(req: Request) {
  const { id, schluessel, code } = await req.json().catch(() => ({}));
  if (typeof id !== "string" || !pfadLesen(id, "")) return fehler("Foto nicht gefunden.", 404);
  if (!codeStimmt(code, "ADMIN_CODE") && !(process.env.ADMIN_CODE && schluessel === loeschSchluessel(id)))
    return fehler("Der Code stimmt nicht.", 401);
  try {
    await del(id);
  } catch (e) {
    console.error("Löschen fehlgeschlagen", e);
    return fehler("Löschen hat nicht geklappt. Bitte nochmal versuchen.", 502);
  }
  revalidateTag("fotos", { expire: 0 });
  return Response.json({ ok: true });
}
