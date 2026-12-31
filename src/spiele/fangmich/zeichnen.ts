import type { Grafik } from '../../kern/buehne';
import { easing, Feder, klemmen, type Effekte } from '../../kern/effekte';
import { kasten, kreis } from '../../kern/formen';
import { farbe, PALETTE } from '../../kern/palette';
import { BLOCK, DAUER, ERSCHEINEN, fangbar, FELD, trifft, type Zustand } from './logik';

/** Was nur fürs Aussehen zählt, getrennt von den Regeln. */
export interface Ansicht {
  /** Stauchen beim Abprallen */
  prall: Feder;
  /** waagrecht (true) oder senkrecht gestaucht */
  prallWaagrecht: boolean;
  /** Fadenkreuz zieht sich beim Drücken zusammen */
  kreuzFeder: Feder;
  /** letzte Orte des Blocks (Schweif) */
  spur: { x: number; y: number }[];
}

export function neueAnsicht(): Ansicht {
  return { prall: new Feder(0, 420, 14), prallWaagrecht: true, kreuzFeder: new Feder(0, 500, 18), spur: [] };
}

export function ansichtSchritt(a: Ansicht, z: Zustand, dt: number): void {
  a.prall.schritt(dt);
  a.kreuzFeder.schritt(dt);
  a.spur.unshift({ x: z.block.x, y: z.block.y });
  if (a.spur.length > 10) a.spur.pop();
}

export function zeichnen(g: Grafik, z: Zustand, a: Ansicht, fx: Effekte): void {
  // Spielfeld: Fläche mit 4-px-Rahmen
  g.fillStyle = PALETTE.linie;
  kasten(g, FELD.l - 4, FELD.o - 4, FELD.r - FELD.l + 8, FELD.u - FELD.o + 8, 10);
  g.fillStyle = PALETTE.tiefe;
  kasten(g, FELD.l, FELD.o, FELD.r - FELD.l, FELD.u - FELD.o, 8);

  // Zeitbalken oben in der Mitte (keine Schrift): wird kürzer, die letzten 5 s in „gefahr“
  const anteil = z.rest / DAUER;
  g.fillStyle = PALETTE.linie;
  kasten(g, 220, 26, 200, 8, 4);
  if (anteil > 0) {
    const knapp = z.rest <= 5;
    g.fillStyle = knapp ? PALETTE.gefahr : PALETTE.hell;
    kasten(g, 220, 26, Math.max(8, 200 * anteil), 8, 4);
  }

  // Schweif (nur wenn fangbar), dann der Block
  const b = z.block;
  const neu = z.alter < ERSCHEINEN;
  if (!neu && fx.an) {
    for (let i = 3; i < a.spur.length; i += 3) {
      const p = a.spur[i];
      const s = BLOCK * (1 - i * 0.05);
      g.fillStyle = farbe('hell', 0.16 - i * 0.012);
      kasten(g, p.x - s / 2, p.y - s / 2, s, s, 4);
    }
  }
  const drauf = fangbar(z) && trifft(z, z.kreuz.x, z.kreuz.y);
  fx.leuchten(g, b.x, b.y, 56, drauf ? 'gold' : 'hell', drauf ? 0.7 : 0.35);
  let sx = 1;
  let sy = 1;
  if (neu) {
    sx = sy = Math.max(0.05, easing.zurueck(klemmen(z.alter / ERSCHEINEN, 0, 1)));
  } else {
    const [q1, q2] = a.prall.quetschung();
    if (a.prallWaagrecht) [sx, sy] = [q2, q1];
    else [sx, sy] = [q1, q2];
  }
  const bb = BLOCK * sx;
  const bh = BLOCK * sy;
  g.fillStyle = drauf ? PALETTE.gold : PALETTE.hell;
  kasten(g, b.x - bb / 2, b.y - bh / 2, bb, bh, 6 * Math.min(1, sx, sy));
  // Kern: kleines Quadrat in „tiefe“, macht die Mitte sichtbar
  g.fillStyle = PALETTE.tiefe;
  const k = 12 * Math.min(sx, sy);
  kasten(g, b.x - k / 2, b.y - k / 2, k, k, 3 * Math.min(1, sx, sy));

  // Erscheinungs-Ring: um die Blockmitte, über dem Block, wächst und verblasst
  const ringZeit = 0.45;
  if (z.alter < ringZeit && fx.an) {
    const t = z.alter / ringZeit;
    g.strokeStyle = farbe('hell', 0.7 * (1 - t));
    g.lineWidth = 4;
    g.beginPath();
    g.arc(b.x, b.y, 30 + 26 * easing.raus(t), 0, Math.PI * 2);
    g.stroke();
  }

  // Fadenkreuz in „spieler“: Ring (4 px) und vier Striche
  kreuzZeichnen(g, z.kreuz.x, z.kreuz.y, 1 - klemmen(a.kreuzFeder.wert, -0.4, 0.4), drauf);
}

function kreuzZeichnen(g: Grafik, x: number, y: number, s: number, drauf: boolean): void {
  const r = 14 * s;
  g.strokeStyle = drauf ? PALETTE.gold : PALETTE.spieler;
  g.lineWidth = 4;
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  g.stroke();
  g.fillStyle = drauf ? PALETTE.gold : PALETTE.spieler;
  const l = 8;
  const a = r + 4;
  g.beginPath();
  g.roundRect(x - 2, y - a - l, 4, l, 2);
  g.roundRect(x - 2, y + a, 4, l, 2);
  g.roundRect(x - a - l, y - 2, l, 4, 2);
  g.roundRect(x + a, y - 2, l, 4, 2);
  g.fill();
  kreis(g, x, y, 3);
}

/** Symbol für Titel-Tafel und Map: Block mit Schweif, Fadenkreuz auf seiner Ecke (etwa 80 × 80) */
export function symbol(g: Grafik): void {
  g.fillStyle = farbe('hell', 0.25);
  kasten(g, -42, 10, 28, 28, 4);
  g.fillStyle = farbe('hell', 0.5);
  kasten(g, -30, -2, 32, 32, 5);
  g.fillStyle = PALETTE.hell;
  kasten(g, -16, -22, 40, 40, 6);
  g.fillStyle = PALETTE.tiefe;
  kasten(g, -2, -8, 12, 12, 3);
  kreuzZeichnen(g, 22, -22, 1, false);
}
