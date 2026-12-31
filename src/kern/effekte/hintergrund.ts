import { farbe, PALETTE } from '../palette';
import type { Grafik } from '../buehne';
import { BREITE, HOEHE } from '../buehne';

/** Ruhiger Hintergrund: Grundfarbe, optional Vignette. Kein Raster (Nutzer 31.12.2026: „braucht man gar nicht“). */
export function hintergrund(g: Grafik, vignette: boolean): void {
  g.fillStyle = PALETTE.nacht;
  g.fillRect(-40, -40, BREITE + 80, HOEHE + 80);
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
