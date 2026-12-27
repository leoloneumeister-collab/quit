import { del } from "@vercel/blob";
import {
  adresse, angemeldet, codeStimmt, db, fehler, fehlversuch, gesperrt, ichDaten, inhalt, kurz, linkEinloesen,
  passwortHash, passwortStimmt, route, sitzungBeenden, sitzungStarten,
} from "@/lib/server";

const ZUVIEL = "Zu viele Versuche. Bitte warte eine Viertelstunde.";
const passwortFehler = (p: unknown) =>
  typeof p !== "string" || p.length < 8 ? "Das Passwort braucht mindestens 8 Zeichen." : p.length > 200 ? "Das Passwort ist zu lang." : null;
const ich = async () => Response.json({ ich: await ichDaten() });

export const GET = route(ich);

export const POST = route(async (req) => {
  const d = await inhalt(req);
  const email = kurz(d.email, 200).toLowerCase();
  const ip = adresse(req);

  if (d.aktion === "registrieren") {
    if (await gesperrt(ip, 60)) return fehler(ZUVIEL, 429);
    if (!codeStimmt(d.code, "WANDER_CODE")) {
      await fehlversuch(ip);
      return Response.json({ fehler: "Der Wandercode stimmt nicht. Er steht im Link aus der Gruppe.", feld: "code" }, { status: 401 });
    }
    const name = kurz(d.name, 24);
    if (!name) return fehler("Wie heißt du? Bitte trag deinen Namen ein.", 400);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return fehler("Diese E-Mail-Adresse sieht nicht richtig aus.", 400);
    const pf = passwortFehler(d.passwort);
    if (pf) return fehler(pf, 400);
    const { rows } = await db.query(
      "insert into nutzer (email, name, passwort) values ($1, $2, $3) on conflict (email) do nothing returning id",
      [email, name, await passwortHash(d.passwort as string)],
    );
    if (!rows[0]) return fehler("Mit dieser E-Mail gibt es schon ein Konto. Melde dich einfach an.", 409);
    await sitzungStarten(rows[0].id);
    return ich();
  }

  if (d.aktion === "anmelden") {
    if ((await gesperrt("mail:" + email, 10)) || (await gesperrt(ip, 60))) return fehler(ZUVIEL, 429);
    const { rows } = await db.query("select id, passwort from nutzer where email = $1", [email]);
    if (!(await passwortStimmt(String(d.passwort ?? "").slice(0, 200), rows[0]?.passwort))) {
      await fehlversuch("mail:" + email, ip);
      return fehler("E-Mail oder Passwort stimmt nicht.", 401);
    }
    await sitzungStarten(rows[0].id);
    return ich();
  }

  if (d.aktion === "neuespasswort") {
    if (await gesperrt(ip, 60)) return fehler(ZUVIEL, 429);
    const pf = passwortFehler(d.passwort);
    if (pf) return fehler(pf, 400);
    const id = await linkEinloesen(String(d.schluessel ?? ""));
    if (!id) {
      await fehlversuch(ip);
      return fehler("Dieser Link ist abgelaufen oder schon benutzt. Frag die Organisation nach einem neuen.", 410);
    }
    await db.query("update nutzer set passwort = $2 where id = $1", [id, await passwortHash(d.passwort as string)]);
    await db.query("delete from sitzung where nutzer = $1", [id]);
    await sitzungStarten(id);
    return ich();
  }

  if (d.aktion === "abmelden") {
    await sitzungBeenden();
    return Response.json({ ich: null });
  }

  if (d.aktion === "orga") {
    const n = await angemeldet();
    if (!n) return fehler("Bitte melde dich zuerst an.", 401);
    if (await gesperrt("orga:" + n.id, 5)) return fehler(ZUVIEL, 429);
    if (!codeStimmt(d.code, "ADMIN_CODE")) {
      await fehlversuch("orga:" + n.id);
      return fehler("Der Code der Organisation stimmt nicht.", 401);
    }
    await db.query("update nutzer set rolle = 'orga' where id = $1", [n.id]);
    return ich();
  }
  return fehler("Unbekannte Anfrage.", 400);
});

export const PATCH = route(async (req) => {
  const n = await angemeldet();
  if (!n) return fehler("Bitte melde dich an.", 401);
  const d = await inhalt(req);
  if ("name" in d) {
    const name = kurz(d.name, 24);
    if (!name) return fehler("Der Name darf nicht leer sein.", 400);
    await db.query("update nutzer set name = $2 where id = $1", [n.id, name]);
  }
  if (typeof d.bild === "string") {
    if (d.bild.length > 300_000 || !/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(d.bild)) return fehler("Das Passbild passt nicht.", 400);
    await db.query("update nutzer set bild = $2 where id = $1", [n.id, d.bild]);
  }
  return ich();
});

export const DELETE = route(async (req) => {
  const n = await angemeldet();
  if (!n) return fehler("Bitte melde dich an.", 401);
  if (await gesperrt("mail:" + n.email, 10)) return fehler(ZUVIEL, 429);
  const d = await inhalt(req);
  if (!(await passwortStimmt(String(d.passwort ?? "").slice(0, 200), n.passwort))) {
    await fehlversuch("mail:" + n.email);
    return fehler("Das Passwort stimmt nicht.", 401);
  }
  const { rows } = await db.query("select url, video, roh from foto where nutzer = $1", [n.id]);
  const dateien = rows.flatMap((f) => [f.url, f.video, f.roh]).filter(Boolean);
  if (dateien.length) await del(dateien);
  await db.query("delete from foto where nutzer = $1", [n.id]);
  await sitzungBeenden();
  await db.query("delete from nutzer where id = $1", [n.id]);
  return Response.json({ ich: null });
});
