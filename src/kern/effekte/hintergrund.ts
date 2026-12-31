import { farbe, PALETTE } from '../palette';
import type { Grafik } from '../buehne';
import { BREITE, HOEHE, RASTER } from '../buehne';

/** Ruhiger Hintergrund: Grundfarbe, Raster in „linie“ (4 px, gedämpft), optional Vignette. */
export function hintergrund(g: Grafik, vignette: boolean, rasterDeckkraft = 0.28): void {
  g.fillStyle = PALETTE.nacht;
  g.fillRect(-40, -40, BREITE + 80, HOEHE + 80);
  g.fillStyle = farbe('linie', rasterDeckkraft);
  g.beginPath();
  // Raster alle 2 Felder (40 px), Linien 4 px, mittig auf den Feldgrenzen
  for (let x = 0; x <= BREITE; x += RASTER * 2) g.rect(x - 2, -40, 4, HOEHE + 80);
  for (let y = 0; y <= HOEHE; y += RASTER * 2) g.rect(-40, y - 2, BREITE + 80, 4);
  g.fill();
  if (vignette) vignetteZeichnen(g);
}

/** Vignette: Ränder sanft in die Grundfarbe ausblenden (bleibt in der Palette). */
export function vignetteZeichnen(g: Grafik): void {
  const v = g.createRadialGradient(BREITE / 2, HOEHE / 2, HOEHE * 0.35, BREITE / 2, HOEHE / 2, BREITE * 0.62);
  v.addColorStop(0, farbe('nacht', 0));
  v.addColorStop(1, farbe('nacht', 0.85));
  g.fillStyle = v;
  g.fillRect(-40, -40, BREITE + 80, HOEHE + 80);
}
