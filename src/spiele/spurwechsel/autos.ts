import type { Grafik } from '../../kern/buehne';
import { autoFarbe, type Stimmung, zeichneFigur } from '../../kern/figur';
import { kasten } from '../../kern/formen';
import { PALETTE } from '../../kern/palette';

/**
 * Drei Auto-Entwürfe von oben (Mitte 0,0, fährt nach rechts, etwa 56 × 34), jeweils mit der Spielfigur drin.
 * Große Formen, keine 1-px-Details; die Karosserie hat die Autofarbe aus dem Schrank.
 * Im Spiel: der Go-Kart (Begründung bei `wagen` in zeichnen.ts).
 */
export type AutoFigur = { stimmung?: Stimmung; blinzeln?: number };

/** Kontrastfarbe für Lichter/Streifen auf der Karosserie */
function kontrast(): string {
  return autoFarbe() === PALETTE.hell ? PALETTE.gold : PALETTE.hell;
}

/** A: rundlicher Kleinwagen – runde Karosserie, offenes Dach, Räder halb verdeckt */
export function kleinwagen(g: Grafik, f: AutoFigur = {}): void {
  g.fillStyle = PALETTE.nacht;
  for (const rx of [-20, 8]) {
    kasten(g, rx, -19, 12, 7, 3);
    kasten(g, rx, 12, 12, 7, 3);
  }
  g.fillStyle = autoFarbe();
  kasten(g, -28, -16, 56, 32, 15);
  g.fillStyle = PALETTE.nacht;
  kasten(g, -16, -11, 24, 22, 8);
  zeichneFigur(g, { x: -4, y: 0, groesse: 16, ansicht: 'oben', blick: 1, ...f });
  g.fillStyle = kontrast();
  kasten(g, 20, -12, 6, 6, 3);
  kasten(g, 20, 6, 6, 6, 3);
}

/** B: Go-Kart – schmaler Rahmen, vier freistehende Räder, Frontspoiler, Figur sitzt offen hinten */
export function goKart(g: Grafik, f: AutoFigur = {}): void {
  // Räder (frei, außen)
  g.fillStyle = PALETTE.nacht;
  kasten(g, -24, -20, 14, 9, 3);
  kasten(g, -24, 11, 14, 9, 3);
  kasten(g, 10, -18, 12, 8, 3);
  kasten(g, 10, 10, 12, 8, 3);
  // Achsen
  g.fillStyle = PALETTE.linie;
  g.fillRect(-19, -12, 4, 24);
  g.fillRect(14, -11, 4, 22);
  // Rahmen: schmaler Rumpf, vorn spitz zulaufend, Frontspoiler quer
  g.fillStyle = autoFarbe();
  g.beginPath();
  g.moveTo(-26, -9);
  g.lineTo(14, -7);
  g.lineTo(26, -4);
  g.lineTo(26, 4);
  g.lineTo(14, 7);
  g.lineTo(-26, 9);
  g.closePath();
  g.fill();
  kasten(g, 22, -14, 6, 28, 3);
  // Sitz und Figur
  g.fillStyle = PALETTE.nacht;
  kasten(g, -20, -9, 20, 18, 5);
  zeichneFigur(g, { x: -10, y: 0, groesse: 16, ansicht: 'oben', blick: 1, ...f });
  // Startnummer-Streifen vorn
  g.fillStyle = kontrast();
  kasten(g, 6, -3, 12, 6, 3);
}

/** C: Buggy – kantige Wanne, großer Überrollbügel als Rahmen, dicke Räder */
export function buggy(g: Grafik, f: AutoFigur = {}): void {
  g.fillStyle = PALETTE.nacht;
  for (const rx of [-24, 10]) {
    kasten(g, rx, -21, 15, 10, 3);
    kasten(g, rx, 11, 15, 10, 3);
  }
  g.fillStyle = autoFarbe();
  kasten(g, -26, -13, 52, 26, 6);
  g.fillStyle = PALETTE.nacht;
  kasten(g, -18, -10, 26, 20, 4);
  zeichneFigur(g, { x: -5, y: 0, groesse: 16, ansicht: 'oben', blick: 1, ...f });
  // Überrollbügel: Rahmen um den Sitz
  g.strokeStyle = kontrast();
  g.lineWidth = 4;
  g.beginPath();
  g.roundRect(-20, -12, 30, 24, 5);
  g.stroke();
  g.fillStyle = kontrast();
  kasten(g, 16, -9, 6, 18, 3);
}
