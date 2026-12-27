"use client";
import { useEffect, useRef, useState } from "react";
import { JAHRE, MAX_MB, jahrText, type Foto } from "@/lib/daten";
import { api, aufgenommen, fotoVorbereiten, istMedium, istVideo } from "@/lib/browser";

type Stueck = {
  nr: number; datei: File; vorschau: string; video: boolean; jahr: number; erkannt: boolean;
  stand: "wartet" | "laeuft" | "fertig" | "fehler"; prozent?: number; fehler?: string;
};
let zaehler = 0;

/** Die Wanderung ist nach Weihnachten: Dezember zählt zum Jahr, Anfang Januar noch zum Vorjahr. */
function tourJahr(d: Date | null) {
  if (!d || (d.getMonth() > 0 && d.getMonth() < 11)) return null;
  const j = d.getMonth() === 0 ? d.getFullYear() - 1 : d.getFullYear();
  return JAHRE.some((a) => a.jahr === j) ? j : null;
}

const JahrWahl = ({ wert, setze, name }: { wert: number; setze: (j: number) => void; name?: string }) => (
  <select value={wert} onChange={(e) => setze(+e.target.value)} aria-label={name}>
    {JAHRE.map((a) => <option key={a.jahr} value={a.jahr}>{a.name}</option>)}
  </select>
);

