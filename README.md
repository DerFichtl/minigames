# Mini Games

Kleine Spiele im Browser: eine Regel, ein bis zwei Tasten oder die Maus, 10–60 Sekunden je Runde.
Minimale, aber hochwertige Grafik mit Effekten. Später verbunden über eine Map, Münzen und Level.

## Starten
```
npm ci
npm run dev        # http://localhost:5173/?spiel=stapeln  ·  ?muster = Musterszene
```

## Prüfen
```
npm run typen      # TypeScript
npm test           # Vitest (Regeln, Speicherstand, Kern)
npm run e2e        # Playwright (Spiel startet und endet, keine Fehler)
npm run pruefung   # Stil-Prüfwerkzeug: Code-Regeln, Zufalls-Spieler, Paletten-Pixelprüfung, Kontaktbogen
npm run bilder     # Bilder nach bilder/
```

## Aufbau
- `src/kern/` – gemeinsam für alle Spiele: Bühne 640×360 (Raster 20), Schleife, Eingabe, Palette, Effekte, Ton, Speicherstand, Hülle (Titel/Pause/Ende).
- `src/spiele/<id>/` – je Spiel: `logik.ts` (testbar, ohne Zeichnen), `zeichnen.ts`, `index.ts`.
- `pruefung/` – Prüfwerkzeug und Bilder.
- `alt/` – die alten Spiele von 2020 (jQuery), bleiben zum Vergleich, bis alle neu sind.

## Lizenz
Alter Code CC-BY (siehe `alt/Readme-2020.md`).
