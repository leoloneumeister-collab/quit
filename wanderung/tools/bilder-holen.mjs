// Lädt die nicht eingecheckten Startfotos von der laufenden Website.
import { mkdir, writeFile, readFile } from "node:fs/promises";
const basis = process.argv[2]?.replace(/\/$/, "");
if (!basis) throw new Error("Aufruf: npm run bilder -- https://<adresse>");
const quelle = await readFile(new URL("../lib/daten.ts", import.meta.url), "utf8");
const namen = [...quelle.matchAll(/datei: "(\w+)"/g)].map((m) => m[1]);
const ziel = new URL("../public/bilder/", import.meta.url);
await mkdir(new URL("klein/", ziel), { recursive: true });
const dateien = [...namen.flatMap((n) => [`${n}.webp`, `klein/${n}.webp`]), "tourenpass.webp", "pass-leer.webp"];
for (const d of new Set(dateien)) {
  const r = await fetch(`${basis}/bilder/${d}`);
  if (!r.ok) throw new Error(`${d}: ${r.status}`);
  await writeFile(new URL(d, ziel), Buffer.from(await r.arrayBuffer()));
  console.log(d);
}
