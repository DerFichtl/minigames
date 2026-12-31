import type { Grafik } from '../../kern/buehne';
import { Feder, spielMuenze, type Effekte } from '../../kern/effekte';
import { kasten } from '../../kern/formen';
import { FigurBewegung, zeichneFigur } from '../../kern/figur';
import { farbe, PALETTE } from '../../kern/palette';
import { BODEN_Y, SPIELER, SPIELER_Y, SPUR_B, SPUREN, type Zustand } from './logik';

/** Oberkante der Spuren */
export const SPUR_O = 50;

/** Was nur fürs Aussehen zählt, getrennt von den Regeln. */
export interface Ansicht {
  /** Spieler gleitet weich zur Spur */
  x: number;
  /** Stauchen beim Wechseln */
  feder: Feder;
  /** gemeinsame Spielfigur: Blinzeln, Freude, Ärger */
  figur: FigurBewegung;
  /** Spur leuchtet nach einem vorbeigefallenen Stein kurz auf */
  aufblitzen: number[];
}

export function neueAnsicht(): Ansicht {
  return { x: SPUREN[1], feder: new Feder(0, 520, 16), figur: new FigurBewegung(), aufblitzen: [0, 0, 0] };
}

export function ansichtSchritt(a: Ansicht, z: Zustand, dt: number): void {
  a.feder.schritt(dt);
  a.figur.schritt(dt);
  a.x += (SPUREN[z.spur] - a.x) * (1 - Math.pow(1e-12, dt));
  a.aufblitzen = a.aufblitzen.map((v) => Math.max(0, v - dt));
}

/** Stein: auf die Spitze gestelltes Quadrat (Raute), Mitte (x, y) */
function stein(g: Grafik, x: number, y: number, s = 1): void {
  g.save();
  g.translate(x, y);
  g.rotate(Math.PI / 4);
  const k = 28 * s;
  kasten(g, -k / 2, -k / 2, k, k, 4);
  g.restore();
}

export function zeichnen(g: Grafik, z: Zustand, a: Ansicht, fx: Effekte): void {
  // drei Spuren (Fläche „tiefe“, Rahmen „linie“) und Boden
  for (let i = 0; i < 3; i++) {
    const x = SPUREN[i] - SPUR_B / 2 + 4;
    g.fillStyle = PALETTE.linie;
    kasten(g, x, SPUR_O, SPUR_B - 8, BODEN_Y - SPUR_O + 4, 8);
    g.fillStyle = PALETTE.tiefe;
    kasten(g, x + 4, SPUR_O + 4, SPUR_B - 16, BODEN_Y - SPUR_O - 4, 6);
    if (a.aufblitzen[i] > 0) {
      g.fillStyle = farbe('hell', a.aufblitzen[i] * 0.5);
      kasten(g, x + 4, BODEN_Y - 12, SPUR_B - 16, 8, 4);
    }
  }
  g.fillStyle = PALETTE.linie;
  g.fillRect(-40, BODEN_Y, 720, 4);
  g.fillStyle = PALETTE.tiefe;
  g.fillRect(-40, BODEN_Y + 4, 720, 80);

  // Warnzeichen: Spitze nach unten oben in der Spur, blinkt, solange der Stein wartet
  for (const s of z.steine) {
    if (s.warten <= 0) continue;
    const an = Math.floor(s.warten * 14) % 2 === 0;
    const x = SPUREN[s.spur];
    fx.leuchten(g, x, SPUR_O + 20, 40, 'gefahr', 0.6);
    g.fillStyle = an ? PALETTE.gefahr : farbe('gefahr', 0.5);
    g.beginPath();
    g.moveTo(x - 14, SPUR_O + 12);
    g.lineTo(x + 14, SPUR_O + 12);
    g.lineTo(x, SPUR_O + 28);
    g.closePath();
    g.fill();
  }

  // Steine (nur innerhalb der Spuren sichtbar), mit kurzem Schweif
  g.save();
  g.beginPath();
  g.rect(0, SPUR_O + 4, 640, BODEN_Y - SPUR_O - 4);
  g.clip();
  for (const m of z.muenzen) spielMuenze(g, SPUREN[m.spur], m.y, z.zeit, fx.an);
  for (const s of z.steine) {
    if (s.warten > 0 || s.y > 900) continue;
    const x = SPUREN[s.spur];
    if (fx.an) {
      g.fillStyle = farbe('gefahr', 0.18);
      kasten(g, x - 6, s.y - 20 - s.tempo * 0.12, 12, s.tempo * 0.12, 6);
    }
    fx.leuchten(g, x, s.y, 40, 'gefahr', 0.5);
    g.fillStyle = PALETTE.gefahr;
    stein(g, x, s.y);
  }
  g.restore();

  // Spieler = gemeinsame Spielfigur (von vorne), blinkt nach einem Treffer
  const blink = z.schutz > 0 && Math.floor(z.schutz * 12) % 2 === 0;
  const [qb, qh] = a.feder.quetschung();
  fx.leuchten(g, a.x, SPIELER_Y + SPIELER / 2, 50, 'spieler', 0.55);
  const w = a.figur.werte();
  zeichneFigur(g, {
    x: a.x,
    y: SPIELER_Y + SPIELER,
    groesse: SPIELER,
    ansicht: 'vorne',
    sb: qb,
    sh: qh,
    dx: w.dx,
    blinzeln: w.blinzeln,
    stimmung: a.figur.stimmung(),
    deckkraft: blink ? 0.35 : 1,
  });
}

/** Symbol für Titel-Tafel und Map: drei Spuren, Stein in der einen, Spieler weicht in die andere aus (etwa 80 × 80) */
export function symbol(g: Grafik): void {
  for (let i = 0; i < 3; i++) {
    g.fillStyle = PALETTE.linie;
    kasten(g, -40 + i * 28, -40, 24, 80, 6);
  }
  g.fillStyle = PALETTE.gefahr;
  stein(g, -28, -14, 0.6);
  stein(g, 28, -26, 0.6);
  g.fillStyle = PALETTE.spieler;
  kasten(g, -10, 20, 20, 20, 4);
}
