"use client";
import Image from "next/image";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { TOUREN, type Foto, type Ich } from "@/lib/daten";
import { spur } from "@/lib/spur";
import { api, lesen, neigen } from "@/lib/browser";

type Props = {
  fotos: Foto[];
  jahr: number;
  ich: Ich | null;
  setJahr: (j: number) => void;
  hochladen: (jahr: number, typ: Foto["typ"]) => void;
  entfernt: (id: string) => void;
};

export default function Galerie({ fotos, ich, jahr, setJahr, hochladen, entfernt }: Props) {
  const [typ, setTyp] = useState<Foto["typ"]>("foto");
  const [gross, setGross] = useState<string | null>(null);
  const sichtbar = fotos.filter((f) => (typ === "pass" ? f.typ === "pass" : f.typ === "foto" && f.jahr === jahr));
  const tour = TOUREN.find((t) => t.jahr === jahr)!;
  const index = sichtbar.findIndex((f) => f.id === gross);

  return (
    <section id="fotos" className="dunkel">
      <h2 className="auf">Wohin des Weges?</h2>
      <div className="wegweiser" role="group" aria-label="Jahr auswählen">
        {TOUREN.map((t, i) => {
          const n = fotos.filter((f) => f.jahr === t.jahr && f.typ === "foto").length;
          return (
            <button
              key={t.jahr} className={`brett auf ${i % 2 ? "links" : "rechts"}`} style={{ "--i": i } as React.CSSProperties}
              aria-pressed={typ === "foto" && t.jahr === jahr}
              onClick={() => { setTyp("foto"); setJahr(t.jahr); }}
            >
              <b>{t.jahr}</b><span>{t.ziel}</span><i>{n === 0 ? "leer" : n === 1 ? "1 Foto" : `${n} Fotos`}</i>
            </button>
          );
        })}
      </div>

      <div className="leiste">
        <h3>{typ === "pass" ? "Eure Tourenpässe" : `${tour.jahr}: ${tour.ziel}`}</h3>
        <div className="knoepfe">
          <button className="knopf leise" onClick={() => setTyp(typ === "pass" ? "foto" : "pass")}>
            {typ === "pass" ? "Zurück zu den Fotos" : "Tourenpässe ansehen"}
          </button>
          <button className="knopf" onClick={() => hochladen(jahr, typ)}>{typ === "pass" ? "Pass hochladen" : "Fotos hochladen"}</button>
        </div>
      </div>

      {sichtbar.length === 0 ? (
        <p className="leer">Von {jahr} ist noch nichts da. Schau mal in dein Handy, da schlummert bestimmt was.</p>
      ) : (
        <ul className={`bilder ${typ}`} key={typ + jahr}>
          {sichtbar.map((f, i) => (
            <li key={f.id} style={{ "--i": Math.min(i, 12) } as React.CSSProperties}>
              <button className="abzug" onClick={() => setGross(f.id)} onPointerMove={(e) => neigen(e)} onPointerLeave={(e) => neigen(e)} aria-label={`Groß ansehen: ${f.text || "Foto"}`}>
                <Image src={f.url} width={f.w} height={f.h} alt="" sizes="(max-width: 760px) 50vw, 400px" decoding="async" />
                {(f.text || f.name) && <span className="zeile">{f.text}{f.name && <em>{f.name}</em>}</span>}
              </button>
            </li>
          ))}
        </ul>
      )}
      {index >= 0 && (
        <Gross
          foto={sichtbar[index]} ich={ich} zu={() => setGross(null)}
          weiter={(d) => setGross(sichtbar[(index + d + sichtbar.length) % sichtbar.length].id)}
          entfernt={(id) => { setGross(null); entfernt(id); }}
        />
      )}
    </section>
  );
}

