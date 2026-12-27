"use client";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { TOUREN } from "@/lib/daten";
import { lesen, neigen, schreiben, verkleinern } from "@/lib/browser";

type Pass = { name: string; seit: string; bild: string; stempel: number[] };
const LEER: Pass = { name: "", seit: "", bild: "", stempel: [] };
// Lage der Felder auf der echten Karte, in Prozent
const X = [41.3, 59.9, 78.3], Y = [23, 40.6, 58.6, 77];
const jahre = [...TOUREN].sort((a, b) => a.jahr - b.jahr).slice(-12);

export default function Tourenpass({ hochladen }: { hochladen: () => void }) {
  const [pass, setPass] = useState<Pass>(LEER);
  const [hinten, setHinten] = useState(false);
  const [wahl, setWahl] = useState<number[]>([TOUREN[0].jahr]);
  const [code, setCode] = useState("");
  const [meldung, setMeldung] = useState("");
  const [frisch, setFrisch] = useState<number[]>([]);
  const [laeuft, setLaeuft] = useState(false);
  const buehne = useRef<HTMLDivElement>(null);

  useEffect(() => setPass(lesen("pass", LEER)), []);
  const sichern = (p: Pass) => {
    setPass(p);
    if (!schreiben("pass", p)) setMeldung("Dein Browser speichert gerade nichts. Vielleicht ist er im privaten Modus.");
  };
  const offen = jahre.filter((t) => !pass.stempel.includes(t.jahr));

  async function stempeln(e: React.FormEvent) {
    e.preventDefault();
    const neu = wahl.filter((j) => !pass.stempel.includes(j));
    if (!neu.length) return setMeldung("Wähle zuerst aus, welche Touren du mitgelaufen bist.");
    setLaeuft(true);
    setMeldung("");
    try {
      const r = await fetch("/api/stempel", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ code }) });
      if (!r.ok) throw new Error((await r.json()).fehler);
      setHinten(false);
      setFrisch(neu);
      sichern({ ...pass, seit: pass.seit || new Date().toLocaleDateString("de-DE"), stempel: [...pass.stempel, ...neu].sort() });
      setCode("");
      buehne.current?.scrollIntoView({ block: "center", behavior: "smooth" });
    } catch (x) {
      setMeldung(x instanceof TypeError ? "Keine Verbindung. Bitte nochmal versuchen." : (x as Error).message);
    }
    setLaeuft(false);
  }

  async function passbild(d?: File) {
    if (!d) return;
    try {
      const b = await verkleinern(d, 420, 0.8);
      const url = await new Promise<string>((ok) => { const l = new FileReader(); l.onload = () => ok(l.result as string); l.readAsDataURL(b); });
      sichern({ ...pass, bild: url });
    } catch (x) {
      setMeldung((x as Error).message);
    }
  }

  return (
    <section id="pass" className="dunkel">
      <h2 className="auf">Dein Tourenpass</h2>
      <p className="einleitung auf">
        Wie der auf Papier, nur fürs Handy. Trag dich ein und lass dir jede Tour von der Organisation abstempeln.
      </p>
      <div className="pass-reihe">
        <div className="buehne auf" ref={buehne}>
          <div className="karte" onPointerMove={neigen} onPointerLeave={neigen}>
            <div className={`dreh ${hinten ? "um" : ""}`}>
              <div className="seite vorn" aria-hidden={hinten}>
                <Image src="/bilder/pass-leer.webp" width={1600} height={1140} alt="" sizes="(max-width: 760px) 100vw, 700px" />
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {pass.bild && <img className="passbild" src={pass.bild} alt="Dein Passbild" />}
                <span className="schrift name">{pass.name}</span>
                <span className="schrift seit">{pass.seit}</span>
                {jahre.map((t, i) => pass.stempel.includes(t.jahr) && (
                  <div key={t.jahr} className="feld" style={{ left: `${X[(i / 4) | 0]}%`, top: `${Y[i % 4]}%` }}>
                    <span className="schrift jahr">{t.jahr % 100}</span>
                    <span className={`schrift tour ${t.ziel.length > 18 ? "lang" : ""}`}>{t.ziel}</span>
                    <Stempel jahr={t.jahr} frisch={frisch.indexOf(t.jahr)} />
                  </div>
                ))}
              </div>
              <div className="seite rueck" aria-hidden={!hinten}>
                <Image src="/bilder/tourenpass.webp" width={1600} height={1140} alt="Foto eines echten Tourenpasses mit fünf Stempeln von 2022 bis 2026" sizes="(max-width: 760px) 100vw, 700px" />
              </div>
            </div>
          </div>
          <button className="knopf leise" onClick={() => setHinten(!hinten)}>{hinten ? "Zurück zu deinem Pass" : "Umdrehen: der echte Pass"}</button>
        </div>

        <div className="pass-form auf">
          <label>Dein Name<input value={pass.name} maxLength={24} onChange={(e) => sichern({ ...pass, name: e.target.value })} autoComplete="name" /></label>
          <label className="datei">Passbild<input type="file" accept="image/*" onChange={(e) => passbild(e.target.files?.[0])} /></label>
          {offen.length > 0 ? (
            <form onSubmit={stempeln}>
              <fieldset>
                <legend>Mitgelaufen bei</legend>
                {offen.map((t) => (
                  <label key={t.jahr} className="haken">
                    <input type="checkbox" checked={wahl.includes(t.jahr)} onChange={(e) => setWahl(e.target.checked ? [...wahl, t.jahr] : wahl.filter((j) => j !== t.jahr))} />
                    {t.jahr} {t.ziel}
                  </label>
                ))}
              </fieldset>
              <label>Stempelcode (gibt die Organisation ein)<input value={code} onChange={(e) => setCode(e.target.value)} type="password" autoComplete="off" required /></label>
              <button className="knopf" disabled={laeuft}>{laeuft ? "Moment" : "Abstempeln"}</button>
            </form>
          ) : <p className="erfolg">Alle Touren gestempelt. Respekt!</p>}
          <p className="meldung" role="alert">{meldung}</p>
          <p className="klein">
            Name, Bild und Stempel bleiben nur auf diesem Gerät. Du willst deinen Papierpass zeigen?{" "}
            <button className="textlink" onClick={hochladen}>Foto vom Pass hochladen</button>
          </p>
        </div>
      </div>
    </section>
  );
}

