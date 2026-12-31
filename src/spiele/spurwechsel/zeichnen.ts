import type { Grafik } from '../../kern/buehne';
import { Feder, klemmen, spielMuenze, type Effekte } from '../../kern/effekte';
import { kasten, muenze } from '../../kern/formen';
import { type Stimmung, FigurBewegung, zeichneFigur } from '../../kern/figur';
import { PALETTE } from '../../kern/palette';
import {
  SPERRE_B,
  SPERRE_H,
  SPUR_H,
  SPUR_Y,
  STRASSE_OBEN,
  STRASSE_UNTEN,
  WAGEN_B,
  WAGEN_H,
  WAGEN_X,
  ZIEL_ABSTAND,
  type Zustand,
} from './logik';

/** Was nur fürs Aussehen zählt, getrennt von den Regeln. */
export interface Ansicht {
  feder: Feder;
  zeit: number;
  /** gemeinsame Spielfigur im Auto */
  figur: FigurBewegung;
}

export function neueAnsicht(): Ansicht {
  return { feder: new Feder(0, 360, 14), zeit: 0, figur: new FigurBewegung() };
}

export function ansichtSchritt(a: Ansicht, dt: number): void {
  a.feder.schritt(dt);
  a.figur.schritt(dt);
  a.zeit += dt;
}

/** Wagen von oben, Mitte (0, 0), fährt nach rechts: offenes helles Auto, die Spielfigur sitzt drin */
export function wagen(g: Grafik, figur?: { stimmung?: Stimmung; blinzeln?: number }): void {
  g.fillStyle = PALETTE.nacht;
  for (const rx of [-18, 6]) {
    kasten(g, rx, -WAGEN_H / 2 - 4, 12, 8, 3);
    kasten(g, rx, WAGEN_H / 2 - 4, 12, 8, 3);
  }
  g.fillStyle = PALETTE.hell;
  kasten(g, -WAGEN_B / 2, -WAGEN_H / 2, WAGEN_B, WAGEN_H, 8);
  // offener Innenraum, etwas hinter der Mitte
  g.fillStyle = PALETTE.nacht;
  kasten(g, -16, -11, 24, 22, 6);
  zeichneFigur(g, { x: -4, y: 0, groesse: 16, ansicht: 'oben', blick: 1, ...figur });
}

function sperre(g: Grafik, x: number, y: number): void {
  g.fillStyle = PALETTE.gefahr;
  kasten(g, x, y - SPERRE_H / 2, SPERRE_B, SPERRE_H, 4);
  g.fillStyle = PALETTE.hell;
  kasten(g, x + 6, y - 14, SPERRE_B - 12, 6, 3);
  kasten(g, x + 6, y + 8, SPERRE_B - 12, 6, 3);
}

export function zeichnen(g: Grafik, z: Zustand, a: Ansicht, fx: Effekte): void {
  const s = z.strecke;

  // Straße mit Rand und Spurstrichen
  g.fillStyle = PALETTE.tiefe;
  g.fillRect(-40, STRASSE_OBEN, 720, STRASSE_UNTEN - STRASSE_OBEN);
  g.fillStyle = PALETTE.linie;
  g.fillRect(-40, STRASSE_OBEN - 4, 720, 4);
  g.fillRect(-40, STRASSE_UNTEN, 720, 4);
  const strich = 70;
  for (let i = Math.floor(s / strich) - 1; i < s / strich + 11; i++) {
    const sx = i * strich - s;
    for (let k = 1; k < SPUR_Y.length; k++) kasten(g, sx, SPUR_Y[k] - SPUR_H / 2 - 2, 34, 4, 2);
  }
  // Pfosten am Rand (zeigen das Tempo)
  for (let i = Math.floor(s / 120) - 1; i < s / 120 + 7; i++) {
    const px = i * 120 - s;
    kasten(g, px, STRASSE_OBEN - 24, 10, 10, 3);
    kasten(g, px + 60, STRASSE_UNTEN + 14, 10, 10, 3);
  }

  // Ziellinie: Schachbrett quer über die Straße
  const zx = z.laenge - ZIEL_ABSTAND / 2 - s;
  if (zx < 700 && zx > -40) {
    for (let y = STRASSE_OBEN; y < STRASSE_UNTEN; y += 10) {
      for (let k = 0; k < 2; k++) {
        g.fillStyle = (y / 10 + k) % 2 === 0 ? PALETTE.hell : PALETTE.nacht;
        g.fillRect(zx + k * 10, y, 10, 10);
      }
    }
  }

  // Reihen: Sperren und Münzen
  for (const r of z.reihen) {
    const rx = r.x - s;
    if (rx > 700 || rx < -60) continue;
    r.belegt.forEach((b, i) => {
      if (!b) return;
      fx.leuchten(g, rx + SPERRE_B / 2, SPUR_Y[i], 40, 'gefahr', 0.35);
      sperre(g, rx, SPUR_Y[i]);
    });
    if (r.muenze !== null && !r.muenzeGeholt) spielMuenze(g, rx + SPERRE_B / 2, SPUR_Y[r.muenze], a.zeit, fx.an);
  }

  // Wagen: neigt sich beim Spurwechsel, halb durchsichtig solange geschützt
  const d = SPUR_Y[z.spur] - z.y;
  const neigung = klemmen(d / SPUR_H, -1, 1) * 0.35;
  const [qb, qh] = a.feder.quetschung();
  if (z.schutz <= 0) fx.leuchten(g, WAGEN_X, z.y, 50, 'spieler', 0.5);
  g.save();
  g.translate(WAGEN_X, z.y);
  g.rotate(neigung);
  g.scale(qb, qh);
  if (z.schutz > 0) g.globalAlpha = 0.5;
  wagen(g, { stimmung: a.figur.stimmung(), blinzeln: a.figur.werte().blinzeln });
  g.restore();

  // Strecke oben in der Mitte
  const anteil = klemmen(z.strecke / (z.laenge - ZIEL_ABSTAND / 2 - WAGEN_X), 0, 1);
  g.fillStyle = PALETTE.linie;
  kasten(g, 200, 26, 240, 8, 4);
  g.fillStyle = PALETTE.spieler;
  kasten(g, 200, 26, Math.max(8, 240 * anteil), 8, 4);
  g.fillStyle = PALETTE.gut;
  kasten(g, 446, 22, 16, 16, 4);
}

/** Symbol für Titel-Tafel und Map: drei Spuren, Wagen weicht einer Sperre aus, Münze (etwa 80 × 80) */
export function symbol(g: Grafik): void {
  g.fillStyle = PALETTE.linie;
  kasten(g, -44, -14, 20, 4, 2);
  kasten(g, -10, -14, 20, 4, 2);
  kasten(g, 24, -14, 20, 4, 2);
  kasten(g, -44, 12, 20, 4, 2);
  kasten(g, -10, 12, 20, 4, 2);
  kasten(g, 24, 12, 20, 4, 2);
  g.fillStyle = PALETTE.gefahr;
  kasten(g, 20, -6, 16, 28, 4);
  muenze(g, 28, -32, 9, PALETTE.gold, PALETTE.tiefe);
  g.save();
  g.translate(-14, -30);
  g.rotate(-0.25);
  g.scale(0.6, 0.6);
  wagen(g);
  g.restore();
}
