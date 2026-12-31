import type { Grafik } from '../../kern/buehne';
import { easing, Feder, klemmen, type Effekte } from '../../kern/effekte';
import { dreieck, kasten, kreis } from '../../kern/formen';
import { PALETTE } from '../../kern/palette';
import { FELD, feldMitte, type Form, rest, VORLAGE, type Zustand } from './logik';

/** Was nur fürs Aussehen zählt, getrennt von den Regeln. */
export interface Ansicht {
  /** Vorlage springt beim Erscheinen auf */
  vorlage: Feder;
  wackeln: Feder[];
  rahmen: { x: number; y: number };
}

export function neueAnsicht(): Ansicht {
  return {
    vorlage: new Feder(0, 500, 18),
    wackeln: Array.from({ length: 4 }, () => new Feder(0, 600, 14)),
    rahmen: { ...feldMitte(0) },
  };
}

export function ansichtSchritt(a: Ansicht, z: Zustand, dt: number): void {
  a.vorlage.schritt(dt);
  for (const w of a.wackeln) w.schritt(dt);
  const m = feldMitte(z.auswahl);
  const k = 1 - Math.pow(1e-9, dt);
  a.rahmen.x += (m.x - a.rahmen.x) * k;
  a.rahmen.y += (m.y - a.rahmen.y) * k;
}

/** eine Form, zentriert, „r“ = halbe Größe */
export function form(g: Grafik, f: Form, x: number, y: number, r: number): void {
  if (r <= 0.5) return;
  if (f === 'kreis') kreis(g, x, y, r);
  else if (f === 'quadrat') kasten(g, x - r * 0.88, y - r * 0.88, r * 1.76, r * 1.76, 4);
  else dreieck(g, x, y + r * 0.12, r * 1.12);
}

function tafel(g: Grafik, x: number, y: number, b: number, h: number, rand: string): void {
  g.fillStyle = rand;
  kasten(g, x - b / 2, y - h / 2, b, h, 8);
  g.fillStyle = PALETTE.tiefe;
  kasten(g, x - b / 2 + 4, y - h / 2 + 4, b - 8, h - 8, 6);
}

export function zeichnen(g: Grafik, z: Zustand, a: Ansicht, fx: Effekte): void {
  const auf = z.aufgabe;

  // Vorlage oben: große Form in der gesuchten Farbe
  tafel(g, VORLAGE.x, VORLAGE.y, 140, 140, PALETTE.linie);
  if (auf) {
    const s = klemmen(1 + a.vorlage.wert * 0.02, 0.2, 1.4);
    fx.leuchten(g, VORLAGE.x, VORLAGE.y, 90, auf.farbe, 0.6);
    g.fillStyle = PALETTE[auf.farbe];
    form(g, auf.form, VORLAGE.x, VORLAGE.y, 44 * s);
  }

  // Zeitbalken unter der Vorlage
  const t = rest(z);
  g.fillStyle = PALETTE.linie;
  kasten(g, 220, 196, 200, 8, 4);
  if (t > 0.02) {
    g.fillStyle = t < 0.3 ? PALETTE.gefahr : PALETTE.hell;
    kasten(g, 220, 196, 200 * t, 8, 4);
  }

  // vier Kreise unten in den vier Farben
  for (let i = 0; i < 4; i++) {
    const m = feldMitte(i);
    const x = m.x + a.wackeln[i].wert * 6;
    let rand: string = PALETTE.linie;
    if (z.phase === 'zeigen' && auf) {
      if (i === auf.richtig) {
        fx.leuchten(g, x, m.y, 70, 'gut', 0.8);
        rand = PALETTE.gut;
      } else if (i === z.gewaehlt) rand = PALETTE.gefahr;
    }
    tafel(g, x, m.y, FELD, FELD, rand);
    if (auf) {
      // nach der Antwort: die anderen Kreise schrumpfen, der richtige bleibt groß
      const klein = z.phase === 'zeigen' && i !== auf.richtig ? 1 - 0.4 * easing.raus(klemmen(z.phaseZeit / 0.15, 0, 1)) : 1;
      const auf0 = z.phase === 'zeigen' ? 1 : easing.raus(klemmen(auf.alter / 0.12, 0, 1));
      g.fillStyle = PALETTE[auf.farben[i]];
      kreis(g, x, m.y, 26 * auf0 * klein);
    } else {
      g.fillStyle = PALETTE.linie;
      kreis(g, x, m.y, 6);
    }
  }

  // Auswahlrahmen in „spieler“
  if (z.phase === 'aufgabe') {
    const h = FELD / 2 + 8;
    g.strokeStyle = PALETTE.spieler;
    g.lineWidth = 4;
    g.beginPath();
    g.roundRect(a.rahmen.x - h, a.rahmen.y - h, h * 2, h * 2, 12);
    g.stroke();
  }
}

/** Symbol für Titel-Tafel und Map: goldenes Quadrat über vier Farbkreisen, der goldene größer (etwa 80 × 80) */
export function symbol(g: Grafik): void {
  g.fillStyle = PALETTE.gold;
  form(g, 'quadrat', 0, -16, 22);
  const farben = ['spieler', 'gold', 'gefahr', 'gut'] as const;
  farben.forEach((f, i) => {
    g.fillStyle = PALETTE[f];
    kreis(g, -30 + i * 20, 28, f === 'gold' ? 10 : 7);
  });
}
