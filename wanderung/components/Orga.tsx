"use client";
import { useEffect, useRef, useState } from "react";
import { TOUREN, type Mitglied } from "@/lib/daten";
import { api } from "@/lib/browser";

export default function Orga({ zu }: { zu: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [leute, setLeute] = useState<Mitglied[] | null>(null);
  const [jahr, setJahr] = useState(TOUREN[0].jahr);
  const [suche, setSuche] = useState("");
  const [meldung, setMeldung] = useState("");
  const [laeuft, setLaeuft] = useState("");
  const [link, setLink] = useState<{ id: string; url: string; kopiert: boolean } | null>(null);

  useEffect(() => {
    ref.current?.showModal();
    api<{ leute: Mitglied[] }>("GET", "/api/orga").then((a) => setLeute(a.leute)).catch((e) => setMeldung(e.message));
  }, []);

  async function tun(id: string, daten: object) {
    setLaeuft(id);
    setMeldung("");
    try {
      setLeute((await api<{ leute: Mitglied[] }>("POST", "/api/orga", daten)).leute);
      navigator.vibrate?.(30);
    } catch (e) {
      setMeldung((e as Error).message);
    }
    setLaeuft("");
  }
  async function neuerLink(m: Mitglied) {
    setMeldung("");
    try {
      const a = await api<{ link: string }>("POST", "/api/orga", { aktion: "link", nutzer: m.id });
      const url = location.origin + a.link;
      const kopiert = await navigator.clipboard.writeText(url).then(() => true, () => false);
      setLink({ id: m.id, url, kopiert });
    } catch (e) {
      setMeldung((e as Error).message);
    }
  }

  const stand = (m: Mitglied) => m.stempel.find((s) => s.jahr === jahr);
  const rang = (m: Mitglied) => { const s = stand(m); return s ? (s.ok ? 2 : 0) : 1; };
  const liste = (leute ?? []).filter((m) => `${m.name} ${m.email}`.toLowerCase().includes(suche.toLowerCase())).sort((a, b) => rang(a) - rang(b));
  const offen = (j: number) => (leute ?? []).filter((m) => m.stempel.some((s) => s.jahr === j && !s.ok)).length;
  const n = offen(jahr);

  return (
    <dialog ref={ref} className="blatt orga" onClose={zu} aria-labelledby="o-titel">
      <h2 id="o-titel">Stempeln</h2>
      <label>Tour
        <select value={jahr} onChange={(e) => setJahr(+e.target.value)}>
          {TOUREN.map((t) => <option key={t.jahr} value={t.jahr}>{t.jahr}: {t.ziel}{offen(t.jahr) ? ` (${offen(t.jahr)} warten)` : ""}</option>)}
        </select>
      </label>
      {n > 1 && <button className="knopf" disabled={!!laeuft} onClick={() => tun("alle", { aktion: "alle", jahr })}>Alle {n} Wartenden stempeln</button>}
      {(leute?.length ?? 0) > 8 && <label>Suchen<input type="search" value={suche} onChange={(e) => setSuche(e.target.value)} /></label>}
      <p className="meldung" role="alert">{meldung}</p>
      {!leute && !meldung && <p>Liste wird geladen.</p>}
      <ul className="leute">
        {liste.map((m) => {
          const s = stand(m);
          return (
            <li key={m.id}>
              <div><b>{m.name}</b><span>{m.email}</span>
                <button className="textlink" onClick={() => neuerLink(m)}>Passwort-Link erstellen</button>
              </div>
              {s?.ok
                ? <button className="knopf leise" disabled={!!laeuft} onClick={() => confirm(`Stempel ${jahr} von ${m.name} entfernen?`) && tun(m.id, { aktion: "entfernen", nutzer: m.id, jahr })} aria-label={`Stempel von ${m.name} entfernen`}>Gestempelt</button>
                : <button className={`knopf ${s ? "" : "leise"}`} disabled={!!laeuft} onClick={() => tun(m.id, { aktion: "stempeln", nutzer: m.id, jahr })} aria-label={`${m.name} stempeln`}>{laeuft === m.id ? "Moment" : "Stempeln"}</button>}
              {link?.id === m.id && <p className="link">{link.kopiert ? "Kopiert. Schick ihn nur an diese Person, er gilt 3 Tage:" : "Schick diesen Link nur an diese Person, er gilt 3 Tage:"}<br /><code>{link.url}</code></p>}
            </li>
          );
        })}
      </ul>
      <button className="knopf leise zu" onClick={() => ref.current?.close()}>Schließen</button>
    </dialog>
  );
}
