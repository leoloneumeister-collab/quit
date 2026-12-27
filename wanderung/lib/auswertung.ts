import "server-only";
import { TOUREN } from "./daten";
import { db } from "./server";

export const ZEITRAEUME = { heute: "Heute", "7": "7 Tage", "30": "30 Tage", alle: "Alles" } as const;
export type Zeitraum = keyof typeof ZEITRAEUME;
type Zaehler = { name: string; n: number };

/** Alle Zahlen für das Dashboard. Zeiten immer in Bamberger Zeit. */
export async function auswertung(z: Zeitraum) {
  const berlin = "at time zone 'Europe/Berlin'";
  const heute = `date_trunc('day', now() ${berlin})`;
  const ab = z === "alle" ? "'-infinity'::timestamptz" : `((${heute} - interval '${z === "heute" ? 0 : +z - 1} days') ${berlin})`;
  const q = async <T>(sql: string, w: unknown[] = []) => (await db.query(sql, w)).rows as T[];
  const gruppe = (feld: string) => q<Zaehler>(`select ${feld} as name, count(*)::int as n from besuch where beginn >= ${ab} group by 1 order by 2 desc, 1 limit 8`);

  const reihe = z === "heute"
    ? `select to_char(t, 'HH24') || ' Uhr' as name, count(b.id)::int as n, count(distinct b.besucher)::int as leute
       from generate_series(${heute}, ${heute} + interval '23 hours', interval '1 hour') t
       left join besuch b on date_trunc('hour', b.beginn ${berlin}) = t group by t order by t`
    : `select to_char(t, 'DD.MM.') as name, count(b.id)::int as n, count(distinct b.besucher)::int as leute
       from generate_series(${z === "alle" ? `greatest(least(${heute} - interval '6 days', coalesce((select date_trunc('day', min(beginn) ${berlin}) from besuch), ${heute})), ${heute} - interval '89 days')` : `${heute} - interval '${+z - 1} days'`}, ${heute}, interval '1 day') t
       left join besuch b on date_trunc('day', b.beginn ${berlin}) = t group by t order by t`;

  const [kopf, bestand, verlauf, stationen, trichter, fotos, geraete, systeme, browser, herkunft, leistung, konten, aktivitaet, fehler, touren] = await Promise.all([
    q<{ besuche: number; besucher: number; dauer: number; jetzt: number }>(
      `select count(*)::int as besuche, count(distinct besucher)::int as besucher,
        coalesce(percentile_cont(0.5) within group (order by sekunden), 0)::int as dauer,
        (select count(*)::int from besuch where zuletzt > now() - interval '45 seconds') as jetzt
       from besuch where beginn >= ${ab}`),
    q<{ konten: number; neu: number; fotos: number; fotosneu: number; videos: number; offen: number; stempel: number }>(
      `select (select count(*)::int from nutzer) as konten, (select count(*)::int from nutzer where erstellt >= ${ab}) as neu,
        (select count(*)::int from foto) as fotos, (select count(*)::int from foto where erstellt >= ${ab}) as fotosneu, (select count(*)::int from foto where art = 'video') as videos,
        (select count(*)::int from stempel where bestaetigt is null) as offen, (select count(*)::int from stempel where bestaetigt is not null) as stempel`),
    q<Zaehler & { leute: number }>(reihe),
    q<{ station: number; n: number }>(`select station, count(*)::int as n from besuch where beginn >= ${ab} group by 1`),
    q<{ art: string; n: number }>(
      `select e.art, count(distinct e.besuch)::int as n from ereignis e join besuch b on b.id = e.besuch where b.beginn >= ${ab} group by 1`),
    q<{ id: string; n: number; url: string | null; text: string | null; name: string | null }>(
      `select e.wert as id, count(*)::int as n, f.url, f.text, f.name from ereignis e left join foto f on f.id = e.wert
       where e.art = 'foto' and e.zeit >= ${ab} group by 1, 3, 4, 5 order by 2 desc, 1 limit 12`),
    gruppe("geraet"), gruppe("system"), gruppe("browser"),
    gruppe("case when herkunft = '' then 'Direkt oder Messenger' else herkunft end"),
    q<{ name: string; n: number; fps: number | null; ohne: number }>(
      `select system as name, count(*)::int as n, percentile_cont(0.5) within group (order by fps)::int as fps, count(*) filter (where ohne3d)::int as ohne
       from besuch where beginn >= ${ab} group by 1 order by 2 desc`),
    q<{ id: string; name: string; email: string; rolle: string; chef: boolean; seit: string; zuletzt: string | null; fotos: number; stempel: number; offen: number }>(
      `select n.id, n.name, n.email, n.rolle, n.chef, to_char(n.erstellt ${berlin}, 'DD.MM.YY') as seit, to_char(n.zuletzt ${berlin}, 'DD.MM.YY HH24:MI') as zuletzt,
        (select count(*)::int from foto f where f.nutzer = n.id) as fotos,
        (select count(*)::int from stempel s where s.nutzer = n.id and bestaetigt is not null) as stempel,
        (select count(*)::int from stempel s where s.nutzer = n.id and bestaetigt is null) as offen
       from nutzer n order by n.erstellt desc`),
    q<{ wann: string; wer: string; was: string }>(
      `select to_char(zeit ${berlin}, 'DD.MM. HH24:MI') as wann, wer, was from (
         select erstellt as zeit, name as wer, 'hat ein Konto angelegt' as was from nutzer
         union all select erstellt, coalesce(nullif(name, ''), 'Jemand'), case when typ = 'pass' then 'hat einen Pass hochgeladen' else case when art = 'video' then 'hat ein Video' else 'hat ein Foto' end || case when jahr = 0 then ' von früher' else ' von ' || jahr end || ' hochgeladen' end from foto
         union all select s.angefragt, n.name, 'wartet auf den Stempel ' || s.jahr from stempel s join nutzer n on n.id = s.nutzer where s.bestaetigt is null
         union all select s.bestaetigt, n.name, 'hat den Stempel ' || s.jahr || ' bekommen' from stempel s join nutzer n on n.id = s.nutzer where s.bestaetigt is not null
       ) x order by zeit desc limit 20`),
    q<{ wert: string; n: number; wann: string; system: string }>(
      `select e.wert, count(*)::int as n, to_char(max(e.zeit) ${berlin}, 'DD.MM. HH24:MI') as wann, string_agg(distinct b.system, ', ') as system
       from ereignis e join besuch b on b.id = e.besuch where e.art = 'fehler' and e.zeit >= ${ab} group by 1 order by max(e.zeit) desc limit 10`),
    q<{ jahr: number; fotos: number; stempel: number; offen: number }>(
      `select j as jahr, (select count(*)::int from foto where jahr = j) as fotos, (select count(*)::int from stempel where jahr = j and bestaetigt is not null) as stempel,
        (select count(*)::int from stempel where jahr = j and bestaetigt is null) as offen from unnest($1::int[]) j order by j desc`, [TOUREN.map((t) => t.jahr)]),
  ]);
  return { kopf: kopf[0], bestand: bestand[0], verlauf, stationen, trichter, fotos, geraete, systeme, browser, herkunft, leistung, konten, aktivitaet, fehler, touren };
}
