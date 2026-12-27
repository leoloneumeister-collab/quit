# Weihnachtswanderung

Fotoseite für die jährliche Weihnachtswanderung rund um Bamberg. Next.js, three.js, Vercel Blob.

- `lib/daten.ts`: Touren und Startfotos. Neues Jahr = neue Zeile in `TOUREN` ganz oben.
- `components/Wald.tsx`: der 3D-Wald. `components/Tourenpass.tsx`: der digitale Pass (liegt nur im Browser).
- Hochgeladene Fotos liegen in Vercel Blob. Name und Bildtext stecken im Dateinamen, es gibt keine Datenbank.
- Die Startfotos zeigen Personen und sind deshalb nicht im Repo. Nach dem Klonen: `npm run bilder -- https://<adresse>`

Umgebungsvariablen: `BLOB_READ_WRITE_TOKEN`, `WANDER_CODE` (hochladen, steckt im Link als `?code=`),
`STEMPEL_CODE` (Tour bestätigen), `ADMIN_CODE` (fremde Fotos löschen).

Veröffentlichen: `npx vercel deploy --prod`
