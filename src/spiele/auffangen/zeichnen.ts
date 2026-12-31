import type { Grafik } from '../../kern/buehne';
import { easing, Feder, MUENZE_R, spielMuenze, type Effekte } from '../../kern/effekte';
import { kasten, kreis } from '../../kern/formen';
import { farbe, PALETTE } from '../../kern/palette';
import { BALKEN_B, BALKEN_H, BALKEN_Y, BODEN_Y, KUGEL_R, START_Y, type Zustand } from './logik';

/** Was nur fürs Aussehen zählt, getrennt von den Regeln. */
export interface Ansicht {
  /** Balken federt beim Fangen */
  feder: Feder;
  /** Neigung beim Fahren (folgt der Geschwindigkeit) */
  neigung: number;
  letztesX: number;
}

export function neueAnsicht(): Ansicht {
  return { feder: new Feder(0, 460, 14), neigung: 0, letztesX: 320 };
}

export function ansichtSchritt(a: Ansicht, z: Zustand, dt: number): void {
  a.feder.schritt(dt);
  const v = (z.balkenX - a.letztesX) / dt;
  a.letztesX = z.balkenX;
  a.neigung += (Math.max(-1, Math.min(1, v / 900)) * 0.08 - a.neigung) * (1 - Math.pow(0.001, dt));
}

function kugel(g: Grafik, x: number, y: number, gold: boolean, s = 1, zeit = 0): void {
  // goldene Kugeln sind Münzen (sehen aus wie überall, zählen für die Währung)
  if (gold) spielMuenze(g, x, y, zeit, false, MUENZE_R * s);
  else {
    g.fillStyle = PALETTE.gut;
    kreis(g, x, y, KUGEL_R * s);
    g.fillStyle = farbe('hell', 0.8);
    kreis(g, x - 4 * s, y - 4 * s, 4 * s);
  }
}

export function zeichnen(g: Grafik, z: Zustand, a: Ansicht, fx: Effekte): void {
  // Boden
  g.fillStyle = PALETTE.tiefe;
  g.fillRect(-40, BODEN_Y, 720, 80);
  g.fillStyle = PALETTE.linie;
  g.fillRect(-40, BODEN_Y, 720, 4);

  // Kugeln mit Leuchten und kurzer Spur
  for (const k of z.kugeln) {
    const s = easing.zurueck(k.alter);
    if (fx.an && k.alter >= 1) {
      g.fillStyle = farbe(k.gold ? 'gold' : 'gut', 0.2);
      kasten(g, k.x - 5, k.y - KUGEL_R - k.tempo * 0.1, 10, k.tempo * 0.1, 5);
    }
    fx.leuchten(g, k.x, k.y, 36, k.gold ? 'gold' : 'gut', 0.55);
    kugel(g, k.x, k.y, k.gold, s, k.y / 120);
  }

  // Schatten der untersten Kugel auf dem Boden: zeigt, wo sie landet
  const unterste = [...z.kugeln].sort((p, q) => q.y - p.y)[0];
  if (unterste) {
    const t = Math.min(1, (unterste.y - START_Y) / (BALKEN_Y - START_Y));
    g.fillStyle = farbe('linie', 0.4 + 0.6 * t);
    kasten(g, unterste.x - 12, BODEN_Y + 8, 24, 6, 3);
  }

  // Balken (Fänger): Grundfläche „spieler“ mit zwei Rändern
  const [qb, qh] = a.feder.quetschung();
  const b = BALKEN_B * qb;
  const h = BALKEN_H * qh;
  g.save();
  g.translate(z.balkenX, BALKEN_Y + BALKEN_H);
  g.rotate(a.neigung);
  fx.leuchten(g, 0, -h / 2, 70, 'spieler', 0.5);
  g.fillStyle = PALETTE.spieler;
  kasten(g, -b / 2, -h, b, h, 6);
  kasten(g, -b / 2, -h - 12, 8, 16, 4);
  kasten(g, b / 2 - 8, -h - 12, 8, 16, 4);
  g.fillStyle = PALETTE.tiefe;
  kasten(g, -b / 2 + 8, -h + 6, b - 16, 4, 2);
  g.restore();
}

/** Symbol für Titel-Tafel und Map: Balken mit Rändern, darüber eine grüne und eine goldene Kugel (etwa 80 × 80) */
export function symbol(g: Grafik): void {
  kugel(g, -14, -26, false, 1);
  kugel(g, 20, -4, true, 1);
  g.fillStyle = PALETTE.spieler;
  kasten(g, -40, 22, 80, 14, 5);
  kasten(g, -40, 12, 8, 16, 4);
  kasten(g, 32, 12, 8, 16, 4);
}
