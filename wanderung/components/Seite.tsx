"use client";
import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { STARTFOTOS, TOUREN, WEG, type Foto } from "@/lib/daten";
import Galerie from "./Galerie";
import Hochladen from "./Hochladen";
import Tourenpass from "./Tourenpass";

const Wald = dynamic(() => import("./Wald"), { ssr: false });

export default function Seite({ hochgeladen }: { hochgeladen: Foto[] }) {
  const [neu, setNeu] = useState<Foto[]>([]);
  const [weg, setWeg] = useState<string[]>([]);
  const [halt, setHalt] = useState(-1);
  const [offen, setOffen] = useState<{ jahr: number; typ: Foto["typ"] } | null>(null);
  const [jahr, setJahr] = useState(TOUREN[0].jahr);

  const ids = new Set(neu.map((f) => f.id));
  const alle = [...neu, ...hochgeladen.filter((f) => !ids.has(f.id)), ...STARTFOTOS].filter((f) => !weg.includes(f.id));

  // Abschnitte klappen beim Scrollen räumlich auf
  useEffect(() => {
    const io = new IntersectionObserver((e) => e.forEach((x) => x.isIntersecting && x.target.classList.add("da")), { threshold: 0.12 });
    document.querySelectorAll(".auf").forEach((x) => io.observe(x));
    return () => io.disconnect();
  }, []);

  const heute = TOUREN[0];
  return (
    <>
      <Wald beiHalt={setHalt} />
      <header className="titel">
        <h1>
          <span>Weihnachts</span>
          <span>wanderung</span>
        </h1>
        <p className="unter">
          Einmal im Jahr, immer rund um Bamberg. Am 27. Dezember 2026 waren wir 60 Leute.
        </p>
        <div className="knoepfe">
          <button className="knopf" onClick={() => setOffen({ jahr: heute.jahr, typ: "foto" })}>Fotos hochladen</button>
          <a className="knopf leise" href="#fotos">Alle Fotos ansehen</a>
        </div>
      </header>

      <main>
        <section id="weg" aria-label="Der Weg in Bildern">
          <div className="schild-halter">
            <div className={`schild ${halt >= 0 ? "zeigt" : ""}`} key={halt} aria-hidden="true">
              {halt >= 0 && <><b>Tour {heute.jahr}:</b><span>{WEG[halt].text}</span></>}
            </div>
          </div>
        </section>

        <Galerie
          fotos={alle} jahr={jahr} setJahr={setJahr}
          hochladen={(j, typ) => setOffen({ jahr: j, typ })}
          entfernt={(id) => setWeg((w) => [...w, id])}
        />
        <Tourenpass hochladen={() => setOffen({ jahr: heute.jahr, typ: "pass" })} />
      </main>

      <footer>
        <p className="gross">Bis zum nächsten Jahr.</p>
        <p>
          Diese Seite ist für uns gedacht und wird Suchmaschinen nicht angezeigt. Wer den Link hat, kann die Fotos sehen.
          Du willst auf einem Bild nicht zu sehen sein? Sag der Organisation Bescheid, dann kommt es weg.
        </p>
      </footer>

      {offen && (
        <Hochladen
          start={offen} zu={() => setOffen(null)}
          fertig={(f) => { setNeu((n) => [f, ...n]); setJahr(f.jahr); }}
        />
      )}
    </>
  );
}
