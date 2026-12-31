import type { Grafik } from '../../kern/buehne';
import { easing, Feder, klemmen, type Effekte } from '../../kern/effekte';
import { kasten, kreis } from '../../kern/formen';
import { FigurBewegung, zeichneBewegteFigur } from '../../kern/figur';
import { farbe, PALETTE } from '../../kern/palette';
import { FELD, FEHLER_PAUSE, feldMitte, LEBEN, RASTER_Y, type Zustand } from './logik';

type Leucht = 'spieler' | 'gut' | 'gefahr' | 'gold';

/** Was nur fürs Aussehen zählt, getrennt von den Regeln. */
export interface Ansicht {
  /** je Feld: Federn für Wackeln (Fehler) und Pulsen (Aufleuchten) */
  wackeln: Feder[];
  puls: Feder[];
  leuchten: { farbe: Leucht; zeit: number; dauer: number }[];
  rahmen: { x: number; y: number };
  /** Rahmen blendet ein, sobald man tippen darf */
  rahmenSicht: number;
  /** Fortschritts-Punkte rechts: kurz aufpoppen */
  punktPuls: Feder[];
  /** Spielfigur als Zuschauer links unten (Muster für Spiele ohne eigene Figur) */
  zuschauer: FigurBewegung;
}

export function neueAnsicht(): Ansicht {
  return {
    wackeln: Array.from({ length: 9 }, () => new Feder(0, 600, 14)),
    puls: Array.from({ length: 9 }, () => new Feder(0, 500, 16)),
    leuchten: Array.from({ length: 9 }, () => ({ farbe: 'spieler' as Leucht, zeit: 0, dauer: 1 })),
    rahmen: { ...feldMitte(4) },
    rahmenSicht: 0,
    punktPuls: Array.from({ length: 9 }, () => new Feder(0, 700, 14)),
    zuschauer: new FigurBewegung(),
  };
}

export function aufleuchten(a: Ansicht, f: number, farbe: Leucht, dauer: number): void {
  a.leuchten[f] = { farbe, zeit: dauer, dauer };
  a.puls[f].stoss(farbe === 'gefahr' ? -3 : 4);
}

export function ansichtSchritt(a: Ansicht, z: Zustand, dt: number): void {
  for (const w of a.wackeln) w.schritt(dt);
  a.zuschauer.schritt(dt);
  for (const p of a.puls) p.schritt(dt);
  for (const p of a.punktPuls) p.schritt(dt);
  for (const l of a.leuchten) l.zeit = Math.max(0, l.zeit - dt);
  const m = feldMitte(z.auswahl);
  const k = 1 - Math.pow(1e-9, dt);
  a.rahmen.x += (m.x - a.rahmen.x) * k;
  a.rahmen.y += (m.y - a.rahmen.y) * k;
  const soll = z.phase === 'eingabe' ? 1 : 0;
  a.rahmenSicht = klemmen(a.rahmenSicht + (soll ? dt * 8 : -dt * 6), 0, 1);
}

function feld(g: Grafik, x: number, y: number, s: number, rand: string, innen: string): void {
  const b = FELD * s;
  g.fillStyle = rand;
  kasten(g, x - b / 2, y - b / 2, b, b, 8);
  g.fillStyle = PALETTE.tiefe;
  kasten(g, x - b / 2 + 4, y - b / 2 + 4, b - 8, b - 8, 6);
  if (innen !== PALETTE.tiefe) {
    g.fillStyle = innen;
    kasten(g, x - b / 2 + 4, y - b / 2 + 4, b - 8, b - 8, 6);
  }
}

