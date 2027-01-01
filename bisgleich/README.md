# Bisgleich (Arbeitstitel)

Heimweg-App für Frauen, läuft im Browser. Konto anlegen, Ausweis zeigen, bestätigt werden,
Standort per Link teilen.

| Pfad | Zweck |
| --- | --- |
| `public/index.html` | Startseite |
| `public/app.*` | Konto, Ausweis, Weg starten |
| `public/mit.*` | Seite für die Begleitung, ohne Konto |
| `public/admin.*` | Ausweise prüfen, unter `/admin` |
| `api/index.js` | Gesamte Schnittstelle, legt die Tabellen selbst an |
| `dev/` | Lokaler Server und Test des kompletten Ablaufs |

Umgebungsvariablen: `DATABASE_URL` (Postgres), `DATA_KEY` (64 Hex-Zeichen, verschlüsselt Ausweise und
Links, nie ändern), `ADMIN_PASSWORD` (mindestens 16 Zeichen), `CRON_SECRET`.

Lokal: `npm install`, Variablen setzen, `npm run dev`, in einem zweiten Terminal `npm test`.

## Bekannte Grenzen

- Der Browser sendet keinen Standort, wenn das Handy gesperrt ist. Dafür braucht es eine native App.
- Die Begleitung wird nur gewarnt, solange ihre Seite offen ist. Es gibt keine Push-Nachricht.
- E-Mail-Adressen werden nicht geprüft und Passwörter lassen sich nicht zurücksetzen (kein Mailversand).

## Wettbewerb (Stand Dezember 2026)

| Anbieter | Was er macht | Lücke oder Lehre |
| --- | --- | --- |
| [WayGuard (AXA)](https://wayguard.de/) | Begleitung per App, über 425.000 registrierte Nutzer:innen | Laut Anbieter am 18.12.2022 eingestellt |
| [KommGutHeim](https://www.arrivesafe.app/) | Live-Standort, Link ohne App, Alarm; Anruf und SMS nur mit Plus | Direktester Konkurrent, speichert Wege zwei Wochen |
| [Eve](https://apps.apple.com/de/app/id6449166444) | Heimweg und sichere Orte in Stuttgart | Nur iPhone, 12 Bewertungen, letztes Update Oktober 2025 |
| [Apple Wegbegleitung](https://support.apple.com/de-de/guide/personal-safety/ips56b5bc469/web) | Kostenlos im iPhone eingebaut | Beide Seiten brauchen ein iPhone, 15 Minuten Reaktionszeit |
| Heimwegtelefon | Ehrenamtliche am Telefon | Knapp 5.000 Anrufe 2025 laut taz, nicht rund um die Uhr |

SafeNow und Life360 sind weitere Anbieter, aber noch nicht im Detail geprüft.

## These

Standort teilen ist gelöst. Offen ist, ob wirklich jemand reagiert. Darum: Zusage vor dem Start,
Alarm, der bis zur nächsten Person weiterläuft, und Bedienung unter Stress.

## Vor einem echten Start klären

- Impressum und Betreiber in `public/datenschutz.html`, Rechtsprüfung zum Umgang mit Ausweisen
- Marke und Domain für den Namen, danach `noindex` entfernen
- Kartendienst mit Vertrag statt der freien OpenStreetMap-Server
