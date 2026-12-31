import type { Grafik } from '../../kern/buehne';
import { easing, Feder, klemmen, type Effekte } from '../../kern/effekte';
import { dreieck, kasten } from '../../kern/formen';
import { farbe, type Farbe, PALETTE } from '../../kern/palette';
import {
  ABRAEUMEN,
  BLOCK,
  type Ergebnis,
  ERSCHEINEN,
  naechster,
  OBEN,
  restZeit,
  SPALTEN,
  UNTEN,
  ZONE_H,
  ZONE_Y,
  type Zustand,
} from './logik';

/** Was nur fürs Aussehen zählt (Federn, Aufleuchten), getrennt von den Regeln. */
export interface Ansicht {
  federn: Feder[];
  /** Aufleuchten der Schiene nach einem Stopp (1 → 0) */
  aufleuchten: number[];
  zeit: number;
}

export function neueAnsicht(): Ansicht {
  return { federn: SPALTEN.map(() => new Feder(0, 360, 12)), aufleuchten: SPALTEN.map(() => 0), zeit: 0 };
}

export function ansichtSchritt(a: Ansicht, dt: number): void {
  a.zeit += dt;
  a.federn.forEach((f) => f.schritt(dt));
  a.aufleuchten = a.aufleuchten.map((v) => Math.max(0, v - dt * 2.5));
}

export const BODEN_Y = 320;
const SCHACHT_B = 60;
const SCHACHT_OBEN = OBEN - BLOCK / 2 - 10;
const SCHACHT_UNTEN = UNTEN + BLOCK / 2 + 10;

export function ergebnisFarbe(e: Ergebnis | null): Farbe {
  if (e === 'perfekt') return 'gold';
  if (e === 'treffer') return 'gut';
  if (e === 'daneben' || e === 'zeit') return 'gefahr';
  return 'spieler';
}

/** Skalierung eines Blocks beim Erscheinen und Abräumen (je Spalte leicht versetzt) */
function groesse(z: Zustand, i: number): number {
  if (z.phase === 'erscheint') return easing.zurueck(klemmen((z.phaseZeit - i * 0.08) / (ERSCHEINEN - 0.16), 0, 1));
  if (z.phase === 'abraeumen') {
    const t = klemmen((z.phaseZeit - 0.25 - i * 0.07) / (ABRAEUMEN - 0.4), 0, 1);
    return 1 - easing.rein(t);
  }
  if (z.phase === 'fertig') return 0;
  return 1;
}

