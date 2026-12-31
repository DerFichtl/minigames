import { type Farbe, farbe } from '../palette';
import type { Grafik } from '../buehne';
import { easing } from './federn';
import { leuchten } from './leuchten';
import { stern, plus, minus } from '../formen';

export type PopupArt = 'plus' | 'stern' | 'minus';

interface Popup {
  x: number;
  y: number;
  art: PopupArt;
  farbe: Farbe;
  zeit: number;
}

const DAUER = 0.8;

/**
 * Punkte-Popups als Symbol (Plus, Stern, Minus) statt Ziffern: In der Spielwelt gibt es keine Schrift (Konzept 3).
 * Springt auf, steigt 30 px und verblasst.
 */
export class Popups {
  private liste: Popup[] = [];
  zeigen(x: number, y: number, art: PopupArt, f: Farbe): void {
    this.liste.push({ x, y, art, farbe: f, zeit: 0 });
    if (this.liste.length > 16) this.liste.shift();
  }
  schritt(dt: number): void {
    for (const p of this.liste) p.zeit += dt;
    this.liste = this.liste.filter((p) => p.zeit < DAUER);
  }
  zeichnen(g: Grafik): void {
    for (const p of this.liste) {
      const t = p.zeit / DAUER;
      const s = t < 0.25 ? easing.zurueck(t / 0.25) : 1;
      const a = t < 0.6 ? 1 : 1 - (t - 0.6) / 0.4;
      const y = p.y - 30 * easing.raus(t);
      leuchten(g, p.x, y, 24, p.farbe, a * 0.4);
      g.save();
      g.translate(p.x, y);
      g.scale(s, s);
      g.fillStyle = farbe(p.farbe, a);
      if (p.art === 'stern') stern(g, 0, 0, 12);
      else if (p.art === 'plus') plus(g, 0, 0, 10);
      else minus(g, 0, 0, 10);
      g.restore();
    }
  }
}
