import type { Grafik } from '../../kern/buehne';
import { easing, Feder, klemmen, type Effekte } from '../../kern/effekte';
import { dreieck, kasten, kreis } from '../../kern/formen';
import { farbe, PALETTE } from '../../kern/palette';
import { type Ding, FELD, feldMitte, type Form, type Regel, rest, VORLAGE, type Zustand } from './logik';

/** Was nur fürs Aussehen zählt, getrennt von den Regeln. */
export interface Ansicht {
  /** Vorlage springt beim Erscheinen auf */
  vorlage: Feder;
  /** Regel-Zeichen pulsen beim Wechsel */
  zeichen: Feder;
  wackeln: Feder[];
  rahmen: { x: number; y: number };
  /** angezeigte Regel (bleibt in der Pause stehen) */
  regel: Regel;
  /** Zeit seit dem letzten Regelwechsel (für das Blinken) */
  wechselZeit: number;
}

export function neueAnsicht(regel: Regel): Ansicht {
  return {
    vorlage: new Feder(0, 500, 18),
    zeichen: new Feder(0, 420, 12),
    wackeln: Array.from({ length: 4 }, () => new Feder(0, 600, 14)),
    rahmen: { ...feldMitte(0) },
    regel,
    wechselZeit: 9,
  };
}

export function ansichtSchritt(a: Ansicht, z: Zustand, dt: number): void {
  a.vorlage.schritt(dt);
  a.zeichen.schritt(dt);
  for (const w of a.wackeln) w.schritt(dt);
  a.wechselZeit += dt;
  const m = feldMitte(z.auswahl);
  const k = 1 - Math.pow(1e-9, dt);
  a.rahmen.x += (m.x - a.rahmen.x) * k;
  a.rahmen.y += (m.y - a.rahmen.y) * k;
}

/** eine Form, zentriert, „r“ = halbe Größe */
export function form(g: Grafik, f: Form, x: number, y: number, r: number): void {
  if (r <= 0.5) return;
  if (f === 'kreis') kreis(g, x, y, r);
  else if (f === 'quadrat') kasten(g, x - r * 0.88, y - r * 0.88, r * 1.76, r * 1.76, 4);
  else dreieck(g, x, y + r * 0.12, r * 1.12);
}

function ding(g: Grafik, d: Ding, x: number, y: number, r: number): void {
  g.fillStyle = PALETTE[d.farbe];
  form(g, d.form, x, y, r);
}

/** Regel-Zeichen: „Farbe zählt“ = vier Farbpunkte, „Form zählt“ = drei helle Formen */
export function regelZeichen(g: Grafik, regel: Regel, x: number, y: number, s = 1): void {
  if (regel === 'farbe') {
    const farben = ['spieler', 'gold', 'gefahr', 'gut'] as const;
    farben.forEach((f, i) => {
      g.fillStyle = PALETTE[f];
      kreis(g, x + ((i % 2) * 2 - 1) * 12 * s, y + (Math.floor(i / 2) * 2 - 1) * 12 * s, 9 * s);
    });
  } else {
    g.fillStyle = PALETTE.hell;
    form(g, 'kreis', x - 12 * s, y - 11 * s, 9 * s);
    form(g, 'quadrat', x + 12 * s, y - 11 * s, 9 * s);
    form(g, 'dreieck', x, y + 13 * s, 10 * s);
  }
}

function tafel(g: Grafik, x: number, y: number, b: number, h: number, rand: string): void {
  g.fillStyle = rand;
  kasten(g, x - b / 2, y - h / 2, b, h, 8);
  g.fillStyle = PALETTE.tiefe;
  kasten(g, x - b / 2 + 4, y - h / 2 + 4, b - 8, h - 8, 6);
}

export function zeichnen(g: Grafik, z: Zustand, a: Ansicht, fx: Effekte): void {
  const auf = z.aufgabe;
  const regel = auf?.regel ?? a.regel;

  // Regel-Zeichen links und rechts der Vorlage; nach einem Wechsel blinkt der Rand kurz in „gold“
  const blink = a.wechselZeit < 0.9 && Math.floor(a.wechselZeit * 8) % 2 === 0;
  const zs = 1 + a.zeichen.wert * 0.02;
  for (const sx of [-1, 1]) {
    const x = VORLAGE.x + sx * 130;
    if (blink) fx.leuchten(g, x, VORLAGE.y, 70, 'gold', 0.7);
    tafel(g, x, VORLAGE.y, 80 * zs, 80 * zs, blink ? PALETTE.gold : PALETTE.linie);
    regelZeichen(g, regel, x, VORLAGE.y, zs);
  }

  // Vorlage oben
  tafel(g, VORLAGE.x, VORLAGE.y, 120, 120, PALETTE.linie);
  if (auf) {
    const s = klemmen(1 + a.vorlage.wert * 0.02, 0.2, 1.4);
    fx.leuchten(g, VORLAGE.x, VORLAGE.y, 80, auf.ziel.farbe, 0.6);
    ding(g, auf.ziel, VORLAGE.x, VORLAGE.y, 36 * s);
  }

  // Zeitbalken unter der Vorlage
  const t = z.phase === 'aufgabe' ? rest(z) : 0;
  g.fillStyle = PALETTE.linie;
  kasten(g, 220, 186, 200, 8, 4);
  if (t > 0.02) {
    g.fillStyle = t < 0.3 ? PALETTE.gefahr : PALETTE.hell;
    kasten(g, 220, 186, 200 * t, 8, 4);
  }

  // Antwortfelder unten
  for (let i = 0; i < 4; i++) {
    const m = feldMitte(i);
    const x = m.x + a.wackeln[i].wert * 6;
    let rand: string = PALETTE.linie;
    if (z.phase === 'zeigen' && auf) {
      if (i === auf.richtig) {
        fx.leuchten(g, x, m.y, 70, 'gut', 0.8);
        rand = PALETTE.gut;
      } else if (i === z.gewaehlt) rand = PALETTE.gefahr;
    }
    tafel(g, x, m.y, FELD, FELD, rand);
    if (auf) {
      // nach der Antwort: die anderen Formen schrumpfen, die richtige bleibt groß
      const klein = z.phase === 'zeigen' && i !== auf.richtig ? 1 - 0.4 * easing.raus(klemmen(z.phaseZeit / 0.15, 0, 1)) : 1;
      const auf0 = z.phase === 'zeigen' ? 1 : easing.raus(klemmen(auf.alter / 0.15, 0, 1));
      ding(g, auf.antworten[i], x, m.y, 24 * auf0 * klein);
    } else {
      g.fillStyle = PALETTE.linie;
      kreis(g, x, m.y, 6);
    }
  }

  // Auswahlrahmen in „spieler“
  if (z.phase === 'aufgabe') {
    const h = FELD / 2 + 8;
    g.strokeStyle = farbe('spieler', 1);
    g.lineWidth = 4;
    g.beginPath();
    g.roundRect(a.rahmen.x - h, a.rahmen.y - h, h * 2, h * 2, 12);
    g.stroke();
  }
}

/** Symbol für Titel-Tafel und Map: goldenes Dreieck über vier Farbfeldern (etwa 80 × 80) */
export function symbol(g: Grafik): void {
  g.fillStyle = PALETTE.gold;
  form(g, 'dreieck', 0, -12, 24);
  const farben = ['spieler', 'gold', 'gefahr', 'gut'] as const;
  farben.forEach((f, i) => {
    g.fillStyle = PALETTE[f];
    kasten(g, -38 + i * 20, 22, 16, 16, 4);
  });
}
