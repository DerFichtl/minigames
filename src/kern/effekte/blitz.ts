import { type Farbe, farbe } from '../palette';
import type { Grafik } from '../buehne';
import { BREITE, HOEHE } from '../buehne';
import { easing } from './federn';

interface Welle {
  x: number;
  y: number;
  radius: number;
  zeit: number;
  dauer: number;
  farbe: Farbe;
}

/** Kurzer Aufhell-Blitz über die ganze Bühne und Ring-Wellen bei Treffern. */
export class BlitzUndWelle {
  private blitzZeit = 0;
  private blitzDauer = 0.12;
  private blitzFarbe: Farbe = 'hell';
  private blitzStaerke = 0;
  private wellen: Welle[] = [];

  blitz(f: Farbe = 'hell', staerke = 0.25, dauer = 0.12): void {
    this.blitzFarbe = f;
    this.blitzStaerke = staerke;
    this.blitzDauer = dauer;
    this.blitzZeit = dauer;
  }

  welle(x: number, y: number, f: Farbe, radius = 60, dauer = 0.45): void {
    this.wellen.push({ x, y, radius, zeit: 0, dauer, farbe: f });
    if (this.wellen.length > 24) this.wellen.shift();
  }

  schritt(dt: number): void {
    this.blitzZeit = Math.max(0, this.blitzZeit - dt);
    for (const w of this.wellen) w.zeit += dt;
    this.wellen = this.wellen.filter((w) => w.zeit < w.dauer);
  }

  zeichnenWellen(g: Grafik): void {
    for (const w of this.wellen) {
      const t = w.zeit / w.dauer;
      const r = 8 + (w.radius - 8) * easing.raus(t);
      g.strokeStyle = farbe(w.farbe, (1 - t) * 0.9);
      g.lineWidth = Math.max(4, 10 * (1 - t));
      g.beginPath();
      g.arc(w.x, w.y, r, 0, Math.PI * 2);
      g.stroke();
    }
  }

  zeichnenBlitz(g: Grafik): void {
    if (this.blitzZeit <= 0) return;
    g.save();
    g.globalCompositeOperation = 'lighter';
    g.fillStyle = farbe(this.blitzFarbe, this.blitzStaerke * (this.blitzZeit / this.blitzDauer));
    g.fillRect(-40, -40, BREITE + 80, HOEHE + 80);
    g.restore();
  }
}
