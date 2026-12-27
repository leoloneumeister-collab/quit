/**
 * Zählt anonym, was auf der Seite genutzt wird. Auf dem Gerät wird nichts gespeichert:
 * Die Kennung lebt nur, solange die Seite offen ist.
 */
export type Art = "galerie" | "pass" | "foto" | "hochladen" | "konto" | "fehler";

let id = "";
let sekunden = 0, station = 0, fps = 0, ohne3d = false, gesendet = "";
let liste: { art: Art; wert: string }[] = [];
const einmal = new Set<string>();

export function spur(art: Art, wert = "") {
  const k = art + wert;
  if (!id || einmal.has(k) || einmal.size > 150) return;
  einmal.add(k);
  liste.push({ art, wert: wert.slice(0, 200) });
}
export const spurStation = (n: number) => { station = Math.max(station, n); };
export const spurBilder = (n: number) => { fps = Math.round(fps ? fps * 0.7 + n * 0.3 : n); };
export const spurOhne3d = () => { ohne3d = true; };

function senden() {
  const stand = `${sekunden}|${station}|${fps}`;
  if (!liste.length && stand === gesendet) return;
  const daten = JSON.stringify({ id, sekunden, station, fps, ohne3d, herkunft: document.referrer, ereignisse: liste.slice(0, 40) });
  if (!navigator.sendBeacon("/api/spur", new Blob([daten], { type: "application/json" }))) return;
  liste = liste.slice(40);
  gesendet = stand;
}

/** Startet die Zählung und gibt eine Funktion zum Beenden zurück. */
export function spurStarten() {
  const nav = navigator as Navigator & { globalPrivacyControl?: boolean };
  if (nav.globalPrivacyControl || nav.doNotTrack === "1" || !crypto.randomUUID) return () => {};
  id ||= crypto.randomUUID();
  const takt = setInterval(() => {
    if (document.hidden) return;
    sekunden++;
    if (sekunden === 2 || sekunden % 20 === 0) senden();
  }, 1000);
  const weg = () => { if (document.hidden) senden(); };
  const fehler = (e: ErrorEvent) => spur("fehler", e.message);
  const abgelehnt = (e: PromiseRejectionEvent) => spur("fehler", String(e.reason?.message ?? e.reason));
  document.addEventListener("visibilitychange", weg);
  addEventListener("pagehide", senden);
  addEventListener("error", fehler);
  addEventListener("unhandledrejection", abgelehnt);
  const warten = new Map<Element, ReturnType<typeof setTimeout>>();
  const io = new IntersectionObserver((e) => e.forEach((x) => {
    clearTimeout(warten.get(x.target));
    if (x.isIntersecting) warten.set(x.target, setTimeout(() => spur(x.target.id === "pass" ? "pass" : "galerie"), 1200));
  }), { rootMargin: "-40% 0px" });
  for (const n of ["fotos", "pass"]) { const el = document.getElementById(n); if (el) io.observe(el); }
  return () => {
    clearInterval(takt);
    io.disconnect();
    warten.forEach((t) => clearTimeout(t));
    document.removeEventListener("visibilitychange", weg);
    removeEventListener("pagehide", senden);
    removeEventListener("error", fehler);
    removeEventListener("unhandledrejection", abgelehnt);
  };
}
