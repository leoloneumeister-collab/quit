"use client";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { TOUREN, type Ich } from "@/lib/daten";
import { api, lesen, neigen, verkleinern } from "@/lib/browser";

type AlterPass = { name: string; bild: string; stempel: number[] };
// Lage der Felder auf der echten Karte, in Prozent
const X = [41.3, 59.9, 78.3], Y = [23, 40.6, 58.6, 77];
const jahre = [...TOUREN].sort((a, b) => a.jahr - b.jahr).slice(-12);

export default function Tourenpass({ ich, setIch, anmelden, hochladen, orga }: {
  ich: Ich | null; setIch: (i: Ich) => void; anmelden: () => void; hochladen: () => void; orga: () => void;
}) {
  const [hinten, setHinten] = useState(false);
  const [meldung, setMeldung] = useState("");
  const [frisch, setFrisch] = useState<number[]>([]);
  const [laeuft, setLaeuft] = useState(0);
  const buehne = useRef<HTMLDivElement>(null);
  const gross = useRef<HTMLDialogElement>(null);

  const tun = async (methode: string, pfad: string, daten: object, nr = -1) => {
    setLaeuft(nr);
    setMeldung("");
    try {
      setIch((await api<{ ich: Ich }>(methode, pfad, daten)).ich);
      return true;
    } catch (e) {
      setMeldung((e as Error).message);
      return false;
    } finally {
      setLaeuft(0);
    }
  };

  // Pass aus der ersten Version (lag nur im Browser) einmalig ins Konto übernehmen
  const drin = !!ich;
  useEffect(() => {
    const alt = lesen<AlterPass | null>("pass", null);
    if (!drin || !alt) return;
    (async () => {
      if (alt.bild) await api("PATCH", "/api/konto", { bild: alt.bild }).catch(() => {});
      if (alt.stempel.length) await api("POST", "/api/stempel", { jahre: alt.stempel });
      setIch((await api<{ ich: Ich }>("GET", "/api/konto")).ich);
      localStorage.removeItem("wanderung.pass");
    })().catch(() => {});
  }, [drin]); // eslint-disable-line react-hooks/exhaustive-deps

  // Neue Stempel knallen erst drauf, wenn der Pass wirklich zu sehen ist
  const neu = (ich?.stempel ?? []).filter((s) => s.neu).map((s) => s.jahr).join();
  useEffect(() => {
    if (!neu) return;
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      io.disconnect();
      setHinten(false);
      setFrisch(neu.split(",").map(Number));
      setTimeout(() => navigator.vibrate?.(60), 950);
      api("PATCH", "/api/stempel").catch(() => {});
    }, { threshold: 0.6 });
    io.observe(buehne.current!);
    return () => io.disconnect();
  }, [neu]);

  async function passbild(d?: File) {
    if (!d) return;
    try {
      const b = await verkleinern(d, 420, 0.8);
      const bild = await new Promise<string>((ok) => { const l = new FileReader(); l.onload = () => ok(l.result as string); l.readAsDataURL(b); });
      await tun("PATCH", "/api/konto", { bild });
    } catch (x) {
      setMeldung((x as Error).message);
    }
  }

  const stand = (j: number) => ich?.stempel.find((s) => s.jahr === j);
  const karte = (
    <div className="seite vorn" aria-hidden={hinten}>
      <Image src="/bilder/pass-leer.webp" width={1600} height={1140} alt="" sizes="(max-width: 760px) 100vw, 700px" />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {ich?.bild && <img className="passbild" src={ich.bild} alt="Dein Passbild" />}
      <span className="schrift name">{ich?.name}</span>
      <span className="schrift seit">{ich?.seit}</span>
      {jahre.map((t, i) => {
        const s = stand(t.jahr);
        if (!s) return null;
        const wartetNoch = s.neu && !frisch.includes(t.jahr);
        return (
          <div key={t.jahr} className={`feld ${s.ok ? "" : "blass"}`} style={{ left: `${X[(i / 4) | 0]}%`, top: `${Y[i % 4]}%` }}>
            <span className="schrift jahr">{t.jahr % 100}</span>
            <span className={`schrift tour ${t.ziel.length > 18 ? "lang" : ""}`}>{t.ziel}</span>
            {s.ok && !wartetNoch && <Stempel jahr={t.jahr} frisch={frisch.indexOf(t.jahr)} />}
          </div>
        );
      })}
    </div>
  );

  return (
    <section id="pass" className="dunkel">
      <h2 className="auf">Dein Tourenpass</h2>
      <p className="einleitung auf">Wie der auf Papier, nur fürs Handy. Du meldest deine Touren, die Organisation stempelt sie ab.</p>
      <div className="pass-reihe">
        <div className="buehne auf" ref={buehne}>
          <div
            className="karte" onPointerMove={(e) => neigen(e, true)} onPointerLeave={(e) => neigen(e, true)}
            onPointerUp={(e) => e.pointerType !== "mouse" && neigen(e, true)} onPointerCancel={(e) => neigen(e, true)}
          >
            <div className={`dreh ${hinten ? "um" : ""}`}>
              {karte}
              <div className="seite rueck" aria-hidden={!hinten}>
                <Image src="/bilder/tourenpass.webp" width={1600} height={1140} alt="Foto eines echten Tourenpasses mit fünf Stempeln von 2022 bis 2026" sizes="(max-width: 760px) 100vw, 700px" />
              </div>
            </div>
          </div>
          <div className="knoepfe">
            <button className="knopf leise" onClick={() => setHinten(!hinten)}>{hinten ? "Zurück zu deinem" : "Echten Pass zeigen"}</button>
            {ich && <button className="knopf leise klein-nur" onClick={() => gross.current?.showModal()}>Groß zeigen</button>}
          </div>
        </div>

        <div className="pass-form auf">
          {!ich ? (
            <>
              <p>Leg dir ein Konto an, dann bleibt dein Pass gespeichert, auch auf einem neuen Handy.</p>
              <button className="knopf" onClick={anmelden}>Meinen Pass anlegen</button>
            </>
          ) : (
            <>
              {ich.orga && <button className="knopf" onClick={orga}>Pässe der anderen stempeln</button>}
              <ul className="touren">
                {[...jahre].reverse().map((t) => {
                  const s = stand(t.jahr);
                  return (
                    <li key={t.jahr}>
                      <div><b>{t.jahr}</b><span>{t.ziel}</span></div>
                      {s?.ok ? <em className="ok">Gestempelt</em>
                        : s ? <button className="textlink" disabled={!!laeuft} onClick={() => tun("DELETE", "/api/stempel", { jahr: t.jahr }, t.jahr)} aria-label={`Meldung für ${t.jahr} zurückziehen`}>Wartet auf Stempel</button>
                        : <button className="knopf leise" disabled={!!laeuft} onClick={() => tun("POST", "/api/stempel", { jahre: [t.jahr] }, t.jahr)} aria-label={`Bei der Tour ${t.jahr} war ich dabei`}>{laeuft === t.jahr ? "Moment" : "War dabei"}</button>}
                    </li>
                  );
                })}
              </ul>
              <label className="knopf leise datei">{ich.bild ? "Passbild ändern" : "Passbild hinzufügen"}
                <input type="file" accept="image/*" onChange={(e) => { passbild(e.target.files?.[0]); e.target.value = ""; }} />
              </label>
            </>
          )}
          <p className="meldung" role="alert">{meldung}</p>
          <p className="klein">Du willst deinen Papierpass zeigen? <button className="textlink" onClick={hochladen}>Foto vom Pass hochladen</button></p>
        </div>
      </div>
      <dialog ref={gross} className="pass-gross" onClick={() => gross.current?.close()} aria-label="Tourenpass groß">
        <div>{karte}</div>
        <button className="knopf">Schließen</button>
      </dialog>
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
