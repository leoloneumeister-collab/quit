import type { Metadata } from "next";
import Link from "next/link";
import { STARTFOTOS, TOUREN, WEG } from "@/lib/daten";
import { angemeldet } from "@/lib/server";
import { ZEITRAEUME, auswertung, type Zeitraum } from "@/lib/auswertung";
import { Auffrischen, Zugang } from "@/components/Zugang";
import "./admin.css";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Admin | Rauhnacht Wandern" };

const dauer = (s: number) => (s < 60 ? `${s} s` : `${Math.floor(s / 60)} min ${s % 60} s`);
const prozent = (n: number, von: number) => (von ? `${Math.round((n / von) * 100)} %` : "0 %");

export default async function Admin({ searchParams }: { searchParams: Promise<{ zeit?: string }> }) {
  const ich = await angemeldet();
  if (!ich?.chef) return <main className="admin eng"><h1>Admin</h1><Zugang drin={!!ich} /></main>;

  const { zeit } = await searchParams;
  const z: Zeitraum = zeit && Object.hasOwn(ZEITRAEUME, zeit) ? (zeit as Zeitraum) : "7";
  const a = await auswertung(z);
  const n = a.kopf.besuche;
  const art = (x: string) => a.trichter.find((t) => t.art === x)?.n ?? 0;
  const bis = (s: number) => a.stationen.filter((x) => x.station >= s).reduce((m, x) => m + x.n, 0);

  return (
    <main className="admin">
      <header className="kopf">
        <h1>Admin</h1>
        <p className="live"><i data-an={a.kopf.jetzt > 0} />{a.kopf.jetzt === 0 ? "Gerade niemand da" : a.kopf.jetzt === 1 ? "1 Person ist gerade da" : `${a.kopf.jetzt} Personen sind gerade da`}</p>
        <Link href="/">Zur Seite</Link>
      </header>
      <nav className="zeit" aria-label="Zeitraum">
        {(["heute", "7", "30", "alle"] as const).map((k) => <Link key={k} href={`/admin?zeit=${k}`} aria-current={k === z ? "page" : undefined} scroll={false}>{ZEITRAEUME[k]}</Link>)}
      </nav>
      <Auffrischen />

      <dl className="zahlen">
        <Zahl name="Besucher" wert={a.kopf.besucher} dazu={z === "heute" ? "verschiedene Geräte" : "Geräte, pro Tag gezählt"} />
        <Zahl name="Besuche" wert={n} dazu={`typisch ${dauer(a.kopf.dauer)} lang`} />
        <Zahl name="Konten" wert={a.bestand.konten} dazu={`${a.bestand.neu} neu im Zeitraum`} />
        <Zahl name="Fotos und Videos" wert={a.bestand.fotos} dazu={`${a.bestand.videos} Videos, ${a.bestand.fotosneu} neu im Zeitraum`} />
        <Zahl name="Stempel" wert={a.bestand.stempel} dazu={a.bestand.offen === 1 ? "1 wartet noch" : `${a.bestand.offen} warten noch`} />
      </dl>

      <section>
        <h2>Besuche {z === "heute" ? "pro Stunde" : "pro Tag"}</h2>
        {n ? <Saeulen reihe={a.verlauf} /> : <p className="nix">Noch keine Besuche in diesem Zeitraum.</p>}
      </section>

      <div className="spalten">
        <section>
          <h2>Was die Leute machen</h2>
          <Balken von={n} liste={[
            { name: "Seite geöffnet", n }, { name: "Durch den Wald gelaufen", n: bis(1) }, { name: "Galerie gesehen", n: art("galerie") },
            { name: "Ein Foto groß angesehen", n: art("foto") }, { name: "Tourenpass gesehen", n: art("pass") },
            { name: "Anmelden oder Konto geöffnet", n: art("konto") }, { name: "Hochladen geöffnet", n: art("hochladen") },
          ]} />
        </section>
        <section>
          <h2>Wie weit sie im Wald kommen</h2>
          <Balken von={n} liste={[...WEG.map((w) => w.text), "Am Lagerfeuer"].map((name, i) => ({ name, n: bis(i + 1) }))} />
        </section>
      </div>

      <section>
        <h2>Beliebteste Fotos</h2>
        {a.fotos.length ? (
          <ol className="beliebt">
            {a.fotos.map((f) => {
              const s = STARTFOTOS.find((x) => x.id === f.id);
              const url = f.url ?? s?.url;
              return (
                <li key={f.id}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {url ? <img src={`/_next/image?url=${encodeURIComponent(url)}&w=420&q=75`} alt="" loading="lazy" /> : <span className="weg">gelöscht</span>}
                  <b>{f.n}×</b><span>{f.text || s?.text || (f.name ? `von ${f.name}` : "Ohne Text")}</span>
                </li>
              );
            })}
          </ol>
        ) : <p className="nix">Noch hat niemand ein Foto groß angesehen.</p>}
      </section>

      <div className="spalten vier">
        <section><h2>Gerät</h2><Balken von={n} liste={a.geraete} /></section>
        <section><h2>System</h2><Balken von={n} liste={a.systeme} /></section>
        <section><h2>Browser</h2><Balken von={n} liste={a.browser} /></section>
        <section><h2>Herkunft</h2><Balken von={n} liste={a.herkunft} /></section>
      </div>

      <div className="spalten">
        <section>
          <h2>Läuft das 3D flüssig?</h2>
          <Tabelle kopf={["System", "Besuche", "Bilder pro Sekunde", "Ohne 3D"]} leer="Noch keine Messung."
            zeilen={a.leistung.map((l) => [l.name, l.n, l.fps === null ? "keine Messung" : `${l.fps} ${l.fps >= 45 ? "(flüssig)" : l.fps >= 28 ? "(geht)" : "(ruckelt)"}`, l.ohne])} />
        </section>
        <section>
          <h2>Touren</h2>
          <Tabelle kopf={["Tour", "Fotos", "Stempel", "Warten"]} zeilen={a.touren.map((t) => [`${t.jahr} ${TOUREN.find((x) => x.jahr === t.jahr)?.ziel}`, t.fotos, t.stempel, t.offen])} />
        </section>
      </div>

      <section>
        <h2>Alle Konten</h2>
        <Tabelle kopf={["Name", "E-Mail", "Dabei seit", "Zuletzt da", "Fotos", "Stempel", "Warten", "Rolle"]} leer="Noch keine Konten."
          zeilen={a.konten.map((k) => [k.name, k.email, k.seit, k.zuletzt ?? "unbekannt", k.fotos, k.stempel, k.offen, k.chef ? "Admin" : k.rolle === "orga" ? "Organisation" : "Wanderer"])} />
      </section>

      <div className="spalten">
        <section>
          <h2>Neueste Aktivität</h2>
          {a.aktivitaet.length ? <ul className="aktiv">{a.aktivitaet.map((x, i) => <li key={i}><time>{x.wann}</time><span><b>{x.wer}</b> {x.was}</span></li>)}</ul> : <p className="nix">Noch nichts passiert.</p>}
        </section>
        <section>
          <h2>Technische Fehler</h2>
          <Tabelle kopf={["Meldung", "Anzahl", "Zuletzt", "System"]} zeilen={a.fehler.map((f) => [f.wert, f.n, f.wann, f.system])} leer="Keine Fehler gemeldet." />
        </section>
      </div>
      <p className="hinweis">
        Gezählt wird anonym: ohne Cookies, ohne IP-Adresse und ohne Verbindung zu den Konten. Dieselbe Person zählt am nächsten Tag neu.
        Deine eigenen Besuche und Browser mit „Nicht verfolgen“ fehlen. Besuche werden nach 14 Monaten gelöscht.
      </p>
    </main>
  );
}