export function zeichnen(g: Grafik, z: Zustand, a: Ansicht, fx: Effekte): void {
  // Boden
  g.fillStyle = PALETTE.tiefe;
  g.fillRect(-40, BODEN_Y, 720, 80);
  g.fillStyle = PALETTE.linie;
  g.fillRect(-40, BODEN_Y, 720, 4);

  const dran = naechster(z);
  const links = SPALTEN[0] - SCHACHT_B / 2;
  const rechts = SPALTEN[SPALTEN.length - 1] + SCHACHT_B / 2;

  // Schächte mit Schiene
  SPALTEN.forEach((x, i) => {
    g.fillStyle = PALETTE.tiefe;
    kasten(g, x - SCHACHT_B / 2, SCHACHT_OBEN, SCHACHT_B, SCHACHT_UNTEN - SCHACHT_OBEN, 8);
    const b = z.bloecke[i];
    const schiene: Farbe = b?.ergebnis ? ergebnisFarbe(b.ergebnis) : i === dran ? 'spieler' : 'linie';
    g.fillStyle = PALETTE[schiene];
    kasten(g, x - 2, SCHACHT_OBEN + 12, 4, SCHACHT_UNTEN - SCHACHT_OBEN - 24, 2);
  });

  // Zielzone: Band quer über alle Schächte, Kanten 4 px, Pfeile außen
  const zo = ZONE_Y - ZONE_H / 2;
  g.fillStyle = farbe('gut', 0.16);
  g.fillRect(links - 10, zo, rechts - links + 20, ZONE_H);
  g.fillStyle = PALETTE.gut;
  kasten(g, links - 10, zo - 2, rechts - links + 20, 4, 2);
  kasten(g, links - 10, zo + ZONE_H - 2, rechts - links + 20, 4, 2);
  g.save();
  g.translate(links - 26, ZONE_Y);
  g.rotate(Math.PI / 2);
  dreieck(g, 0, 0, 10);
  g.restore();
  g.save();
  g.translate(rechts + 26, ZONE_Y);
  g.rotate(-Math.PI / 2);
  dreieck(g, 0, 0, 10);
  g.restore();

  // Blöcke
  z.bloecke.forEach((b, i) => {
    const s = groesse(z, i);
    if (s <= 0.001) return;
    const x = SPALTEN[i];
    const f = ergebnisFarbe(b.ergebnis);
    const glanz = a.aufleuchten[i];
    if (!b.ergebnis) fx.leuchten(g, x, b.y, i === dran ? 54 : 40, 'spieler', i === dran ? 0.6 : 0.3);
    else fx.leuchten(g, x, b.y, 40 + 20 * glanz, f, 0.35 + 0.4 * glanz);
    const [qb, qh] = a.federn[i].quetschung();
    g.save();
    g.translate(x, b.y);
    g.scale(s * qb, s * qh);
    g.fillStyle = PALETTE[f];
    kasten(g, -BLOCK / 2, -BLOCK / 2, BLOCK, BLOCK, 4);
    // Blick nach vorn: kleine Kerbe zeigt die Fahrtrichtung, solange er fährt
    if (!b.ergebnis) {
      g.fillStyle = PALETTE.nacht;
      kasten(g, -10, b.richtung > 0 ? 6 : -14, 20, 8, 4);
    } else if (b.ergebnis === 'daneben' || b.ergebnis === 'zeit') {
      g.fillStyle = PALETTE.nacht;
      kasten(g, -12, -4, 24, 8, 4);
    } else {
      g.fillStyle = PALETTE.nacht;
      kasten(g, -12, -4, 24, 8, 4);
      kasten(g, -4, -12, 8, 24, 4);
    }
    g.restore();
  });

  // Zeit des Durchgangs: Balken auf dem Boden, wird kürzer, zuletzt rot
  const rest = restZeit(z);
  const voll = rechts - links;
  g.fillStyle = PALETTE.linie;
  kasten(g, links, BODEN_Y + 16, voll, 8, 4);
  if (z.phase === 'faehrt' || z.phase === 'erscheint') {
    g.fillStyle = rest < 0.3 ? PALETTE.gefahr : PALETTE.hell;
    kasten(g, links, BODEN_Y + 16, Math.max(8, voll * rest), 8, 4);
  }
}

/** Symbol für Titel-Tafel und Map: drei Schächte, Zone quer, zwei Blöcke angehalten (etwa 80 × 80) */
export function symbol(g: Grafik): void {
  for (const x of [-28, 0, 28]) {
    g.fillStyle = PALETTE.tiefe;
    kasten(g, x - 12, -40, 24, 80, 6);
    g.fillStyle = PALETTE.linie;
    kasten(g, x - 2, -34, 4, 68, 2);
  }
  g.fillStyle = farbe('gut', 0.16);
  g.fillRect(-44, -12, 88, 24);
  g.fillStyle = PALETTE.gut;
  kasten(g, -44, -14, 88, 4, 2);
  kasten(g, -44, 10, 88, 4, 2);
  g.fillStyle = PALETTE.gut;
  kasten(g, -38, -10, 20, 20, 4);
  g.fillStyle = PALETTE.gold;
  kasten(g, -10, -10, 20, 20, 4);
  g.fillStyle = PALETTE.spieler;
  kasten(g, 18, -36, 20, 20, 4);
}
