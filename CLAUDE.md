# Regeln für Claude in diesem Repo

- Verbindliches Konzept (Stil, Palette, Raster, Schnittstelle, Speicherstand): `privat/minigames/KONZEPT.md` im Workspace-Repo DerFichtl/workspace. Abweichungen nur mit Begründung und im Bericht nennen.
- Arbeit nur auf Branches `claude/neuaufbau` (gemeinsam) bzw. `claude/neuaufbau-<thema>`, nie direkt auf `master`. Kein Pull Request ohne Auftrag.
- Vor jedem Push: `npm run typen && npm test && npm run pruefung` grün (0 Befunde), `npm run e2e -- --trace off` für betroffene Spiele.
- Farben nur aus `src/kern/palette.ts`, Zufall nur über den Kontext (kein `Math.random`), keine Schrift in der Spielwelt, keine eigenen Tastatur-Ereignisse in Spielen.
- Neues Spiel = Ordner `src/spiele/<id>/` nach dem Muster von `stapeln`, in `src/spiele/index.ts` eintragen, Bilder vorher/nachher nach `bilder/`.
- Playwright nutzt das vorinstallierte Chromium (nicht neu installieren).
