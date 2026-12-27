import { angemeldet, codeStimmt, db, fehler, fehlversuch, gesperrt, inhalt, route } from "@/lib/server";

/** Schaltet das angemeldete Konto mit dem Betreiber-Code für /admin frei. */
export const POST = route(async (req) => {
  const n = await angemeldet();
  if (!n) return fehler("Bitte melde dich zuerst an.", 401);
  if (await gesperrt("chef:" + n.id, 5)) return fehler("Zu viele Versuche. Bitte warte eine Viertelstunde.", 429);
  if (!codeStimmt((await inhalt(req)).code, "CHEF_CODE")) {
    await fehlversuch("chef:" + n.id);
    return fehler("Der Code stimmt nicht.", 401);
  }
  await db.query("update nutzer set chef = true, rolle = 'orga' where id = $1", [n.id]);
  return Response.json({ ok: true });
});
