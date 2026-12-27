"use client";
import Image from "next/image";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { ALBEN, JAHRE, album, albumText, jahrText, type Foto, type Ich } from "@/lib/daten";
import { spur } from "@/lib/spur";
import { api, lesen, neigen } from "@/lib/browser";

type Props = {
  fotos: Foto[];
  jahr: number;
  ich: Ich | null;
  setJahr: (j: number) => void;
  hochladen: (jahr: number, typ: Foto["typ"]) => void;
  entfernt: (id: string) => void;
  geaendert: (f: Foto) => void;
};

export default function Galerie({ fotos, ich, jahr, setJahr, hochladen, entfernt, geaendert }: Props) {
  const [typ, setTyp] = useState<Foto["typ"]>("foto");
  const [gross, setGross] = useState<string | null>(null);
  const sichtbar = fotos.filter((f) => (typ === "pass" ? f.typ === "pass" : f.typ === "foto" && album(f.jahr) === jahr));
  const tour = ALBEN.find((t) => t.jahr === jahr)!;
  const offen = sichtbar.filter((f) => !f.stand || f.stand === "fertig");
  const index = offen.findIndex((f) => f.id === gross);

  return (
    <section id="fotos" className="dunkel">
      <h2 className="auf">Wohin des Weges?</h2>
      <div className="wegweiser" role="group" aria-label="Jahr auswählen">
        {ALBEN.map((t, i) => {
          const hier = fotos.filter((f) => album(f.jahr) === t.jahr && f.typ === "foto");
          const n = hier.length, einheit = hier.some((f) => f.art === "video") ? ["Beitrag", "Beiträge"] : ["Foto", "Fotos"];
          return (
            <button
              key={t.jahr} className={`brett auf ${i % 2 ? "links" : "rechts"}`} style={{ "--i": i } as React.CSSProperties}
              aria-pressed={typ === "foto" && t.jahr === jahr}
              onClick={() => { setTyp("foto"); setJahr(t.jahr); }}
            >
              <b>{jahrText(t.jahr)}</b><span>{t.ziel}</span><i>{n === 0 ? "leer" : `${n} ${einheit[n === 1 ? 0 : 1]}`}</i>
            </button>
          );
        })}
      </div>

      <div className="leiste">
        <h3>{typ === "pass" ? "Eure Tourenpässe" : albumText(tour)}</h3>
        <div className="knoepfe">
          <button className="knopf leise" onClick={() => setTyp(typ === "pass" ? "foto" : "pass")}>
            {typ === "pass" ? "Zurück zu den Fotos" : "Tourenpässe ansehen"}
          </button>
          <button className="knopf" onClick={() => hochladen(jahr, typ)}>{typ === "pass" ? "Pass hochladen" : "Hochladen"}</button>
        </div>
      </div>

      {sichtbar.length === 0 ? (
        <p className="leer">{jahr ? `Von ${jahr}` : "Von früher"} ist noch nichts da. Schau mal in dein Handy, da schlummert bestimmt was.</p>
      ) : (
        <ul className={`bilder ${typ}`} key={typ + jahr}>
          {sichtbar.map((f, i) => (
            <li key={f.id} style={{ "--i": Math.min(i, 12) } as React.CSSProperties}>
              {f.stand && f.stand !== "fertig" ? <Unfertig foto={f} entfernt={entfernt} geaendert={geaendert} /> : <button className="abzug" onClick={() => setGross(f.id)} onPointerMove={(e) => neigen(e)} onPointerLeave={(e) => neigen(e)} aria-label={`Groß ansehen: ${f.text || "Foto"}`}>
                <Image src={f.url} width={f.w} height={f.h} alt="" sizes="(max-width: 760px) 50vw, 400px" decoding="async" />
                {f.video && <span className="spielen"><Pfeil d="M8 5l11 7-11 7z" />{zeit(f.dauer)}</span>}
                {(f.text || f.name || (!jahr && f.jahr > 0)) && (
                  <span className="zeile">{f.text}<em>{[album(f.jahr) === 0 && f.jahr > 0 && f.jahr, f.name].filter(Boolean).join(", ")}</em></span>
                )}
              </button>}
            </li>
          ))}
        </ul>
      )}
      {index >= 0 && (
        <Gross
          foto={offen[index]} ich={ich} geaendert={(f) => { geaendert(f); if (f.typ === "foto") setJahr(album(f.jahr)); }} zu={() => setGross(null)}
          weiter={(d) => setGross(offen[(index + d + offen.length) % offen.length].id)}
          entfernt={(id) => { setGross(null); entfernt(id); }}
        />
      )}
    </section>
  );
}

