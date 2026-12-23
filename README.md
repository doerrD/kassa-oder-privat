# Kassa oder Privat?

**[▶ Jetzt im Browser spielen](https://doerrd.github.io/kassa-oder-privat/)** (gratis, ohne Anmeldung, am besten am Computer)

![Eine volle Klinik während eines Ministerbesuchs](docs/klinik.png)

Du leitest eine Klinik im österreichischen Gesundheitssystem. Heile Leiden wie Montagitis, Tabellenblick und Bissverlust,
verhandle mit der Allgemeinen Zuschusskassa und entscheide, wer zuerst drankommt. Zufällig, natürlich.

- **Kassa oder Wahlarzt:** Wer zahlt was, wer wartet wie lange, und wessen Zähne bleiben im Mund?
- **Bewilligungen, Kontingente, Prüfbesuche:** Der Antrag war mit blauem Kugelschreiber zu blau ausgefüllt.
- **Politik:** Nach jedem Quartal wird gewählt, und ab und zu kommt das Ministerium, um Räume zu eröffnen, die längst in Betrieb sind.
- **Kampagne** mit sechs Häusern, von der Kurambulanz Bad Hustenbrunn bis ins Ministerium für Gesundheit und Wartung.

Spielstände bleiben im Browser und lassen sich als Datei sichern. Personen, Parteien und Kassen sind frei erfunden.
Ähnlichkeiten mit dem echten Gesundheitssystem sind bedauerlich.

## Entwicklung

TypeScript, PixiJS und Vite. Alle Grafiken und Geräusche entstehen im Code.

    npm install
    npm run dev      # Entwicklung
    npm test         # Simulation und Balancing
    npm run build    # nach dist/

## Aufbau

- `src/sim/`: reine Spiellogik ohne Browser-Abhängigkeiten, zehn Schritte pro Spielsekunde
  - `content.ts`: Räume, Krankheiten, Macken, Durchsagen, Preise und Balancing
  - `campaign.ts`: Kliniken der Kampagne mit Zielen, Besonderheiten und abweichenden Werten
  - `reforms.ts`: Reformen, die pro Quartal gewählt werden, und welche Spielwerte sie ändern
  - `grid.ts`: Raster, Wände, Wegfindung
  - `simulation.ts`: Patienten, Personal, Warteschlangen, Verlegungen und Todesfälle, Geld, Müll und Hausmeister
- `src/render/`: isometrische Darstellung, alle Figuren und Möbel werden im Code gezeichnet
  - `people.ts` Figuren, `scenery.ts` Möbel, Gebäude und Umgebung, `walls.ts` Raumwände, Böden und Wandschmuck, `props.ts` Müll, Mülleimer, Geister und Fahrzeuge
- `src/audio/`: Geräusche und Wartezimmermusik, vollständig im Browser erzeugt
- `src/save.ts`: Spielstände im Browser und als Datei. Neue Zustände der Simulation gehören in `PLAIN_FIELDS`
- `src/ui/`: Menüs als HTML über dem Spielfeld

## Steuerung

Ziehen oder WASD/Pfeiltasten verschiebt die Ansicht, das Mausrad zoomt. Ein Klick auf Figuren oder Räume zeigt Details.
Leertaste pausiert, M schaltet den Ton aus und ein, Esc oder Rechtsklick bricht das Bauen ab.

## Veröffentlichen (GitHub Pages)

    npm version patch -m "Version %s"     # oder minor: erhöht die Version, committet und setzt den Tag
    git push --follow-tags

Jeder Tag `v…` startet `.github/workflows/pages.yml`: testen, bauen, veröffentlichen.

## Veröffentlichen (Docker)

    npm run release

Vorher einmalig die Adresse der Registry in `.env` eintragen: `KASSA_REGISTRY=registry.example.com`. Die Datei wird nicht eingecheckt.

Das baut das Image `kassa-oder-privat` (nginx mit den fertigen Dateien) und lädt es mit der Version
aus `package.json` und als `latest` in die lokale Registry. Für eine neue Version vorher `version` in `package.json` erhöhen.

Zum Starten `docker-compose.yml` in Portainer als Stack einfügen und die Variablen `KASSA_REGISTRY` (Adresse der Registry)
und `KASSA_HOST` (Domain des Spiels) setzen. Traefik übernimmt HTTPS. Netzwerk, Entrypoints,
Cert-Resolver und Image-Version lassen sich als Umgebungsvariablen setzen, siehe Kommentar oben in der Datei.

## Lizenz

[MIT](LICENSE)
