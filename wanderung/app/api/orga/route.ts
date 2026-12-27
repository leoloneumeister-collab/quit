import { TOUREN } from "@/lib/daten";
import { angemeldet, db, fehler, inhalt, neuerLink, route } from "@/lib/server";

const UUID = /^[0-9a-f-]{36}$/;
const liste = async () => {
  const { rows } = await db.query(`
    select n.id, n.name, n.email, n.rolle = 'orga' as orga,
      coalesce(json_agg(json_build_object('jahr', s.jahr, 'ok', s.bestaetigt is not null) order by s.jahr) filter (where s.jahr is not null), '[]') as stempel
    from nutzer n left join stempel s on s.nutzer = n.id group by n.id order by lower(n.name), n.erstellt`);
  return Response.json({ leute: rows });
};

export const GET = route(async () => {
  const n = await angemeldet();
  if (n?.rolle !== "orga") return fehler("Nur für die Organisation.", 403);
  return liste();
});

export const POST = route(async (req) => {
  const n = await angemeldet();
  if (n?.rolle !== "orga") return fehler("Nur für die Organisation.", 403);
  const d = await inhalt(req);
  const jahr = TOUREN.find((t) => t.jahr === d.jahr)?.jahr;

  if (d.aktion === "alle" && jahr) {
    await db.query("update stempel set bestaetigt = now(), bestaetigt_von = $1 where jahr = $2 and bestaetigt is null", [n.id, jahr]);
    return liste();
  }
  if (typeof d.nutzer !== "string" || !UUID.test(d.nutzer)) return fehler("Person nicht gefunden.", 404);
  const { rowCount } = await db.query("select 1 from nutzer where id = $1", [d.nutzer]);
  if (!rowCount) return fehler("Dieses Konto gibt es nicht mehr.", 404);

  if (d.aktion === "stempeln" && jahr) {
    await db.query(
      `insert into stempel (nutzer, jahr, bestaetigt, bestaetigt_von) values ($1, $2, now(), $3)
       on conflict (nutzer, jahr) do update set bestaetigt = coalesce(stempel.bestaetigt, now()), bestaetigt_von = coalesce(stempel.bestaetigt_von, $3)`,
      [d.nutzer, jahr, n.id],
    );
    return liste();
  }
  if (d.aktion === "entfernen" && jahr) {
    await db.query("delete from stempel where nutzer = $1 and jahr = $2", [d.nutzer, jahr]);
    return liste();
  }
  if (d.aktion === "link") return Response.json({ link: `/?neu=${await neuerLink(d.nutzer)}` });
  return fehler("Unbekannte Anfrage.", 400);
});
