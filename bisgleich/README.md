# Bisgleich (Arbeitstitel)

Designentwurf für eine Heimweg-App für Frauen. Statische Seite ohne Build, liegt in `site/`.
Lokal ansehen: `python3 -m http.server -d site 8123`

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

- Marke und Domain für den Namen
- Impressum und Datenschutzerklärung, danach `noindex` entfernen
- Interviews mit Frauen, bevor die App gebaut wird
- Zuverlässigkeit: Hintergrund-Ortung und Alarme trotz Stummschaltung auf iOS und Android
