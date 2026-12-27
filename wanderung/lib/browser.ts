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
