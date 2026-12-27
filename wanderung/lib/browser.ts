import type { PointerEvent } from "react";

export function lesen<T>(name: string, sonst: T): T {
  try {
    return JSON.parse(localStorage.getItem(`wanderung.${name}`) ?? "null") ?? sonst;
  } catch {
    return sonst;
  }
}
export function schreiben(name: string, wert: unknown) {
  try {
    localStorage.setItem(`wanderung.${name}`, JSON.stringify(wert));
    return true;
  } catch {
    return false;
  }
}

/** Kippt ein Element räumlich zum Zeiger. Mit touch: true auch zum Finger. */
export function neigen(e: PointerEvent<HTMLElement>, touch = false) {
  const el = e.currentTarget;
  const ende = e.type === "pointerleave" || e.type === "pointerup" || e.type === "pointercancel";
  if (ende || (e.pointerType !== "mouse" && !touch)) {
    el.style.removeProperty("--rx");
    el.style.removeProperty("--ry");
    return;
  }
  const b = el.getBoundingClientRect();
  el.style.setProperty("--ry", `${((e.clientX - b.left) / b.width - 0.5) * (touch ? 44 : 22)}deg`);
  el.style.setProperty("--rx", `${(0.5 - (e.clientY - b.top) / b.height) * 18}deg`);
}

/** Verkleinert im Browser. Dabei fallen auch GPS-Daten aus dem Foto weg. */
export async function verkleinern(datei: File, max: number, qualitaet: number): Promise<Blob> {
  const url = URL.createObjectURL(datei);
  try {
    const bild = new Image();
    bild.src = url;
    await bild.decode();
    const s = Math.min(1, max / Math.max(bild.naturalWidth, bild.naturalHeight));
    const c = document.createElement("canvas");
    c.width = Math.round(bild.naturalWidth * s);
    c.height = Math.round(bild.naturalHeight * s);
    c.getContext("2d")!.drawImage(bild, 0, 0, c.width, c.height);
    const blob = await new Promise<Blob | null>((ok) => c.toBlob(ok, "image/jpeg", qualitaet));
    if (!blob) throw new Error();
    return blob;
  } catch {
    throw new Error("Dieses Format kann dein Browser nicht lesen. Speichere das Foto als JPG und versuch es nochmal.");
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Anfrage an die eigene Seite. Wirft immer eine Meldung, die man anzeigen kann. */
export async function api<T>(methode: string, pfad: string, daten?: unknown): Promise<T> {
  const r = await fetch(pfad, {
    method: methode, ...(daten ? { headers: { "content-type": "application/json" }, body: JSON.stringify(daten) } : {}),
  }).catch(() => { throw new Error("Keine Verbindung. Bitte nochmal versuchen."); });
  const a = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(a.fehler ?? "Das hat nicht geklappt. Bitte nochmal versuchen."), { feld: a.feld, status: r.status });
  return a;
}

const ENDUNG = /\.(jpe?g|png|webp|gif|avif|bmp|heic|heif|tiff?|jxl|jp2|psd|dng|cr2|cr3|nef|arw|orf|rw2|raf|pef|srw|mov|mp4|m4v|3gp|3g2|avi|mkv|webm|wmv|asf|mpe?g|mts|m2ts|ts|flv|ogv|mxf|vob)$/i;
export const istMedium = (d: File) => /^(image|video)\//.test(d.type) || ENDUNG.test(d.name);
export const istVideo = (d: File) => d.type.startsWith("video/") || d.type === "image/gif"
  || /\.(gif|mov|mp4|m4v|3gp|3g2|avi|mkv|webm|wmv|asf|mpe?g|mts|m2ts|ts|flv|ogv|mxf|vob)$/i.test(d.name);

/** Aufnahmedatum aus der Datei oder dem Dateinamen. Ohne sicheren Hinweis null. */
export async function aufgenommen(d: File): Promise<Date | null> {
  const gut = (x: Date) => (x.getFullYear() >= 1995 && +x < Date.now() + 86400_000 ? x : null);
  const teile = [d.slice(0, 400_000)];
  if (istVideo(d) && d.size > 400_000) teile.push(d.slice(Math.max(400_000, d.size - 3_000_000)));
  for (const t of teile) {
    const b = new Uint8Array(await t.arrayBuffer());
    const s = new TextDecoder("latin1").decode(b);
    const m = s.match(/((?:19|20)\d\d)[:-]([01]\d)[:-]([0-3]\d)[ T][0-2]\d:[0-5]\d/);
    const x = m && gut(new Date(+m[1], +m[2] - 1, +m[3], 12));
    if (x) return x;
    const i = s.indexOf("mvhd"); // MP4 und MOV: Sekunden seit 1904
    if (i > 0 && i + 16 < b.length) {
      const v = new DataView(b.buffer, i + 4);
      const sek = v.getUint8(0) === 1 ? Number(v.getBigUint64(4)) : v.getUint32(4);
      const y = gut(new Date((sek - 2082844800) * 1000));
      if (y) return y;
    }
  }
  const n = d.name.match(/(?<!\d)((?:19|20)\d\d)[-_.]?([01]\d)[-_.]?([0-3]\d)(?!\d)/);
  return n && +n[2] >= 1 && +n[2] <= 12 && +n[3] >= 1 && +n[3] <= 31 ? gut(new Date(+n[1], +n[2] - 1, +n[3], 12)) : null;
}

/** Das größte Vorschaubild aus einer Kamera-Rohdatei (DNG, CR2, NEF, ARW ...) */
async function eingebettet(d: File): Promise<File | null> {
  if (d.size > 150_000_000) return null;
  const b = new Uint8Array(await d.arrayBuffer());
  let best: [number, number] = [0, 0], start = -1;
  for (let i = 0; i < b.length - 2; i++) {
    if (b[i] !== 0xff) continue;
    if (b[i + 1] === 0xd8 && b[i + 2] === 0xff && start < 0) start = i;
    else if (b[i + 1] === 0xd9 && start >= 0) {
      if (i - start > best[1] - best[0]) best = [start, i + 2];
      start = -1;
    }
  }
  return best[1] - best[0] > 60_000 ? new File([b.slice(...best)], "bild.jpg", { type: "image/jpeg" }) : null;
}

/** Macht aus einem Foto ein handliches JPEG. null: Der Browser kann es nicht, der Server muss ran. */
export async function fotoVorbereiten(d: File): Promise<Blob | null> {
  const klein = (x: File) => verkleinern(x, 1800, 0.82).catch(() => null);
  const direkt = await klein(d);
  if (direkt) return direkt;
  const kopf = new TextDecoder("latin1").decode(await d.slice(4, 32).arrayBuffer());
  if (/^ftyp.*(heic|heix|hevc|heim|heis|mif1|msf1)/.test(kopf)) {
    const { heicTo } = await import("heic-to");
    const jpg = await heicTo({ blob: d, type: "image/jpeg", quality: 0.9 }).catch(() => null);
    return jpg && klein(new File([jpg], "bild.jpg", { type: "image/jpeg" }));
  }
  const roh = await eingebettet(d);
  return roh && klein(roh);
}
