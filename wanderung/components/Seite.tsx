"use client";
import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState } from "react";
import { STARTFOTOS, TOUREN, album, WEG, type Foto, type Ich } from "@/lib/daten";
import { api } from "@/lib/browser";
import { spur, spurStarten, spurStation } from "@/lib/spur";
import Galerie, { Gross } from "./Galerie";
import Hochladen from "./Hochladen";
import Konto, { type Modus } from "./Konto";
import Orga from "./Orga";
import Tourenpass from "./Tourenpass";

const Wald = dynamic(() => import("./Wald"), { ssr: false });
type Auftrag = { jahr: number; typ: Foto["typ"] };

export default function Seite({ hochgeladen, start }: { hochgeladen: Foto[]; start: Ich | null }) {
  const [liste, setListe] = useState(hochgeladen);
  const [weg, setWeg] = useState<string[]>([]);
  const [halt, setHalt] = useState(-1);
  const [jahr, setJahr] = useState(TOUREN[0].jahr);
  const [ich, setIch] = useState(start);
  const [konto, setKonto] = useState<{ modus: Modus; danach?: string } | null>(null);
  const [amWeg, setAmWeg] = useState<string | null>(null);
  const treffer = useRef<(x: number, y: number) => string | undefined>(() => undefined);
  const [orga, setOrga] = useState(false);
  const [offen, setOffen] = useState<Auftrag | null>(null);
  const wartet = useRef<Auftrag | null>(null);

  const alle = [...liste, ...STARTFOTOS].filter((f) => !weg.includes(f.id));
  const geaendert = (f: Foto) => setListe((l) => l.map((x) => (x.id === f.id ? f : x)));

  // Solange eigene Videos umgewandelt werden, regelmäßig nachsehen
  const arbeitet = liste.some((f) => f.stand === "arbeitet");
  useEffect(() => {
    if (!arbeitet) return;
    const t = setInterval(() => {
      if (!document.hidden) api<{ fotos: Foto[] }>("GET", "/api/fotos").then((a) => setListe(a.fotos)).catch(() => {});
    }, 5000);
    return () => clearInterval(t);
  }, [arbeitet]);

  useEffect(() => {
    if (new URLSearchParams(location.search).has("neu")) setKonto({ modus: "neuespasswort" });
    // Abschnitte klappen beim Scrollen räumlich auf, danach ist der Beobachter fertig damit
    const io = new IntersectionObserver((e) => e.forEach((x) => {
      if (x.isIntersecting) { x.target.classList.add("da"); io.unobserve(x.target); }
    }), { threshold: 0.12 });
    document.querySelectorAll(".auf").forEach((x) => io.observe(x));
    return () => io.disconnect();
  }, []);

  useEffect(spurStarten, []);
  // Wer nur vorbeiscrollt, war nicht dort: erst nach gut einer Sekunde zählen
  useEffect(() => {
    const t = setTimeout(() => spurStation(halt + 1), 1200);
    return () => clearTimeout(t);
  }, [halt]);
  useEffect(() => { if (konto) spur("konto"); }, [konto]);
  useEffect(() => { if (offen) spur("hochladen"); }, [offen]);

  // Beim Zurückkehren in die App nach neuen Stempeln schauen
  const drin = !!ich;
  const laden = useCallback(() => {
    api<{ ich: Ich | null }>("GET", "/api/konto").then((a) => setIch(a.ich)).catch(() => {});
  }, []);
  useEffect(() => {
    if (!drin) return;
    const f = () => { if (!document.hidden) laden(); };
    document.addEventListener("visibilitychange", f);
    return () => document.removeEventListener("visibilitychange", f);
  }, [drin, laden]);

  const hochladen = (a: Auftrag) => {
    if (ich) return setOffen(a);
    wartet.current = a;
    setKonto({ modus: "registrieren", danach: "Kurz ein Konto anlegen, dann geht es direkt weiter zu deinen Fotos." });
  };
  const angemeldet = (i: Ich | null) => {
    setIch(i);
    if (i && wartet.current) setOffen(wartet.current);
    wartet.current = null;
  };
  const heute = TOUREN[0];
  const foto = () => hochladen({ jahr: heute.jahr, typ: "foto" });
  const zumKonto = () => setKonto({ modus: ich ? "konto" : "registrieren" });

  // Fotos am Weg: erst die Stationen, am Feuer kommen die Uploads dazu
  const wegFotos = [
    ...WEG.map((w) => STARTFOTOS.find((f) => f.id === w.datei)!),
    ...liste.filter((f) => f.typ === "foto" && f.url && !weg.includes(f.id)),
  ];
  const wegIndex = wegFotos.findIndex((f) => f.id === amWeg);
  const tippen = (e: React.MouseEvent) => {
    if ((e.target as HTMLElement).closest("a, button")) return;
    if (halt >= 0 && halt < WEG.length) setAmWeg(WEG[halt].datei);
    else if (halt === WEG.length) setAmWeg(treffer.current(e.clientX, e.clientY) ?? null);
  };

  return (
    <>
      <Wald treffer={treffer} beiHalt={setHalt} pause={!!(konto || orga || offen) || amWeg !== null} hochgeladen={hochgeladen.filter((f) => f.typ === "foto" && f.url)} />
      <header className="titel">
        <h1><span>Rauhnacht</span><span>Wandern</span></h1>
        <p className="unter">Einmal im Jahr, immer rund um Bamberg. Am 27. Dezember 2026 waren wir 60 Leute.</p>
        <div className="knoepfe gross-nur">
          <button className="knopf" onClick={foto}>Fotos und Videos hochladen</button>
          <a className="knopf leise" href="#fotos">Alle Fotos ansehen</a>
        </div>
      </header>

      <nav className="leiste-unten" aria-label="Hauptmenü">
        <a href="#fotos"><Zeichen d="M4 5h16v14H4zM4 16l5-5 4 4 2-2 5 5M15.5 9h.01" />Fotos</a>
        <button className="plus" onClick={foto}><Zeichen d="M12 5v14M5 12h14" />Hochladen</button>
        <a href="#pass"><Zeichen d="M3 6h18v12H3zM7 10h4v4H7zM14 10h4M14 14h4" />Pass</a>
        <button onClick={zumKonto}><Zeichen d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c0-4 3-6 8-6s8 2 8 6" />{ich ? "Konto" : "Anmelden"}</button>
      </nav>

      <main>
        <section id="weg" className={halt >= 0 ? "tippbar" : ""} onClick={tippen} aria-label="Der Weg in Bildern">
          <div className="schild-halter">
            {halt >= 0 && (halt < WEG.length ? (
              <button className="schild" key={halt} onClick={() => setAmWeg(WEG[halt].datei)}>
                <b>Tour {heute.jahr}</b><span>{WEG[halt].text}</span>
              </button>
            ) : (
              <a className="schild" key={halt} href="#fotos"><b>Am Lagerfeuer</b><span>Hier hängen eure neuesten Fotos</span></a>
            ))}
          </div>
        </section>
        <Galerie
          fotos={alle} ich={ich} jahr={jahr} setJahr={setJahr}
          hochladen={(j, typ) => hochladen({ jahr: j, typ })}
          entfernt={(id) => setWeg((w) => [...w, id])} geaendert={geaendert}
        />
        <Tourenpass
          ich={ich} setIch={setIch} anmelden={() => setKonto({ modus: "registrieren", danach: "Mit einem Konto geht dein Pass nicht mehr verloren." })}
          hochladen={() => hochladen({ jahr: heute.jahr, typ: "pass" })} orga={() => setOrga(true)}
        />
      </main>

      <footer>
        <p className="gross">Bis zum nächsten Jahr.</p>
        <p>
          Diese Seite ist für uns gedacht und wird Suchmaschinen nicht angezeigt. Wer den Link hat, kann die Fotos sehen.
          Du willst auf einem Bild nicht zu sehen sein? Sag der Organisation Bescheid, dann kommt es weg.
          Wir zählen anonym mit, was genutzt wird: ohne Cookies und ohne deine IP-Adresse zu speichern.
        </p>
      </footer>

      {wegIndex >= 0 && (
        <Gross
          foto={wegFotos[wegIndex]} geaendert={geaendert} ich={ich} zu={() => setAmWeg(null)}
          weiter={(d) => setAmWeg(wegFotos[(wegIndex + d + wegFotos.length) % wegFotos.length].id)}
          entfernt={(id) => { setAmWeg(null); setWeg((w) => [...w, id]); }}
        />
      )}
      {konto && <Konto start={konto.modus} danach={konto.danach} ich={ich} setIch={angemeldet} zu={() => { setKonto(null); wartet.current = null; }} />}
      {orga && <Orga zu={() => { setOrga(false); laden(); }} />}
      {offen && (
        <Hochladen
          start={offen} zu={() => setOffen(null)}
          fertig={(f) => { setListe((l) => [f, ...l]); setJahr(album(f.jahr)); setIch((i) => i && { ...i, fotos: [...i.fotos, f.id] }); }}
        />
      )}
    </>
  );
}

const Zeichen = ({ d }: { d: string }) => (
  <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d={d} /></svg>
);
