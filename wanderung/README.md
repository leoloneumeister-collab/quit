# Rauhnacht Wandern

Fotoseite für die jährliche Rauhnacht-Wanderung rund um Bamberg. Next.js, three.js, Vercel Blob.

- `lib/daten.ts`: Touren und Startfotos. Neues Jahr = neue Zeile in `TOUREN` ganz oben.
- `components/Wald.tsx`: der 3D-Wald. `components/Stationen.ts`: die Orte am Weg, an denen Fotos auftauchen. `components/Zauber.ts`: Raben, Schnee, Sternbild, Himmelslaternen. `components/Orga.tsx`: Stempeln durch die Organisation.
- Konten, Sitzungen, Stempel und Fotoliste liegen in Postgres (Neon, Frankfurt), Bilddateien in Vercel Blob.
- `db/schema.sql` wird von `db/migrate.mjs` vor jedem Build eingespielt (mehrfach ausführbar).
- Die Startfotos zeigen Personen und sind deshalb nicht im Repo. Nach dem Klonen: `npm run bilder -- https://<adresse>`

Umgebungsvariablen: `DATABASE_URL`, `BLOB_READ_WRITE_TOKEN`, `WANDER_CODE` (Konto anlegen, steckt im Link als `?code=`),
`ADMIN_CODE` (schaltet ein Konto für die Organisation frei), `CHEF_CODE` (schaltet `/admin` frei).

Zählung: `lib/spur.ts` (Browser), `app/api/spur` (Server), Auswertung unter `/admin`. Ohne Cookies, die IP wird nur mit täglich gelöschtem Salz gehasht.

Veröffentlichen: `npx vercel deploy --prod`

## Fotos und Videos

- Fotos wandelt der Browser in ein kleines JPEG um (auch HEIC und Kamera-Rohdateien). Was er nicht lesen kann und alle Videos gehen direkt in den Speicher unter `roh/`, höchstens 1000 MB pro Datei.
- `app/api/medien` macht daraus mit ffmpeg (`lib/umwandeln.ts`) ein MP4 mit Vorschaubild, löscht die Rohdatei und entfernt Standortdaten. Bis dahin sieht den Beitrag nur, wer ihn hochgeladen hat.
- Das Jahr wird aus dem Aufnahmedatum vorgeschlagen und lässt sich vor und nach dem Hochladen ändern. Jahre ohne Eintrag in `TOUREN` hängen unter "Früher".