export function zeichnen(g: Grafik, z: Zustand, a: Ansicht, fx: Effekte): void {
  for (let f = 0; f < 9; f++) {
    const m = feldMitte(f);
    const x = m.x + a.wackeln[f].wert * 6;
    const s = 1 + a.puls[f].wert * 0.02;
    // beim Vorspielen: Feld voll in „spieler“
    if (z.zeigt === f) {
      fx.leuchten(g, x, m.y, 90, 'spieler', 0.9);
      feld(g, x, m.y, s, PALETTE.spieler, PALETTE.spieler);
      continue;
    }
    const l = a.leuchten[f];
    if (l.zeit > 0) {
      const t = l.zeit / l.dauer;
      fx.leuchten(g, x, m.y, 70, l.farbe, Math.min(0.8, t * 1.2));
      feld(g, x, m.y, s, PALETTE[l.farbe], farbe(l.farbe, 0.15 + 0.45 * easing.raus(t)));
    } else feld(g, x, m.y, s, PALETTE.linie, PALETTE.tiefe);
  }

  // nach einem Fehler: das richtige Feld blinkt in „gold“
  if (z.phase === 'fehler') {
    const ri = z.folge[z.pos];
    const m = feldMitte(ri);
    const an = Math.floor((z.phaseZeit / FEHLER_PAUSE) * 6) % 2 === 0;
    if (an) {
      g.strokeStyle = PALETTE.gold;
      g.lineWidth = 6;
      g.beginPath();
      g.roundRect(m.x - FELD / 2 - 6, m.y - FELD / 2 - 6, FELD + 12, FELD + 12, 12);
      g.stroke();
    }
  }

  // Fortschritt der Folge rechts: ein Punkt je Feld, gefüllt = schon richtig getippt
  const n = z.folge.length;
  const abstand = 30;
  const y0 = 200 - ((n - 1) * abstand) / 2;
  for (let i = 0; i < n; i++) {
    const y = y0 + i * abstand;
    const r = 8 + a.punktPuls[i].wert * 0.6;
    if (i < z.pos || z.phase === 'gut') {
      const c = z.phase === 'gut' ? 'gut' : 'spieler';
      fx.leuchten(g, 500, y, 24, c, 0.5);
      g.fillStyle = PALETTE[c];
      kreis(g, 500, y, Math.max(1, r));
    } else {
      g.strokeStyle = PALETTE.linie;
      g.lineWidth = 4;
      g.beginPath();
      g.arc(500, y, Math.max(1, r - 2), 0, Math.PI * 2);
      g.stroke();
    }
  }

  // Leben links: drei Punkte in „hell“, verlorene als Ring in „linie“
  for (let i = 0; i < LEBEN; i++) {
    const y = RASTER_Y + 120 + i * 30;
    if (i < z.leben) {
      g.fillStyle = PALETTE.hell;
      kreis(g, 140, y, 8);
    } else {
      g.strokeStyle = PALETTE.linie;
      g.lineWidth = 4;
      g.beginPath();
      g.arc(140, y, 6, 0, Math.PI * 2);
      g.stroke();
    }
  }

  // Zuschauer: kleine Spielfigur auf einem Sockel links unten, jubelt bei geschaffter Folge, ärgert sich bei Fehlern
  g.fillStyle = PALETTE.linie;
  kasten(g, 50, 324, 60, 8, 4);
  zeichneBewegteFigur(g, { x: 80, y: 324, groesse: 28, ansicht: 'vorne' }, a.zuschauer);

  // Auswahlrahmen in „spieler“, nur wenn man tippen darf
  if (a.rahmenSicht > 0.01) {
    const h = FELD / 2 + 8;
    g.strokeStyle = farbe('spieler', a.rahmenSicht);
    g.lineWidth = 4;
    g.beginPath();
    g.roundRect(a.rahmen.x - h, a.rahmen.y - h, h * 2, h * 2, 12);
    g.stroke();
  }
}

/** Symbol für Titel-Tafel und Map: 3×3-Felder, drei leuchten, eine Linie verbindet sie in der Reihenfolge (etwa 80 × 80) */
export function symbol(g: Grafik): void {
  const lage = (i: number) => ({ x: -26 + (i % 3) * 26, y: -26 + Math.floor(i / 3) * 26 });
  const folge = [0, 4, 5];
  for (let i = 0; i < 9; i++) {
    const p = lage(i);
    g.fillStyle = folge.includes(i) ? PALETTE.spieler : PALETTE.linie;
    kasten(g, p.x - 10, p.y - 10, 20, 20, 4);
  }
  g.strokeStyle = PALETTE.hell;
  g.lineWidth = 4;
  g.lineCap = 'round';
  g.lineJoin = 'round';
  g.beginPath();
  folge.forEach((f, i) => {
    const p = lage(f);
    if (i === 0) g.moveTo(p.x, p.y);
    else g.lineTo(p.x, p.y);
  });
  g.stroke();
  g.fillStyle = PALETTE.hell;
  const e = lage(5);
  kreis(g, e.x, e.y, 5);
}
