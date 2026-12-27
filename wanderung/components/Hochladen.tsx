"use client";
import { useEffect, useRef, useState } from "react";
import { TOUREN, type Foto } from "@/lib/daten";
import { lesen, schreiben, verkleinern } from "@/lib/browser";

type Bild = { nr: number; datei: File; vorschau: string; stand: "wartet" | "laeuft" | "fertig" | "fehler"; fehler?: string };
let zaehler = 0;

export default function Hochladen({ start, zu, fertig }: {
  start: { jahr: number; typ: Foto["typ"] }; zu: () => void; fertig: (f: Foto) => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [bilder, setBilder] = useState<Bild[]>([]);
  const [jahr, setJahr] = useState(start.jahr);
  const [typ, setTyp] = useState(start.typ);
  const [name, setName] = useState("");
  const [text, setText] = useState("");
  const [code, setCode] = useState("");
  const [codeAusLink, setCodeAusLink] = useState(false);
  const [laeuft, setLaeuft] = useState(false);
  const [zieht, setZieht] = useState(false);
  const urls = useRef<string[]>([]);

  useEffect(() => {
    ref.current?.showModal();
    const c = new URLSearchParams(location.search).get("code") || lesen("code", "");
    setCode(c);
    setCodeAusLink(!!c);
    setName(lesen("name", ""));
    const u = urls.current;
    return () => u.forEach((x) => URL.revokeObjectURL(x));
  }, []);

  const dazu = (l: FileList | null) => {
    const neu = [...(l ?? [])].filter((d) => d.type.startsWith("image/") || /\.(heic|heif)$/i.test(d.name)).map((datei) => {
      const vorschau = URL.createObjectURL(datei);
      urls.current.push(vorschau);
      return { nr: ++zaehler, datei, vorschau, stand: "wartet" as const };
    });
    setBilder((b) => [...b, ...neu]);
  };
  const setze = (nr: number, w: Partial<Bild>) => setBilder((b) => b.map((x) => (x.nr === nr ? { ...x, ...w } : x)));
  const offen = bilder.filter((b) => b.stand !== "fertig");
  const alleFertig = bilder.length > 0 && offen.length === 0;

  async function los(e: React.FormEvent) {
    e.preventDefault();
    if (!offen.length || laeuft) return;
    setLaeuft(true);
    schreiben("name", name);
    for (const b of offen) {
      setze(b.nr, { stand: "laeuft", fehler: undefined });
      try {
        const klein = await verkleinern(b.datei, 1800, 0.82);
        const form = new FormData();
        form.set("datei", new File([klein], "foto.jpg", { type: "image/jpeg" }));
        Object.entries({ jahr: String(jahr), typ, name, text, code }).forEach(([k, v]) => form.set(k, v));
        const r = await fetch("/api/fotos", { method: "POST", body: form }).catch(() => {
          throw new Error("Keine Verbindung. Bitte nochmal versuchen.");
        });
        const a = await r.json().catch(() => ({}));
        if (r.status === 401) setCodeAusLink(false);
        if (!r.ok) throw new Error(a.fehler ?? "Das hat nicht geklappt. Bitte nochmal versuchen.");
        schreiben("code", code);
        schreiben("meine", { ...lesen("meine", {}), [a.foto.id]: a.schluessel });
        setze(b.nr, { stand: "fertig" });
        fertig(a.foto);
      } catch (x) {
        setze(b.nr, { stand: "fehler", fehler: (x as Error).message });
      }
    }
    setLaeuft(false);
  }

  const probleme = [...new Set(bilder.map((b) => b.fehler).filter(Boolean))];
  const n = bilder.filter((b) => b.stand === "fertig").length;

  return (
    <dialog ref={ref} className="hochladen" onClose={zu} onCancel={(e) => laeuft && e.preventDefault()} aria-labelledby="hl-titel">
      <form onSubmit={los}>
        <h2 id="hl-titel">{typ === "pass" ? "Pass hochladen" : "Fotos hochladen"}</h2>

        <label
          className={`ablage ${zieht ? "zieht" : ""}`}
          onDragOver={(e) => { e.preventDefault(); setZieht(true); }}
          onDragLeave={() => setZieht(false)}
          onDrop={(e) => { e.preventDefault(); setZieht(false); if (!laeuft) dazu(e.dataTransfer.files); }}
        >
          <input type="file" accept="image/*" multiple disabled={laeuft} onChange={(e) => { dazu(e.target.files); e.target.value = ""; }} />
          {bilder.length ? "Noch mehr auswählen" : "Fotos auswählen"}
        </label>

        {bilder.length > 0 && (
          <ul className="stapel">
            {bilder.map((b, i) => (
              <li key={b.nr} className={b.stand} style={{ "--d": `${((i * 37) % 9) - 4}deg` } as React.CSSProperties}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={b.vorschau} alt={`${b.datei.name}: ${{ wartet: "bereit", laeuft: "wird hochgeladen", fertig: "fertig", fehler: "Fehler" }[b.stand]}`} />
                {b.stand !== "fertig" && !laeuft && (
                  <button type="button" onClick={() => setBilder((x) => x.filter((y) => y.nr !== b.nr))} aria-label={`${b.datei.name} entfernen`}>×</button>
                )}
              </li>
            ))}
          </ul>
        )}

        {!alleFertig && (
          <div className="felder">
            <label>Jahr
              <select value={jahr} onChange={(e) => setJahr(+e.target.value)}>
                {TOUREN.map((t) => <option key={t.jahr} value={t.jahr}>{t.jahr}: {t.ziel}</option>)}
              </select>
            </label>
            <label>Was ist drauf?
              <select value={typ} onChange={(e) => setTyp(e.target.value as Foto["typ"])}>
                <option value="foto">Fotos von der Tour</option>
                <option value="pass">Mein Tourenpass</option>
              </select>
            </label>
            <label>Dein Vorname (freiwillig)<input value={name} maxLength={40} onChange={(e) => setName(e.target.value)} autoComplete="given-name" /></label>
            <label>Bildtext (freiwillig)<input value={text} maxLength={120} onChange={(e) => setText(e.target.value)} /></label>
            {!codeAusLink && <label>Wandercode aus der Gruppe<input value={code} onChange={(e) => setCode(e.target.value)} autoCapitalize="none" autoComplete="off" required /></label>}
          </div>
        )}

        <div role="status">
          {alleFertig && <p className="erfolg">{n === 1 ? "Dein Foto hängt." : `Alle ${n} Fotos hängen.`} Danke!</p>}
          {probleme.map((p) => <p key={p} className="meldung">{p}</p>)}
        </div>
        <div className="knoepfe">
          {!alleFertig && (
            <button className="knopf" disabled={!offen.length || laeuft}>
              {laeuft ? `Lädt hoch (${n} von ${bilder.length})` : offen.length > 1 ? `${offen.length} Fotos hochladen` : "Foto hochladen"}
            </button>
          )}
          <button type="button" className={alleFertig ? "knopf" : "knopf leise"} disabled={laeuft} onClick={() => ref.current?.close()}>{alleFertig ? "Fertig" : "Abbrechen"}</button>
        </div>
      </form>
    </dialog>
  );
}