function Stempel({ jahr, frisch }: { jahr: number; frisch: number }) {
  return (
    <svg
      viewBox="0 0 100 80" role="img" aria-label={`Tour ${jahr} bestätigt`}
      className={`stempel ${frisch >= 0 ? "schlag" : ""}`}
      style={{ "--w": `${((jahr * 13) % 24) - 12}deg`, "--v": `${0.5 + Math.max(0, frisch) * 0.35}s` } as React.CSSProperties}
    >
      <g stroke="#17130f" strokeWidth="8" strokeLinecap="round"><path d="M16 14 84 68M84 14 16 68" /></g>
      <g fill="#17130f">
        {[[14, 9], [9, 17], [86, 9], [91, 17], [14, 73], [9, 65], [86, 73], [91, 65]].map(([x, y]) => <circle key={`${x}${y}`} cx={x} cy={y} r="6.5" />)}
      </g>
      <path d="M50 8c17 0 27 11 27 25 0 9-5 14-11 17v10c0 3-3 5-6 5H40c-3 0-6-2-6-5V50c-6-3-11-8-11-17C23 19 33 8 50 8z" fill="#17130f" stroke="#b3a08a" strokeWidth="3" />
      <g fill="#b3a08a"><circle cx="39" cy="35" r="7" /><circle cx="61" cy="35" r="7" /><path d="m50 43 4 8h-8z" /></g>
      <path d="M43 57v8M50 57v8M57 57v8" stroke="#b3a08a" strokeWidth="2" />
    </svg>
  );
}