const zeit = (s?: number | null) => (s ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}` : "");

/** Platzhalter, solange der Server ein Video umwandelt. Den sieht nur, wer es hochgeladen hat. */
function Unfertig({ foto, entfernt, geaendert }: { foto: Foto; entfernt: (id: string) => void; geaendert: (f: Foto) => void }) {
  const [meldung, setMeldung] = useState("");
  const tun = (f: () => Promise<void>) => f().catch((e: Error) => setMeldung(e.message));
  return (
    <div className="unfertig">
      {foto.stand === "arbeitet" ? (
        <><b>{foto.art === "video" ? "Dein Video wird vorbereitet" : "Dein Foto wird vorbereitet"}</b><p>Gleich können es alle sehen.</p></>
      ) : (
        <>
          <b>Das hat nicht geklappt</b><p>{foto.fehler ?? "Das Vorbereiten hat zu lange gedauert."}</p>
          <button className="textlink" onClick={() => tun(async () => geaendert((await api<{ foto: Foto }>("POST", "/api/medien", { aktion: "nochmal", id: foto.id })).foto))}>Nochmal versuchen</button>
        </>
      )}
      <button className="textlink" onClick={() => tun(async () => { await api("DELETE", "/api/fotos", { id: foto.id }); entfernt(foto.id); })}>Entfernen</button>
      <p className="meldung" role="alert">{meldung}</p>
    </div>
  );
}

export function Gross({ foto, ich, zu, weiter, entfernt, geaendert }: { geaendert: (f: Foto) => void; foto: Foto; ich: Ich | null; zu: () => void; weiter: (d: number) => void; entfernt: (id: string) => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const wisch = useRef<number | null>(null);
  const flaeche = useRef<HTMLDivElement>(null);
  // Herangeholt: Größe des Bildes und der angetippte Punkt (0 bis 1)
  const [nah, setNah] = useState<{ w: number; h: number; x: number; y: number } | null>(null);
  const [frage, setFrage] = useState(false);
  const [aendern, setAendern] = useState(false);
  const kannAendern = !foto.fest && (ich?.orga || ich?.fotos.includes(foto.id));
  const [meldung, setMeldung] = useState("");
  const [laeuft, setLaeuft] = useState(false);
  const schluessel = lesen<Record<string, string>>("meine", {})[foto.id];
  const darf = !foto.fest && (ich?.orga || ich?.fotos.includes(foto.id) || !!schluessel);

  useEffect(() => { ref.current?.showModal(); }, []);
  useEffect(() => { setFrage(false); setAendern(false); setLaeuft(false); setMeldung(""); setNah(null); spur("foto", foto.id); }, [foto.id]);

  useLayoutEffect(() => {
    const f = flaeche.current;
    if (nah && f) f.scrollTo({ left: nah.x * nah.w - f.clientWidth / 2, top: nah.y * nah.h - f.clientHeight / 2, behavior: "instant" });
  }, [nah]);
  const zoomen = (e: React.MouseEvent<HTMLImageElement>) => {
    if (nah) return setNah(null);
    const b = e.currentTarget.getBoundingClientRect();
    setNah({ w: b.width * 2.5, h: b.height * 2.5, x: (e.clientX - b.left) / b.width, y: (e.clientY - b.top) / b.height });
  };

  async function speichern(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const d = new FormData(e.currentTarget);
    setLaeuft(true);
    setMeldung("");
    try {
      geaendert((await api<{ foto: Foto }>("PATCH", "/api/fotos", { id: foto.id, jahr: Number(d.get("jahr")), text: d.get("text") })).foto);
      setAendern(false);
    } catch (x) {
      setMeldung((x as Error).message);
    }
    setLaeuft(false);
  }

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
        if (["INPUT", "SELECT", "VIDEO"].includes((e.target as HTMLElement).tagName)) return;
        if (e.key === "ArrowRight") weiter(1);
        if (e.key === "ArrowLeft") weiter(-1);
      }}
      onTouchStart={(e) => { wisch.current = e.touches.length === 1 && !nah && !(e.target as HTMLElement).closest("video, form") ? e.touches[0].clientX : null; }}
      onTouchEnd={(e) => {
        if (wisch.current === null) return;
        const d = e.changedTouches[0].clientX - wisch.current;
        if (Math.abs(d) > 60) weiter(d < 0 ? 1 : -1);
      }}
    >
      <div ref={flaeche} className={`gross-bild ${nah ? "nah" : ""}`} key={foto.id} onClick={(e) => e.target === e.currentTarget && ref.current?.close()}>
        {foto.video ? <video src={foto.video} poster={foto.url} width={foto.w} height={foto.h} controls autoPlay playsInline /> : /* eslint-disable-next-line @next/next/no-img-element */ <img
          src={foto.url} width={foto.w} height={foto.h} alt={foto.text || `Foto von der Tour ${foto.jahr}`} draggable={false} onClick={zoomen}
          style={nah ? { width: nah.w, height: nah.h } : undefined}
        />}
      </div>
      <button className="rund zu" onClick={() => ref.current?.close()} aria-label="Schließen"><Pfeil d="M6 6l12 12M18 6L6 18" /></button>
      {!nah && (
        <>
          <button className="rund vor" onClick={() => weiter(-1)} aria-label="Vorheriges Foto"><Pfeil d="M15 5l-7 7 7 7" /></button>
          <button className="rund nach" onClick={() => weiter(1)} aria-label="Nächstes Foto"><Pfeil d="M9 5l7 7-7 7" /></button>
          <div className={`gross-text ${foto.video ? "film" : ""}`}>
            <p>{foto.text || (foto.jahr ? `Tour ${foto.jahr}` : "Von früher")}{foto.name && <em>{foto.name}</em>}</p>
            {kannAendern && !frage && !aendern && <button className="knopf leise" onClick={() => setAendern(true)}>Jahr oder Text ändern</button>}
            {aendern && (
              <form className="aendern" onSubmit={speichern}>
                <label>Jahr<select name="jahr" defaultValue={foto.jahr}>{JAHRE.map((a) => <option key={a.jahr} value={a.jahr}>{a.name}</option>)}</select></label>
                <label>Bildtext<input name="text" defaultValue={foto.text} maxLength={120} /></label>
                <button className="knopf" disabled={laeuft}>Speichern</button>
                <button type="button" className="knopf leise" onClick={() => setAendern(false)}>Abbrechen</button>
              </form>
            )}
            {darf && !frage && !aendern && <button className="knopf leise" onClick={() => setFrage(true)}>Löschen</button>}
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
