"use client";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { TOUREN, type Foto } from "@/lib/daten";
import { lesen, neigen, schreiben } from "@/lib/browser";

type Props = {
  fotos: Foto[];
  jahr: number;
  setJahr: (j: number) => void;
  hochladen: (jahr: number, typ: Foto["typ"]) => void;
  entfernt: (id: string) => void;
};

export default function Galerie({ fotos, jahr, setJahr, hochladen, entfernt }: Props) {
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
              <button className="abzug" onClick={() => setGross(f.id)} onPointerMove={neigen} onPointerLeave={neigen} aria-label={`Groß ansehen: ${f.text || "Foto"}`}>
                <Image src={f.url} width={f.w} height={f.h} alt="" sizes="(max-width: 760px) 50vw, 400px" />
                {(f.text || f.name) && <span className="zeile">{f.text}{f.name && <em>{f.name}</em>}</span>}
              </button>
            </li>
          ))}
        </ul>
      )}
      {index >= 0 && (
        <Gross
          foto={sichtbar[index]} zu={() => setGross(null)}
          weiter={(d) => setGross(sichtbar[(index + d + sichtbar.length) % sichtbar.length].id)}
          entfernt={(id) => { setGross(null); entfernt(id); }}
        />
      )}
    </section>
  );
}

function Gross({ foto, zu, weiter, entfernt }: { foto: Foto; zu: () => void; weiter: (d: number) => void; entfernt: (id: string) => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const wisch = useRef(0);
  const [frage, setFrage] = useState(false);
  const [code, setCode] = useState("");
  const [meldung, setMeldung] = useState("");
  const [laeuft, setLaeuft] = useState(false);
  const schluessel = lesen<Record<string, string>>("meine", {})[foto.id];

  useEffect(() => { ref.current?.showModal(); }, []);
  useEffect(() => { setFrage(false); setMeldung(""); }, [foto.id]);

  async function loeschen(e: React.FormEvent) {
    e.preventDefault();
    setLaeuft(true);
    setMeldung("");
    try {
      const r = await fetch("/api/fotos", {
        method: "DELETE", headers: { "content-type": "application/json" },
        body: JSON.stringify({ id: foto.id, schluessel, code }),
      });
      if (!r.ok) throw new Error((await r.json()).fehler);
      const m = lesen<Record<string, string>>("meine", {});
      delete m[foto.id];
      schreiben("meine", m);
      entfernt(foto.id);
    } catch (x) {
      setMeldung(x instanceof Error && x.message ? x.message : "Keine Verbindung. Bitte nochmal versuchen.");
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
      onTouchStart={(e) => { wisch.current = e.touches[0].clientX; }}
      onTouchEnd={(e) => {
        const d = e.changedTouches[0].clientX - wisch.current;
        if (Math.abs(d) > 60) weiter(d < 0 ? 1 : -1);
      }}
    >
      <figure key={foto.id}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={foto.url} width={foto.w} height={foto.h} alt={foto.text || `Foto von der Tour ${foto.jahr}`} />
        <figcaption>{foto.text || `Tour ${foto.jahr}`}{foto.name && <em>{foto.name}</em>}</figcaption>
      </figure>
      <div className="gross-leiste">
        <button className="knopf leise" onClick={() => weiter(-1)}>Zurück</button>
        <button className="knopf leise" onClick={() => weiter(1)}>Weiter</button>
        {!foto.fest && !frage && <button className="knopf leise" onClick={() => setFrage(true)}>Löschen</button>}
        <button className="knopf" onClick={() => ref.current?.close()}>Schließen</button>
      </div>
      {frage && (
        <form className="loeschen" onSubmit={loeschen}>
          {schluessel ? <p>Dein Foto wirklich löschen?</p> : (
            <label>Code der Organisation<input value={code} onChange={(e) => setCode(e.target.value)} autoComplete="off" required /></label>
          )}
          <button className="knopf" disabled={laeuft}>{laeuft ? "Wird gelöscht" : "Foto löschen"}</button>
        </form>
      )}
      <p className="meldung" role="alert">{meldung}</p>
    </dialog>
  );
}
