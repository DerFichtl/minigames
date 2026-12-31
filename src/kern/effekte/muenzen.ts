import type { Grafik } from '../buehne';
import { muenze, stern } from '../formen';
import { farbe, PALETTE } from '../palette';
import { easing } from './federn';
import { leuchten } from './leuchten';

/** Größe einer Münze in der Spielwelt (überall gleich) */
export const MUENZE_R = 12;
/** Ziel des Münzflugs: Münz-Zähler oben links unter den Punkten (zeichnet die Hülle) */
export const MUENZ_ZAEHLER = { x: 34, y: 62 };
const FLUG = 0.55;

/**
 * Eine Münze in der Spielwelt: Gold mit Schlitz, dreht sich (Breite pulsiert) und glitzert ab und zu.
 * `zeit` = laufende Zeit (für Drehung und Glitzern), `leuchtet` = Lichtfleck dahinter (Effekte an).
 */
export function spielMuenze(g: Grafik, x: number, y: number, zeit: number, leuchtet = true, r = MUENZE_R): void {
  if (leuchtet) leuchten(g, x, y, r * 2.6, 'gold', 0.5);
  const dreh = 0.4 + 0.6 * Math.abs(Math.cos(zeit * 3.5 + x * 0.013));
  g.save();
  g.translate(x, y);
  g.scale(dreh, 1);
  muenze(g, 0, 0, r, PALETTE.gold, PALETTE.tiefe);
  g.restore();
  // Glitzern: kurzer heller Stern oben rechts, etwa alle 1,6 s
  const t = (zeit * 0.62 + x * 0.0071 + y * 0.0037) % 1;
  if (leuchtet && t < 0.12) {
    const s = Math.sin((t / 0.12) * Math.PI);
    g.fillStyle = farbe('hell', s);
    stern(g, x + r * 0.6, y - r * 0.6, 5 * s + 0.01);
  }
}

interface Flug {
  x: number;
  y: number;
  zeit: number;
}

/** Eingesammelte Münzen fliegen im Bogen zum Zähler; `gelandet` zählt, was angekommen ist. */
export class MuenzFluege {
  private liste: Flug[] = [];
  gelandet = 0;
  constructor(private an = true) {}
  starten(x: number, y: number): void {
    if (!this.an) {
      this.gelandet++;
      return;
    }
    this.liste.push({ x, y, zeit: 0 });
  }
  schritt(dt: number): void {
    for (const f of this.liste) f.zeit += dt;
    const vorher = this.liste.length;
    this.liste = this.liste.filter((f) => f.zeit < FLUG);
    this.gelandet += vorher - this.liste.length;
  }
  zeichnen(g: Grafik): void {
    for (const f of this.liste) {
      const t = easing.reinRaus(Math.min(1, f.zeit / FLUG));
      const x = f.x + (MUENZ_ZAEHLER.x - f.x) * t;
      // Bogen nach oben
      const y = f.y + (MUENZ_ZAEHLER.y - f.y) * t - Math.sin(t * Math.PI) * 50;
      const s = 1 - 0.35 * t;
      leuchten(g, x, y, 26, 'gold', 0.6);
      g.save();
      g.translate(x, y);
      g.scale(s, s);
      muenze(g, 0, 0, MUENZE_R, PALETTE.gold, PALETTE.tiefe);
      g.restore();
    }
  }
}