export default function Hochladen({ start, zu, fertig }: {
  start: { jahr: number; typ: Foto["typ"] }; zu: () => void; fertig: (f: Foto) => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [liste, setListe] = useState<Stueck[]>([]);
  const [jahr, setJahr] = useState(start.jahr);
  const [typ, setTyp] = useState(start.typ);
  const [text, setText] = useState("");
  const [laeuft, setLaeuft] = useState(false);
  const [zieht, setZieht] = useState(false);
  const [hinweis, setHinweis] = useState("");
  const [handy, setHandy] = useState(true);
  const urls = useRef<string[]>([]);

  useEffect(() => {
    ref.current?.showModal();
    setHandy(matchMedia("(pointer: coarse)").matches);
    const u = urls.current;
    return () => u.forEach((x) => URL.revokeObjectURL(x));
  }, []);

  const setze = (nr: number, w: Partial<Stueck>) => setListe((b) => b.map((x) => (x.nr === nr ? { ...x, ...w } : x)));

  const dazu = (l: FileList | null) => {
    const alle = [...(l ?? [])];
    const gut = alle.filter((d) => istMedium(d) && d.size <= MAX_MB * 1024 * 1024);
    const gross = alle.filter((d) => istMedium(d) && d.size > MAX_MB * 1024 * 1024), fremd = alle.filter((d) => !istMedium(d));
    setHinweis([
      gross.length && `Zu groß (über ${MAX_MB} MB): ${gross.map((d) => d.name).join(", ")}`,
      fremd.length && `Kein Foto oder Video: ${fremd.map((d) => d.name).join(", ")}`,
    ].filter(Boolean).join(". "));
    const neu = gut.map((datei): Stueck => {
      const vorschau = URL.createObjectURL(datei);
      urls.current.push(vorschau);
      return { nr: ++zaehler, datei, vorschau, video: istVideo(datei), jahr, erkannt: false, stand: "wartet" };
    });
    setListe((b) => [...b, ...neu]);
    neu.forEach((s) => aufgenommen(s.datei).then((d) => {
      const j = tourJahr(d);
      if (j !== null) setze(s.nr, { jahr: j, erkannt: true });
    }).catch(() => {}));
  };
  const offen = liste.filter((b) => b.stand !== "fertig");
  const alleFertig = liste.length > 0 && offen.length === 0;

  async function direkt(s: Stueck): Promise<Foto> {
    const { upload } = await import("@vercel/blob/client");
    const blob = await upload(`roh/${crypto.randomUUID()}`, s.datei, {
      access: "public", handleUploadUrl: "/api/medien/marke", contentType: "application/octet-stream", multipart: s.datei.size > 20_000_000,
      onUploadProgress: (p) => setze(s.nr, { prozent: Math.round(p.percentage) }),
    }).catch((e) => {
      console.error(e);
      throw new Error("Die Datei kam nicht an. Bitte prüf deine Verbindung und versuch es nochmal.");
    });
    return (await api<{ foto: Foto }>("POST", "/api/medien", { url: blob.url, art: s.video ? "video" : "bild", jahr: s.jahr, typ, text })).foto;
  }
  async function klein(s: Stueck, jpg: Blob): Promise<Foto> {
    const form = new FormData();
    form.set("datei", new File([jpg], "foto.jpg", { type: "image/jpeg" }));
    Object.entries({ jahr: String(s.jahr), typ, text }).forEach(([k, v]) => form.set(k, v));
    const r = await fetch("/api/fotos", { method: "POST", body: form }).catch(() => { throw new Error("Keine Verbindung. Bitte nochmal versuchen."); });
    const a = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(a.fehler ?? "Das hat nicht geklappt. Bitte nochmal versuchen.");
    return a.foto;
  }

  async function los(e: React.FormEvent) {
    e.preventDefault();
    if (!offen.length || laeuft) return;
    setLaeuft(true);
    // Große Videos dauern: Das Handy soll dabei nicht einschlafen
    const wach = await navigator.wakeLock?.request("screen").catch(() => null);
    for (const s of offen) {
      setze(s.nr, { stand: "laeuft", fehler: undefined, prozent: undefined });
      try {
        const jpg = s.video ? null : await fotoVorbereiten(s.datei);
        const f = jpg ? await klein(s, jpg) : await direkt(s);
        setze(s.nr, { stand: "fertig" });
        fertig(f);
      } catch (x) {
        setze(s.nr, { stand: "fehler", fehler: (x as Error).message });
      }
    }
    await wach?.release().catch(() => {});
    setLaeuft(false);
  }

  const n = liste.filter((b) => b.stand === "fertig").length;
  const videos = liste.some((s) => s.video);
  const was = (k: number) => (!videos ? (k === 1 ? "Foto" : `${k} Fotos`) : liste.every((s) => s.video) ? (k === 1 ? "Video" : `${k} Videos`) : `${k} Dateien`);

  return (
    <dialog ref={ref} className="hochladen" onClose={zu} onCancel={(e) => laeuft && e.preventDefault()} aria-labelledby="hl-titel">
      <form onSubmit={los}>
        <h2 id="hl-titel">{typ === "pass" ? "Pass hochladen" : "Hochladen"}</h2>

        {!alleFertig && (
          <label
            className={`ablage ${zieht ? "zieht" : ""}`}
            onDragOver={(e) => { e.preventDefault(); setZieht(true); }}
            onDragLeave={() => setZieht(false)}
            onDrop={(e) => { e.preventDefault(); setZieht(false); if (!laeuft) dazu(e.dataTransfer.files); }}
          >
            <input type="file" accept={handy ? "image/*,video/*" : undefined} multiple disabled={laeuft} onChange={(e) => { dazu(e.target.files); e.target.value = ""; }} />
            {liste.length ? "Noch mehr auswählen" : typ === "pass" ? "Foto auswählen" : "Fotos und Videos auswählen"}
          </label>
        )}
        {hinweis && <p className="meldung" role="alert">{hinweis}</p>}

        {liste.length > 0 && (
          <ul className="stapel">
            {liste.map((s) => (
              <li key={s.nr} className={s.stand}>
                <Vorschau s={s} />
                <div>
                  {s.stand === "wartet" || (s.stand === "fehler" && !laeuft) ? (
                    <>
                      <JahrWahl wert={s.jahr} setze={(j) => setze(s.nr, { jahr: j, erkannt: false })} name={`Jahr für ${s.datei.name}`} />
                      <small>{s.erkannt ? "Jahr aus der Aufnahme erkannt" : s.datei.name}</small>
                    </>
                  ) : (
                    <b>{jahrText(s.jahr)}: {s.stand === "fertig" ? (s.video ? "angekommen" : "hängt") : s.prozent === undefined ? "wird vorbereitet" : s.prozent >= 100 ? "gleich fertig" : `${s.prozent} %`}</b>
                  )}
                  {s.stand === "laeuft" && <i className="fortschritt"><u style={{ width: `${s.prozent ?? 4}%` }} /></i>}
                  {s.fehler && <small className="meldung">{s.fehler}</small>}
                </div>
                {s.stand !== "fertig" && !laeuft && (
                  <button type="button" onClick={() => setListe((x) => x.filter((y) => y.nr !== s.nr))} aria-label={`${s.datei.name} entfernen`}>×</button>
                )}
              </li>
            ))}
          </ul>
        )}

        {!alleFertig && (
          <div className="felder">
            {liste.length !== 1 && (
              <label>{liste.length ? "Jahr für alle" : "Jahr"}
                <JahrWahl wert={jahr} setze={(j) => { setJahr(j); setListe((l) => l.map((s) => (s.stand === "fertig" ? s : { ...s, jahr: j, erkannt: false }))); }} />
              </label>
            )}
            <label>Was ist drauf?
              <select value={typ} onChange={(e) => setTyp(e.target.value as Foto["typ"])}>
                <option value="foto">Bilder von der Tour</option>
                <option value="pass">Mein Tourenpass</option>
              </select>
            </label>
            <label>Bildtext (freiwillig)<input value={text} maxLength={120} onChange={(e) => setText(e.target.value)} /></label>
          </div>
        )}

        <div role="status">
          {alleFertig && <p className="erfolg">{videos ? "Alles angekommen. Danke!" : n === 1 ? "Dein Foto hängt. Danke!" : `Alle ${n} Fotos hängen. Danke!`}</p>}
          {alleFertig && videos && <p>Videos brauchen noch ein paar Minuten, bis sie alle sehen können. Du kannst die Seite ruhig schließen.</p>}
          {laeuft && <p>Lass die Seite offen, bis alles hochgeladen ist.</p>}
        </div>
        <div className="knoepfe">
          {!alleFertig && (
            <button className="knopf" disabled={!offen.length || laeuft}>
              {laeuft ? `Lädt hoch (${n} von ${liste.length})` : `${was(offen.length || 1)} hochladen`}
            </button>
          )}
          <button type="button" className={alleFertig ? "knopf" : "knopf leise"} disabled={laeuft} onClick={() => ref.current?.close()}>{alleFertig ? "Fertig" : "Abbrechen"}</button>
        </div>
      </form>
    </dialog>
  );
}

function Vorschau({ s }: { s: Stueck }) {
  const [leer, setLeer] = useState(false);
  if (leer) return <span className="ohne">{s.datei.name.split(".").pop()?.toUpperCase().slice(0, 5)}</span>;
  if (s.video && s.datei.type !== "image/gif") return <video src={`${s.vorschau}#t=0.1`} muted playsInline preload="metadata" onError={() => setLeer(true)} aria-label={s.datei.name} />;
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={s.vorschau} alt={s.datei.name} onError={() => setLeer(true)} />;
}
