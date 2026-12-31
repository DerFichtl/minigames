import { type Farbe, farbe } from '../palette';
import type { Grafik } from '../buehne';
import type { Zufall } from '../zufall';
import { leuchten } from './leuchten';

export type PartikelForm = 'funke' | 'splitter' | 'staub' | 'konfetti';

interface Teilchen {
  x: number;
  y: number;
  vx: number;
  vy: number;
  leben: number;
  dauer: number;
  groesse: number;
  farbe: Farbe;
  form: PartikelForm;
  schwerkraft: number;
  drehung: number;
  drall: number;
}

export interface Ausstoss {
  anzahl?: number;
  /** Grund-Tempo in px/s */
  tempo?: number;
  /** Richtung in Bogenmaß (Standard: nach oben) und Streuung */
  winkel?: number;
  streuung?: number;
  schwerkraft?: number;
  dauer?: number;
  groesse?: number;
}

const GRENZE = 400;

/** Partikel: Funken, Splitter, Staub, Konfetti. Mit Schwerkraft, Ausblenden und Höchstzahl. */
export class Partikel {
  private liste: Teilchen[] = [];
  constructor(private zufall: Zufall) {}

  get anzahl(): number {
    return this.liste.length;
  }

  ausstossen(x: number, y: number, form: PartikelForm, f: Farbe | Farbe[], o: Ausstoss = {}): void {
    const z = this.zufall;
    const standard = {
      funke: { anzahl: 14, tempo: 260, schwerkraft: 700, dauer: 0.45, groesse: 4 },
      splitter: { anzahl: 12, tempo: 220, schwerkraft: 900, dauer: 0.8, groesse: 8 },
      staub: { anzahl: 8, tempo: 60, schwerkraft: -30, dauer: 0.7, groesse: 8 },
      konfetti: { anzahl: 24, tempo: 280, schwerkraft: 500, dauer: 1.2, groesse: 6 },
    }[form];
    const anzahl = o.anzahl ?? standard.anzahl;
    const winkel = o.winkel ?? -Math.PI / 2;
    const streuung = o.streuung ?? Math.PI;
    for (let i = 0; i < anzahl; i++) {
      if (this.liste.length >= GRENZE) this.liste.shift();
      const w = winkel + (z.zahl() - 0.5) * streuung * 2;
      const v = (o.tempo ?? standard.tempo) * z.bereich(0.45, 1.1);
      const dauer = (o.dauer ?? standard.dauer) * z.bereich(0.7, 1.2);
      this.liste.push({
        x,
        y,
        vx: Math.cos(w) * v,
        vy: Math.sin(w) * v,
        leben: dauer,
        dauer,
        groesse: (o.groesse ?? standard.groesse) * z.bereich(0.8, 1.2),
        farbe: Array.isArray(f) ? z.wahl(f) : f,
        form,
        schwerkraft: o.schwerkraft ?? standard.schwerkraft,
        drehung: z.bereich(0, Math.PI * 2),
        drall: z.bereich(-10, 10),
      });
    }
  }

  schritt(dt: number): void {
    for (const t of this.liste) {
      t.vy += t.schwerkraft * dt;
      t.vx *= 1 - 1.5 * dt;
      t.x += t.vx * dt;
      t.y += t.vy * dt;
      t.drehung += t.drall * dt;
      t.leben -= dt;
    }
    this.liste = this.liste.filter((t) => t.leben > 0);
  }

  zeichnen(g: Grafik, mitLeuchten = true): void {
    for (const t of this.liste) {
      const rest = t.leben / t.dauer;
      const a = Math.min(1, rest * 1.6);
      g.save();
      g.translate(t.x, t.y);
      if (t.form === 'funke') {
        // Funke = kurzer Strich in Flugrichtung, wird kürzer
        const v = Math.hypot(t.vx, t.vy) || 1;
        const l = Math.max(4, Math.min(16, v * 0.04)) * rest + 4;
        g.rotate(Math.atan2(t.vy, t.vx));
        g.fillStyle = farbe(t.farbe, a);
        g.beginPath();
        g.roundRect(-l, -2, l + 2, 4, 2);
        g.fill();
        if (mitLeuchten) leuchten(g, 0, 0, 10, t.farbe, a * 0.3);
      } else if (t.form === 'staub') {
        g.fillStyle = farbe(t.farbe, a * 0.5);
        g.beginPath();
        g.arc(0, 0, t.groesse * (1.4 - rest * 0.6), 0, Math.PI * 2);
        g.fill();
      } else {
        const s = t.groesse * (t.form === 'splitter' ? 0.5 + rest * 0.5 : 1);
        g.rotate(t.drehung);
        if (t.form === 'konfetti') g.scale(1, Math.abs(Math.cos(t.drehung * 1.7)) * 0.8 + 0.2);
        g.fillStyle = farbe(t.farbe, a);
        g.fillRect(-s / 2, -s / 2, s, s);
      }
      g.restore();
    }
  }

  leeren(): void {
    this.liste = [];
  }
}
