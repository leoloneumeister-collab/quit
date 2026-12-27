export type Foto = {
  id: string;
  url: string;
  jahr: number;
  name: string;
  text: string;
  typ: "foto" | "pass";
  w: number;
  h: number;
  fest?: boolean;
  /** Bei Videos ist `url` das Vorschaubild */
  video?: string | null;
  dauer?: number | null;
  art?: "bild" | "video";
  stand?: "fertig" | "arbeitet" | "fehler";
  fehler?: string | null;
};

// Neue Tour? Einfach eine Zeile ergänzen.
export const TOUREN = [
  { jahr: 2026, ziel: "Hochsteig, Lippe, Friesen" },
  { jahr: 2025, ziel: "Eulenstein" },
  { jahr: 2024, ziel: "Ludwag" },
  { jahr: 2023, ziel: "Leidingshofer Tal" },
  { jahr: 2022, ziel: "Trockental" },
];

/** Jahr unbekannt */
export const FRUEHER = 0;
/** Die Schilder in der Galerie. Unter "Früher" hängt alles, wozu oben keine Tour steht. */
export const ALBEN = [...TOUREN, { jahr: FRUEHER, ziel: "Ältere Touren" }];
export const album = (j: number) => (TOUREN.some((t) => t.jahr === j) ? j : FRUEHER);
const ERSTE = TOUREN[TOUREN.length - 1].jahr, AB = 1990;
/** Alles, was man beim Hochladen als Jahr angeben kann */
export const JAHRE = [
  ...TOUREN.map((t) => ({ jahr: t.jahr as number, name: `${t.jahr}: ${t.ziel}` })),
  ...Array.from({ length: ERSTE - AB }, (_, i) => ({ jahr: ERSTE - 1 - i, name: String(ERSTE - 1 - i) })),
  { jahr: FRUEHER, name: "Jahr unbekannt" },
];
export const jahrText = (j: number) => (j === FRUEHER ? "Früher" : String(j));
export const albumText = (a: { jahr: number; ziel: string }) => (a.jahr === FRUEHER ? a.ziel : `${a.jahr}: ${a.ziel}`);
/** Größte Datei beim Hochladen */
export const MAX_MB = 1000;

// Reihenfolge = Reihenfolge am Weg im 3D-Wald. weg: false zeigt das Bild nur in der Galerie.
// Wie ein Bild am Weg gezeigt wird, steht in components/Stationen.ts (eine Bauart pro Datei).
export const START = [
  { datei: "turm", text: "Nebel über den Feldern", w: 1659, h: 2212 },
  { datei: "fels", text: "Rein in den Wald, am Fels vorbei", w: 1659, h: 2212 },
  { datei: "regenjacke", text: "Regen? Kapuze hoch und weiter", w: 1080, h: 1920 },
  { datei: "pause", text: "Pause auf der Treppe", w: 1659, h: 2212 },
  { datei: "spalt", text: "Blick durch den Felsspalt", w: 1659, h: 2212 },
  { datei: "ausblick", text: "Oben hängt der Nebel im Tal", w: 1659, h: 2212 },
  { datei: "figur", text: "Wer winkt denn da?", w: 1200, h: 1600 },
  { datei: "laub", text: "Quer durchs nasse Laub", w: 1659, h: 2212 },
  { datei: "fackeln", text: "Es wird dunkel. Fackeln an!", w: 1659, h: 2212 },
  { datei: "fackelkreis", text: "Und im Feuerschein nach Hause", w: 1659, h: 2212, weg: false },
  { datei: "oben", text: "Oben angekommen", w: 1659, h: 2212, weg: false },
  { datei: "bank", text: "Pause, die Zweite", w: 1659, h: 2212, weg: false },
  { datei: "stufe", text: "Pause, die Dritte", w: 1659, h: 2212, weg: false },
];

export const WEG = START.filter((s) => s.weg !== false);

export const STARTFOTOS: Foto[] = [
  ...START.map((s) => ({
    id: s.datei, url: `/bilder/${s.datei}.webp`, jahr: 2026, name: "", text: s.text,
    typ: "foto" as const, w: s.w, h: s.h, fest: true,
  })),
  {
    id: "tourenpass", url: "/bilder/tourenpass.webp", jahr: 2026, name: "", text: "Fünf Touren, fünf Stempel",
    typ: "pass", w: 1600, h: 1140, fest: true,
  },
];

export type Ich = {
  name: string;
  email: string;
  orga: boolean;
  chef: boolean;
  bild: string;
  seit: string;
  stempel: { jahr: number; ok: boolean; neu: boolean }[];
  fotos: string[];
};

export type Mitglied = { id: string; name: string; email: string; orga: boolean; stempel: { jahr: number; ok: boolean }[] };