const Zahl = ({ name, wert, dazu }: { name: string; wert: number; dazu: string }) => (
  <div><dt>{name}</dt><dd>{wert.toLocaleString("de-DE")}<small>{dazu}</small></dd></div>
);

function Saeulen({ reihe }: { reihe: { name: string; n: number; leute: number }[] }) {
  const roh = Math.max(...reihe.map((r) => r.n), 1);
  const stufe = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000].find((s) => roh / s <= 4) ?? Math.ceil(roh / 4);
  const max = Math.ceil(roh / stufe) * stufe;
  const jede = Math.ceil(reihe.length / 7);
  return (
    <>
      <div className="saeulen">
        <div className="gitter" aria-hidden="true">{Array.from({ length: max / stufe + 1 }, (_, i) => <span key={i} style={{ bottom: `${((i * stufe) / max) * 100}%` }}>{i * stufe}</span>)}</div>
        <ol>
          {reihe.map((r, i) => (
            <li key={r.name} tabIndex={0} aria-label={`${r.name}: ${r.n} Besuche, ${r.leute} Besucher`}>
              <i style={{ height: `${(r.n / max) * 100}%` }} />
              {i % jede === 0 && <em>{r.name}</em>}
              <span className={`tipp ${i > reihe.length / 2 ? "li" : ""}`}><b>{r.n}</b> Besuche<br />{r.leute} Besucher<br />{r.name}</span>
            </li>
          ))}
        </ol>
      </div>
      <details><summary>Als Tabelle</summary><Tabelle kopf={["Zeit", "Besuche", "Besucher"]} zeilen={reihe.filter((r) => r.n).map((r) => [r.name, r.n, r.leute])} /></details>
    </>
  );
}

const Balken = ({ liste, von }: { liste: { name: string; n: number }[]; von: number }) => (
  !von ? <p className="nix">Noch keine Daten.</p> :
  <ul className="balken">
    {liste.map((l) => <li key={l.name}><span>{l.name}</span><b>{l.n}<small>{prozent(l.n, von)}</small></b><i><u style={{ width: `${Math.min(100, (l.n / von) * 100)}%` }} /></i></li>)}
  </ul>
);

const Tabelle = ({ kopf, zeilen, leer }: { kopf: string[]; zeilen: (string | number)[][]; leer?: string }) => (
  !zeilen.length ? <p className="nix">{leer}</p> :
  <div className="tabelle" tabIndex={0} role="group" aria-label={kopf[0]}>
    <table>
      <thead><tr>{kopf.map((k, i) => <th key={k} className={typeof zeilen[0][i] === "number" ? "z" : ""}>{k}</th>)}</tr></thead>
      <tbody>{zeilen.map((r, i) => <tr key={i}>{r.map((x, j) => <td key={j} className={typeof x === "number" ? "z" : ""}>{x}</td>)}</tr>)}</tbody>
    </table>
  </div>
);
