# Kassa oder Privat?

Eine humorvolle Kliniksimulation im Browser (TypeScript, PixiJS, Vite).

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

## Veröffentlichen (Docker)

    npm run release

Vorher einmalig die Adresse der Registry in `.env` eintragen: `KASSA_REGISTRY=registry.example.com`. Die Datei wird nicht eingecheckt.

Das baut das Image `kassa-oder-privat` (nginx mit den fertigen Dateien) und lädt es mit der Version
aus `package.json` und als `latest` in die lokale Registry. Für eine neue Version vorher `version` in `package.json` erhöhen.

Zum Starten `docker-compose.yml` in Portainer als Stack einfügen und die Variablen `KASSA_REGISTRY` (Adresse der Registry)
und `KASSA_HOST` (Domain des Spiels) setzen. Traefik übernimmt HTTPS. Netzwerk, Entrypoints,
Cert-Resolver und Image-Version lassen sich als Umgebungsvariablen setzen, siehe Kommentar oben in der Datei.
