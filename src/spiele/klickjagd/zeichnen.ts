import type { Grafik } from '../../kern/buehne';
import { easing, Feder, klemmen, type Effekte } from '../../kern/effekte';
import { kasten, kreis } from '../../kern/formen';
import { farbe, PALETTE } from '../../kern/palette';
import { FELD, feldMitte, rest, SCHNELL_ANTEIL, type Zustand } from './logik';

/** größter Radius eines Ziels */
export const ZIEL_R = 30;

/** Was nur fürs Aussehen zählt, getrennt von den Regeln. */
export interface Ansicht {
  /** je Feld: seitliches Wackeln (falsches Feld) und Aufleuchten (Treffer/Fehler) */
  wackeln: Feder[];
  leuchten: { farbe: 'gut' | 'gold' | 'gefahr'; zeit: number }[];
  /** Auswahlrahmen gleitet weich zum gewählten Feld */
  rahmen: { x: number; y: number };
}

export function neueAnsicht(): Ansicht {
  const m = feldMitte(4);
  return {
    wackeln: Array.from({ length: 9 }, () => new Feder(0, 600, 14)),
    leuchten: Array.from({ length: 9 }, () => ({ farbe: 'gut' as const, zeit: 0 })),
    rahmen: { ...m },
  };
}

export function ansichtSchritt(a: Ansicht, z: Zustand, dt: number): void {
  for (const w of a.wackeln) w.schritt(dt);
  for (const l of a.leuchten) l.zeit = Math.max(0, l.zeit - dt);
  const m = feldMitte(z.auswahl);
  const k = 1 - Math.pow(1e-9, dt);
  a.rahmen.x += (m.x - a.rahmen.x) * k;
  a.rahmen.y += (m.y - a.rahmen.y) * k;
}

function feld(g: Grafik, x: number, y: number, rand: string): void {
  g.fillStyle = rand;
  kasten(g, x - FELD / 2, y - FELD / 2, FELD, FELD, 8);
  g.fillStyle = PALETTE.tiefe;
  kasten(g, x - FELD / 2 + 4, y - FELD / 2 + 4, FELD - 8, FELD - 8, 6);
}

export function zeichnen(g: Grafik, z: Zustand, a: Ansicht, fx: Effekte): void {
  // neun Felder: Fläche „tiefe“ mit 4-px-Rahmen; leuchtet kurz nach Treffer (gut/gold) oder Fehler (gefahr)
  for (let f = 0; f < 9; f++) {
    const m = feldMitte(f);
    const x = m.x + a.wackeln[f].wert * 6;
    const l = a.leuchten[f];
    if (l.zeit > 0) {
      fx.leuchten(g, x, m.y, 70, l.farbe, Math.min(1, l.zeit * 2));
      feld(g, x, m.y, PALETTE[l.farbe]);
    } else feld(g, x, m.y, PALETTE.linie);
    // Sockel: hier tauchen Ziele auf
    if (z.ziel?.feld !== f) {
      g.fillStyle = PALETTE.linie;
      kreis(g, x, m.y, 6);
    }
  }

  // Ziel: Kreis in „gut“, schrumpft mit der Zeit; der Ring zeigt die volle Größe (gold, solange es „schnell“ zählt)
  if (z.ziel) {
    const m = feldMitte(z.ziel.feld);
    const x = m.x + a.wackeln[z.ziel.feld].wert * 6;
    const t = rest(z);
    const auf = easing.zurueck(klemmen(z.ziel.alter / 0.12, 0, 1));
    const schnell = z.ziel.alter <= z.ziel.leben * SCHNELL_ANTEIL;
    g.strokeStyle = schnell ? farbe('gold', 0.9) : PALETTE.linie;
    g.lineWidth = 4;
    g.beginPath();
    g.arc(x, m.y, ZIEL_R * auf, 0, Math.PI * 2);
    g.stroke();
    const r = Math.max(0, (ZIEL_R - 6) * t * auf);
    if (r > 0.5) {
      fx.leuchten(g, x, m.y, 30 + r * 1.5, 'gut', 0.4 + 0.4 * t);
      g.fillStyle = t < 0.3 ? PALETTE.gefahr : PALETTE.gut;
      kreis(g, x, m.y, r);
    }
  }

  // Auswahlrahmen in „spieler“ (Maus darüber, Pfeile, Ziffer)
  const rx = a.rahmen.x;
  const ry = a.rahmen.y;
  const h = FELD / 2 + 8;
  g.strokeStyle = PALETTE.spieler;
  g.lineWidth = 4;
  g.beginPath();
  g.roundRect(rx - h, ry - h, h * 2, h * 2, 12);
  g.stroke();
}

/** Symbol für Titel-Tafel und Map: 3×3-Felder, in einem das schrumpfende Ziel, Rahmen darum (etwa 80 × 80) */
export function symbol(g: Grafik): void {
  for (let i = 0; i < 9; i++) {
    const x = -26 + (i % 3) * 26;
    const y = -26 + Math.floor(i / 3) * 26;
    g.fillStyle = PALETTE.linie;
    kasten(g, x - 10, y - 10, 20, 20, 4);
  }
  g.fillStyle = PALETTE.tiefe;
  kasten(g, 16, -36, 20, 20, 4);
  g.strokeStyle = PALETTE.gold;
  g.lineWidth = 4;
  g.beginPath();
  g.arc(26, -26, 16, 0, Math.PI * 2);
  g.stroke();
  g.fillStyle = PALETTE.gut;
  kreis(g, 26, -26, 9);
  g.strokeStyle = PALETTE.spieler;
  g.beginPath();
  g.roundRect(-40, 10, 28, 28, 6);
  g.stroke();
}
