import type { Grafik } from '../../kern/buehne';
import { Feder, klemmen, spielMuenze, type Effekte } from '../../kern/effekte';
import { dreieck, kasten } from '../../kern/formen';
import { FigurBewegung, SCHUTZ_DECKKRAFT, zeichneFigur } from '../../kern/figur';
import { PALETTE } from '../../kern/palette';
import { BODEN_Y, LAEUFER, LAEUFER_X, MUENZ_HOEHE, ZIEL_ABSTAND, type Zustand } from './logik';

/** Was nur fürs Aussehen zählt, getrennt von den Regeln. */
export interface Ansicht {
  feder: Feder;
  /** gemeinsame Spielfigur: Blinzeln, Freude, Ärger */
  figur: FigurBewegung;
}

export function neueAnsicht(): Ansicht {
  return { feder: new Feder(0, 300, 13), figur: new FigurBewegung() };
}

export function ansichtSchritt(a: Ansicht, dt: number): void {
  a.feder.schritt(dt);
  a.figur.schritt(dt);
}

/** fester Pseudo-Zufall je Index (für die Hügel, ohne Zufallsquelle) */
const hash = (i: number) => {
  const x = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

function huegel(g: Grafik, strecke: number): void {
  const abstand = 180;
  const versatz = strecke * 0.3;
  const erster = Math.floor(versatz / abstand) - 1;
  g.fillStyle = PALETTE.tiefe;
  for (let i = erster; i < erster + 6; i++) {
    const x = i * abstand - versatz;
    const h = 40 + Math.round(hash(i) * 6) * 10;
    const b = 100 + Math.round(hash(i + 50) * 6) * 10;
    kasten(g, x, BODEN_Y - h, b, h + 10, 20);
  }
}

export function zeichnen(g: Grafik, z: Zustand, a: Ansicht, fx: Effekte): void {
  const s = z.strecke;
  huegel(g, s);

  // Boden mit Lücken für die Löcher
  const loecher = z.hindernisse.filter((h) => h.h === 0 && h.x - s < 700 && h.x + h.b - s > -60);
  let x0 = -40;
  for (const l of loecher) {
    const lx = l.x - s;
    if (lx > x0) {
      g.fillStyle = PALETTE.tiefe;
      g.fillRect(x0, BODEN_Y, lx - x0, 80);
      g.fillStyle = PALETTE.linie;
      kasten(g, x0, BODEN_Y, lx - x0, 4, 2);
    }
    // Grube: dunkel bis unten, Stacheln am Grund
    g.fillStyle = PALETTE.nacht;
    g.fillRect(lx, BODEN_Y, l.b, 80);
    g.fillStyle = PALETTE.gefahr;
    for (let sx = lx + 10; sx <= lx + l.b - 10; sx += 20) dreieck(g, sx, 348, 10);
    x0 = lx + l.b;
  }
  g.fillStyle = PALETTE.tiefe;
  g.fillRect(x0, BODEN_Y, 720 - x0, 80);
  g.fillStyle = PALETTE.linie;
  kasten(g, x0, BODEN_Y, 720 - x0, 4, 2);
  // Striche auf dem Boden zeigen das Tempo
  g.fillStyle = PALETTE.linie;
  for (let i = Math.floor(s / 80); i < s / 80 + 10; i++) {
    const sx = i * 80 - s;
    if (loecher.some((l) => sx + 20 > l.x - s && sx < l.x + l.b - s)) continue;
    kasten(g, sx, BODEN_Y + 16, 20, 4, 2);
  }

  // Ziel: Fahne
  const zx = z.laenge - ZIEL_ABSTAND / 2 - s;
  if (zx < 700) {
    g.fillStyle = PALETTE.hell;
    kasten(g, zx - 2, BODEN_Y - 100, 4, 100, 2);
    fx.leuchten(g, zx + 20, BODEN_Y - 84, 50, 'gut', 0.5);
    g.fillStyle = PALETTE.gut;
    kasten(g, zx + 2, BODEN_Y - 100, 40, 30, 4);
  }

  // Blöcke
  for (const h of z.hindernisse) {
    if (h.h === 0) continue;
    const hx = h.x - s;
    if (hx > 700 || hx + h.b < -40) continue;
    fx.leuchten(g, hx + h.b / 2, BODEN_Y - h.h / 2, 30 + h.b / 2, 'gefahr', 0.35);
    g.fillStyle = PALETTE.gefahr;
    kasten(g, hx, BODEN_Y - h.h, h.b, h.h, 4);
  }

  // Münzen hoch über den Hindernissen
  for (const h of z.hindernisse) {
    if (h.muenze !== 'da') continue;
    const mx = h.x + h.b / 2 - s;
    if (mx > -30 && mx < 670) spielMuenze(g, mx, BODEN_Y - MUENZ_HOEHE, z.zeit, fx.an);
  }

  // Läufer
  if (z.sturz <= 0 || z.y > -40) {
    const fussY = BODEN_Y - z.y;
    const streck = z.amBoden ? 0 : klemmen(z.vy / 4000, -0.1, 0.12);
    const [qb, qh] = a.feder.quetschung();
    const sb = qb * (1 - streck * 0.6);
    const sh = qh * (1 + streck);
    const geschuetzt = z.schutz > 0;
    if (!geschuetzt) fx.leuchten(g, LAEUFER_X, fussY - LAEUFER / 2, 44, 'spieler', 0.5);
    g.save();
    if (z.y < 0) {
      // fällt ins Loch: unter der Bodenkante abschneiden
      g.beginPath();
      g.rect(-40, -40, 720, BODEN_Y + 40);
      g.clip();
    }
    g.translate(LAEUFER_X, fussY);
    g.scale(sb, sh);
    // Läufer = gemeinsame Spielfigur (Seite, blickt nach rechts)
    zeichneFigur(g, {
      x: 0,
      y: 0,
      groesse: LAEUFER,
      stimmung: a.figur.stimmung(),
      blinzeln: a.figur.werte().blinzeln,
      deckkraft: geschuetzt ? SCHUTZ_DECKKRAFT : 1,
    });
    g.restore();
  }

  const anteil = klemmen(z.strecke / (z.laenge - ZIEL_ABSTAND / 2 - LAEUFER_X), 0, 1);
  // Strecke oben in der Mitte
  g.fillStyle = PALETTE.linie;
  kasten(g, 200, 26, 240, 8, 4);
  g.fillStyle = PALETTE.spieler;
  kasten(g, 200, 26, Math.max(8, 240 * anteil), 8, 4);
  g.fillStyle = PALETTE.gut;
  kasten(g, 446, 22, 16, 16, 4);
}

/** Symbol für Titel-Tafel und Map: Läufer im Sprung über einen Block (etwa 80 × 80) */
export function symbol(g: Grafik): void {
  g.fillStyle = PALETTE.linie;
  kasten(g, -44, 30, 88, 8, 4);
  g.fillStyle = PALETTE.gefahr;
  kasten(g, 4, 6, 24, 24, 4);
  g.fillStyle = PALETTE.spieler;
  kasten(g, -30, -36, 26, 26, 4);
  g.fillStyle = PALETTE.nacht;
  kasten(g, -14, -30, 8, 6, 2);
  g.fillStyle = PALETTE.hell;
  kasten(g, -40, -4, 12, 4, 2);
  kasten(g, -34, 6, 8, 4, 2);
}