export function Gross({ foto, ich, zu, weiter, entfernt }: { foto: Foto; ich: Ich | null; zu: () => void; weiter: (d: number) => void; entfernt: (id: string) => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const wisch = useRef<number | null>(null);
  const flaeche = useRef<HTMLDivElement>(null);
  // Herangeholt: Größe des Bildes und der angetippte Punkt (0 bis 1)
  const [nah, setNah] = useState<{ w: number; h: number; x: number; y: number } | null>(null);
  const [frage, setFrage] = useState(false);
  const [meldung, setMeldung] = useState("");
  const [laeuft, setLaeuft] = useState(false);
  const schluessel = lesen<Record<string, string>>("meine", {})[foto.id];
  const darf = !foto.fest && (ich?.orga || ich?.fotos.includes(foto.id) || !!schluessel);

  useEffect(() => { ref.current?.showModal(); }, []);
  useEffect(() => { setFrage(false); setMeldung(""); setNah(null); spur("foto", foto.id); }, [foto.id]);

  useLayoutEffect(() => {
    const f = flaeche.current;
    if (nah && f) f.scrollTo({ left: nah.x * nah.w - f.clientWidth / 2, top: nah.y * nah.h - f.clientHeight / 2, behavior: "instant" });
  }, [nah]);
  const zoomen = (e: React.MouseEvent<HTMLImageElement>) => {
    if (nah) return setNah(null);
    const b = e.currentTarget.getBoundingClientRect();
    setNah({ w: b.width * 2.5, h: b.height * 2.5, x: (e.clientX - b.left) / b.width, y: (e.clientY - b.top) / b.height });
  };

  async function loeschen(e: React.FormEvent) {
    e.preventDefault();
    setLaeuft(true);
    setMeldung("");
    try {
      await api("DELETE", "/api/fotos", { id: foto.id, schluessel });
      entfernt(foto.id);
    } catch (x) {
      setMeldung((x as Error).message);
      setLaeuft(false);
    }
  }

  return (
    <dialog
      ref={ref} className="gross-dialog" onClose={zu} aria-label={foto.text || "Foto"}
      onClick={(e) => e.target === ref.current && ref.current?.close()}
      onKeyDown={(e) => {
        if ((e.target as HTMLElement).tagName === "INPUT") return;
        if (e.key === "ArrowRight") weiter(1);
        if (e.key === "ArrowLeft") weiter(-1);
      }}
      onTouchStart={(e) => { wisch.current = e.touches.length === 1 && !nah ? e.touches[0].clientX : null; }}
      onTouchEnd={(e) => {
        if (wisch.current === null) return;
        const d = e.changedTouches[0].clientX - wisch.current;
        if (Math.abs(d) > 60) weiter(d < 0 ? 1 : -1);
      }}
    >
      <div ref={flaeche} className={`gross-bild ${nah ? "nah" : ""}`} key={foto.id} onClick={(e) => e.target === e.currentTarget && ref.current?.close()}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={foto.url} width={foto.w} height={foto.h} alt={foto.text || `Foto von der Tour ${foto.jahr}`} draggable={false} onClick={zoomen}
          style={nah ? { width: nah.w, height: nah.h } : undefined}
        />
      </div>
      <button className="rund zu" onClick={() => ref.current?.close()} aria-label="Schließen"><Pfeil d="M6 6l12 12M18 6L6 18" /></button>
      {!nah && (
        <>
          <button className="rund vor" onClick={() => weiter(-1)} aria-label="Vorheriges Foto"><Pfeil d="M15 5l-7 7 7 7" /></button>
          <button className="rund nach" onClick={() => weiter(1)} aria-label="Nächstes Foto"><Pfeil d="M9 5l7 7-7 7" /></button>
          <div className="gross-text">
            <p>{foto.text || `Tour ${foto.jahr}`}{foto.name && <em>{foto.name}</em>}</p>
            {darf && !frage && <button className="knopf leise" onClick={() => setFrage(true)}>Löschen</button>}
            {frage && (
              <form className="loeschen" onSubmit={loeschen}>
                <p>Dieses Foto wirklich löschen?</p>
                <button className="knopf" disabled={laeuft}>{laeuft ? "Wird gelöscht" : "Foto löschen"}</button>
              </form>
            )}
            <p className="meldung" role="alert">{meldung}</p>
          </div>
        </>
      )}
    </dialog>
  );
}

const Pfeil = ({ d }: { d: string }) => (
  <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d={d} /></svg>
);
