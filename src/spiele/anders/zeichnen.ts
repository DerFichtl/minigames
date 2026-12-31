import type { Grafik } from '../../kern/buehne';
import { easing, klemmen, type Effekte } from '../../kern/effekte';
import { dreieck, kasten, kreis, stern } from '../../kern/formen';
import { farbe, PALETTE } from '../../kern/palette';
import { type Aussehen, ERSCHEINEN, FELD, GROESSE, NACHHER, type Zustand } from './logik';

/** so viele letzte Ergebnisse zeigt die Leiste oben rechts */
const VERLAUF = 10;

/** Was nur fürs Aussehen zählt, getrennt von den Regeln. */
export interface Ansicht {
  zeit: number;
  /** Wackeln je Form nach Fehlgriff (1 → 0) */
  wackeln: Map<number, number>;
  /** sanft gleitender Rahmen */
  rx: number;
  ry: number;
}

export function neueAnsicht(): Ansicht {
  return { zeit: 0, wackeln: new Map(), rx: 320, ry: 200 };
}

export function ansichtSchritt(a: Ansicht, z: Zustand, dt: number): void {
  a.zeit += dt;
  for (const [k, v] of a.wackeln) {
    if (v - dt * 2.5 <= 0) a.wackeln.delete(k);
    else a.wackeln.set(k, v - dt * 2.5);
  }
  const o = z.orte[z.rahmen];
  if (o) {
    const k = 1 - Math.exp(-dt * 25);
    a.rx += (o.x - a.rx) * k;
    a.ry += (o.y - a.ry) * k;
  }
}

/** eine Form zentriert auf (0, 0) */
export function form(g: Grafik, s: Aussehen, r = GROESSE): void {
  g.save();
  g.rotate((s.drehung * Math.PI) / 180);
  g.fillStyle = farbe(s.farbe, s.deckkraft);
  switch (s.form) {
    case 'kreis':
      kreis(g, 0, 0, r);
      break;
    case 'kasten':
      kasten(g, -r, -r, 2 * r, 2 * r, 4);
      break;
    case 'stern':
      stern(g, 0, 0, r * 1.15);
      break;
    case 'dreieck':
      dreieck(g, 0, r * 0.15, r * 1.2);
      break;
    case 'tropfen':
      // Kreis mit Spitze nach oben: zeigt eine Richtung
      kreis(g, 0, r * 0.25, r * 0.75);
      g.beginPath();
      g.moveTo(0, -r * 1.05);
      g.lineTo(r * 0.72, r * 0.05);
      g.lineTo(-r * 0.72, r * 0.05);
      g.closePath();
      g.fill();
      break;
  }
  g.restore();
}

/** Rahmen aus vier Ecken (Fadenkreuz-Rahmen), Mitte (x, y) */
function eckRahmen(g: Grafik, x: number, y: number, h: number, f: keyof typeof PALETTE): void {
  g.fillStyle = PALETTE[f];
  const l = 12;
  for (const sx of [-1, 1])
    for (const sy of [-1, 1]) {
      const ex = x + sx * h;
      const ey = y + sy * h;
      kasten(g, sx < 0 ? ex : ex - l, sy < 0 ? ey : ey - 4, l, 4, 2);
      kasten(g, sx < 0 ? ex : ex - 4, sy < 0 ? ey : ey - l, 4, l, 2);
    }
}

export function zeichnen(g: Grafik, z: Zustand, a: Ansicht, fx: Effekte, tastatur: boolean): void {
  // Fläche: ruhiger Untergrund mit weicher Kante
  g.fillStyle = PALETTE.tiefe;
  kasten(g, FELD.x - 20, FELD.y - 20, FELD.b + 40, FELD.h + 40, 24);

  const gefunden = z.phase === 'gefunden';
  const verpasst = z.phase === 'verpasst';
  z.orte.forEach((o, i) => {
    const anders = i === z.anders;
    let s = 1;
    if (z.phase === 'erscheint') s = easing.zurueck(klemmen((z.phaseZeit - (i % 7) * 0.02) / (ERSCHEINEN - 0.12), 0, 1));
    if ((gefunden || verpasst) && !anders) s = 1 - easing.rein(klemmen((z.phaseZeit - 0.1) / (NACHHER * 0.6), 0, 1));
    if (s <= 0.01) return;
    let x = o.x;
    const w = a.wackeln.get(i);
    if (w) x += Math.sin(w * 40) * 6 * w;
    g.save();
    g.translate(x, o.y);
    let groesse = s;
    if (anders && (gefunden || verpasst)) {
      const t = klemmen(z.phaseZeit / 0.25, 0, 1);
      groesse = 1 + 0.35 * easing.zurueck(t) - 0.35 * easing.rein(klemmen((z.phaseZeit - 0.45) / 0.3, 0, 1)) * 1.6;
      groesse = Math.max(0, groesse);
      fx.leuchten(g, 0, 0, 60, gefunden ? 'gold' : 'gefahr', 0.7);
    }
    g.scale(groesse, groesse);
    form(g, anders ? z.abweichung : z.normal);
    g.restore();
  });

  // Rahmen (Tastatur): vier Ecken, gleitet zur gewählten Form
  if (tastatur && (z.phase === 'suchen' || z.phase === 'erscheint')) {
    const puls = 0.5 + 0.5 * Math.sin(a.zeit * 8);
    eckRahmen(g, a.rx, a.ry, GROESSE + 10 + 2 * puls, 'spieler');
  }
  // Markierung der Lösung, wenn verpasst
  if (verpasst) {
    const o = z.orte[z.anders];
    eckRahmen(g, o.x, o.y, GROESSE + 14, 'gefahr');
  }

  // Zeit: Balken unter der Fläche
  const rest = z.phase === 'suchen' ? Math.max(0, 1 - z.phaseZeit / z.zeit) : z.phase === 'erscheint' ? 1 : 0;
  g.fillStyle = PALETTE.linie;
  kasten(g, FELD.x, FELD.y + FELD.h + 32, FELD.b, 8, 4);
  if (rest > 0) {
    g.fillStyle = rest < 0.3 ? PALETTE.gefahr : PALETTE.hell;
    kasten(g, FELD.x, FELD.y + FELD.h + 32, Math.max(8, FELD.b * rest), 8, 4);
  }

  // die letzten 10 Runden oben rechts: kleine Kreise nach Ergebnis (gold/grün/rot), die laufende blau
  const ab = Math.max(0, z.ergebnisse.length - (VERLAUF - 1));
  for (let i = 0; i < VERLAUF; i++) {
    const e = z.ergebnisse[ab + i];
    const laufend = ab + i === z.ergebnisse.length;
    const f: keyof typeof PALETTE = e ? (e.punkte >= 3 ? 'gold' : e.punkte > 0 ? 'gut' : 'gefahr') : laufend ? 'spieler' : 'linie';
    g.fillStyle = PALETTE[f];
    kreis(g, 640 - 24 - 5 - (VERLAUF - 1 - i) * 16, 30, 5);
  }
}

/** Symbol für Titel-Tafel und Map: drei gleiche Kreise, einer anders (etwa 80 × 80) */
export function symbol(g: Grafik): void {
  const n: Aussehen = { form: 'kreis', farbe: 'hell', deckkraft: 1, drehung: 0 };
  const pos = [
    [-24, -20],
    [24, -20],
    [-24, 24],
    [24, 24],
  ];
  pos.forEach(([x, y], i) => {
    g.save();
    g.translate(x, y);
    form(g, i === 3 ? { ...n, form: 'dreieck', farbe: 'gold' } : n, 14);
    g.restore();
  });
}
