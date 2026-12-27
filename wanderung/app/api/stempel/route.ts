import { TOUREN } from "@/lib/daten";
import { angemeldet, db, fehler, ichDaten, inhalt, route } from "@/lib/server";

const gueltig = (j: unknown): j is number => TOUREN.some((t) => t.jahr === j);
const ich = async () => Response.json({ ich: await ichDaten() });

/** Tour melden. Der Stempel kommt erst, wenn die Organisation bestätigt. */
export const POST = route(async (req) => {
  const n = await angemeldet();
  if (!n) return fehler("Bitte melde dich an.", 401);
  const { jahre } = await inhalt(req);
  const l = Array.isArray(jahre) ? jahre.filter(gueltig) : [];
  if (!l.length) return fehler("Bitte wähle eine Tour aus.", 400);
  await db.query("insert into stempel (nutzer, jahr) select $1, unnest($2::int[]) on conflict do nothing", [n.id, l]);
  return ich();
});

/** Neue Stempel wurden angesehen. */
export const PATCH = route(async () => {
  const n = await angemeldet();
  if (!n) return fehler("Bitte melde dich an.", 401);
  await db.query("update stempel set gesehen = true where nutzer = $1 and bestaetigt is not null", [n.id]);
  return Response.json({ ok: true });
});

/** Offene Meldung zurückziehen. */
export const DELETE = route(async (req) => {
  const n = await angemeldet();
  if (!n) return fehler("Bitte melde dich an.", 401);
  const { jahr } = await inhalt(req);
  if (!gueltig(jahr)) return fehler("Bitte wähle eine Tour aus.", 400);
  await db.query("delete from stempel where nutzer = $1 and jahr = $2 and bestaetigt is null", [n.id, jahr]);
  return ich();
});
