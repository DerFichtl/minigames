import type { Grafik } from '../../kern/buehne';
import { Feder, type Effekte } from '../../kern/effekte';
import { kasten, kreis } from '../../kern/formen';
import { PALETTE } from '../../kern/palette';
import {
  BLOCK_B,
  BLOCK_H,
  BODEN_Y,
  HAKEN_X,
  haengendY,
  kameraZiel,
  restWarten,
  WAGEN_B,
  WAGEN_Y,
  type Zustand,
} from './logik';

/** Was nur fürs Aussehen zählt (Federn, Radwinkel), getrennt von den Regeln. */
export interface Ansicht {
  stapelFeder: Feder;
  blockFeder: Feder;
  /** Index des zuletzt gelandeten Blocks (federt stärker) */
  zuletzt: number;
  greifer: Feder;
  /** Kamera folgt dem Stapel nach oben (Welt wird um so viel nach unten verschoben) */
  kamera: number;
}

export function neueAnsicht(): Ansicht {
  return { stapelFeder: new Feder(0, 300, 14), blockFeder: new Feder(0, 360, 12), zuletzt: -1, greifer: new Feder(0, 400, 20), kamera: 0 };
}

export function ansichtSchritt(a: Ansicht, z: Zustand, dt: number): void {
  // weich und ruhig hinterher (nur nach Landungen über der Schwelle ändert sich das Ziel), nie während ein Block fällt
  if (z.phase !== 'faellt') a.kamera += (kameraZiel(z) - a.kamera) * (1 - Math.pow(0.03, dt));
  a.stapelFeder.schritt(dt);
  a.blockFeder.schritt(dt);
  a.greifer.schritt(dt);
}

function block(g: Grafik, x: number, y: number, f: keyof typeof PALETTE, sx = 1, sy = 1): void {
  // (x, y) = Mitte unten; Stauchung um die Unterkante
  const b = BLOCK_B * sx;
  const h = BLOCK_H * sy;
  g.fillStyle = PALETTE[f];
  kasten(g, x - b / 2, y - h, b, h, 4);
}

export function zeichnen(g: Grafik, z: Zustand, a: Ansicht, fx: Effekte): void {
  const kam = a.kamera;
  // Kran oben: Schiene fest am Bildrand
  g.fillStyle = PALETTE.linie;
  g.fillRect(-40, 0, 720, 8);
  g.save();
  // ab hier Welt-Koordinaten (Kamera fährt mit dem Stapel nach oben)
  g.translate(0, kam);
  // Boden (verschwindet unten, wenn der Stapel wächst)
  g.fillStyle = PALETTE.tiefe;
  g.fillRect(-40, BODEN_Y, 720, 80);
  g.fillStyle = PALETTE.linie;
  g.fillRect(-40, BODEN_Y, 720, 4);
  // Höhenmarken am Rand alle 10 Blöcke (zeigen, dass es nach oben geht)
  for (let n = 10; n * BLOCK_H < kam + 400; n += 10) {
    // nicht oben bei Punkten, Leben und Münzzähler
    if (WAGEN_Y - n * BLOCK_H + kam < 96) continue;
    g.fillStyle = PALETTE.linie;
    kasten(g, 8, WAGEN_Y - n * BLOCK_H - 2, 24, 4, 2);
    kasten(g, 608, WAGEN_Y - n * BLOCK_H - 2, 24, 4, 2);
  }

  g.fillStyle = PALETTE.linie;
  const hy = haengendY(z);
  const zeigtBlock = z.phase === 'haengt' || z.phase === 'erscheint';
  // Greifer: Kopf am Seil, zwei Backen halten den Block seitlich und öffnen sich beim Abwurf
  const kopf = hy - 12;
  g.fillRect(HAKEN_X - 2, 8 - kam, 4, Math.max(0, kopf - 8 + kam));
  kasten(g, HAKEN_X - 28, kopf, 56, 8, 4);
  const auf = zeigtBlock ? 0 : 4 + a.greifer.wert * 3;
  kasten(g, HAKEN_X - 28 - auf, kopf + 4, 8, 20, 4);
  kasten(g, HAKEN_X + 20 + auf, kopf + 4, 8, 20, 4);

  // Wartezeit läuft ab: Balken unter der Schiene wird kürzer (erst in den letzten 2 Sekunden)
  const rest = restWarten(z);
  if (z.phase === 'haengt' && rest < 0.45) {
    const b = Math.max(4, 120 * (rest / 0.45));
    g.fillStyle = rest < 0.22 ? PALETTE.gefahr : PALETTE.hell;
    kasten(g, HAKEN_X - b / 2, 12 - kam, b, 4, 2);
  }

  // Wagen mit Stapel (federt beim Aufprall)
  const wx = z.wagenX;
  const [qb, qh] = a.stapelFeder.quetschung();
  g.save();
  g.translate(wx, WAGEN_Y);
  g.scale(qb, qh);
  for (let i = 0; i < z.stapel.length; i++) {
    const s = z.stapel[i];
    const [lb, lh] = i === a.zuletzt ? a.blockFeder.quetschung() : [1, 1];
    block(g, s.dx, s.y + BLOCK_H - WAGEN_Y, s.perfekt ? 'gold' : 'hell', lb, lh);
  }
  g.restore();
  // Wagen-Körper
  g.fillStyle = PALETTE.linie;
  kasten(g, wx - WAGEN_B / 2, WAGEN_Y, WAGEN_B, 20, 4);
  g.fillStyle = PALETTE.gut;
  kasten(g, wx - WAGEN_B / 2, WAGEN_Y, WAGEN_B, 6, 3);
  // Räder mit drehender Speiche
  for (const rx of [wx - 36, wx + 36]) {
    g.fillStyle = PALETTE.hell;
    kreis(g, rx, BODEN_Y - 10, 10);
    g.fillStyle = PALETTE.linie;
    kreis(g, rx, BODEN_Y - 10, 4);
  }

  // Spielerblock (hängend oder fallend), leuchtet dezent
  let px: number | null = null;
  let py = 0;
  if (zeigtBlock) {
    px = HAKEN_X;
    py = hy + BLOCK_H;
  } else if (z.fall) {
    px = z.fall.x;
    py = z.fall.y + BLOCK_H;
  }
  if (px !== null) {
    fx.leuchten(g, px, py - BLOCK_H / 2, 46, 'spieler', 0.55);
    // fallend: leicht gestreckt
    const streck = z.fall ? Math.min(0.18, z.fall.vy / 5000) : 0;
    block(g, px, py, 'spieler', 1 - streck * 0.6, 1 + streck);
  }
  g.restore();
}

/** Symbol für Titel-Tafel und Map: Wagen mit zwei Blöcken, darüber der fallende Spielerblock (etwa 80 × 80) */
export function symbol(g: Grafik): void {
  g.fillStyle = PALETTE.spieler;
  kasten(g, -20, -44, 40, 20, 4);
  g.fillStyle = PALETTE.hell;
  kasten(g, -20, -16, 40, 14, 4);
  g.fillStyle = PALETTE.gold;
  kasten(g, -20, 2, 40, 14, 4);
  g.fillStyle = PALETTE.linie;
  kasten(g, -40, 16, 80, 14, 4);
  g.fillStyle = PALETTE.gut;
  kasten(g, -40, 16, 80, 6, 3);
  g.fillStyle = PALETTE.hell;
  kreis(g, -22, 34, 8);
  kreis(g, 22, 34, 8);
}
