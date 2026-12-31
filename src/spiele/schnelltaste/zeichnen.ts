import type { Grafik } from '../../kern/buehne';
import { easing, Feder, klemmen, type Effekte } from '../../kern/effekte';
import { kasten, kreis } from '../../kern/formen';
import { type Farbe, PALETTE } from '../../kern/palette';
import { type Art, FELDER, MITTE, restZeit, type Richtung, RICHTUNGEN, type Zustand } from './logik';

/** Was nur fürs Aussehen zählt, getrennt von den Regeln. */
export interface Ansicht {
  /** je Feld: Aufleuchten nach Druck (1 → 0) und dessen Farbe */
  feldLicht: number[];
  feldFarbe: Farbe[];
  feldFedern: Feder[];
  pfeilFeder: Feder;
  /** Feld unter dem Mauszeiger */
  zeigerFeld: Richtung | null;
  zeit: number;
}

export function neueAnsicht(): Ansicht {
  return {
    feldLicht: [0, 0, 0, 0],
    feldFarbe: ['spieler', 'spieler', 'spieler', 'spieler'],
    feldFedern: RICHTUNGEN.map(() => new Feder(0, 420, 14)),
    pfeilFeder: new Feder(0, 380, 13),
    zeigerFeld: null,
    zeit: 0,
  };
}

export function ansichtSchritt(a: Ansicht, dt: number): void {
  a.zeit += dt;
  a.feldLicht = a.feldLicht.map((v) => Math.max(0, v - dt * 2.2));
  a.feldFedern.forEach((f) => f.schritt(dt));
  a.pfeilFeder.schritt(dt);
}

export function artFarbe(art: Art | null): Farbe {
  switch (art) {
    case 'schnell':
      return 'gold';
    case 'gut':
      return 'gut';
    case 'langsam':
      return 'hell';
    case null:
      return 'linie';
    default:
      return 'gefahr';
  }
}

/** Pfeil zentriert auf (0, 0), zeigt nach `r`, Größe = halbe Länge */
export function pfeil(g: Grafik, r: Richtung, groesse: number): void {
  g.save();
  g.rotate((r * Math.PI) / 2);
  const s = groesse / 32;
  g.scale(s, s);
  // Schaft und Spitze (nach oben gezeichnet, dann gedreht)
  kasten(g, -9, -6, 18, 38, 4);
  g.beginPath();
  g.moveTo(0, -32);
  g.lineTo(28, -2);
  g.lineTo(-28, -2);
  g.closePath();
  g.fill();
  g.restore();
}

export function zeichnen(g: Grafik, z: Zustand, a: Ansicht, fx: Effekte): void {
  const letztes = z.ergebnisse[z.ergebnisse.length - 1];
  const imErgebnis = z.phase === 'ergebnis';

  // Vier Felder (für die Maus, leuchten auch bei Tasten auf)
  for (const r of RICHTUNGEN) {
    const f = FELDER[r];
    const [qb, qh] = a.feldFedern[r].quetschung();
    const licht = a.feldLicht[r];
    g.save();
    g.translate(f.x + f.b / 2, f.y + f.h / 2);
    g.scale(qb, qh);
    const rand: Farbe = licht > 0.5 ? a.feldFarbe[r] : a.zeigerFeld === r ? 'spieler' : 'linie';
    g.fillStyle = PALETTE[rand];
    kasten(g, -f.b / 2, -f.h / 2, f.b, f.h, 8);
    g.fillStyle = licht > 0.5 ? PALETTE[a.feldFarbe[r]] : PALETTE.tiefe;
    kasten(g, -f.b / 2 + 4, -f.h / 2 + 4, f.b - 8, f.h - 8, 6);
    g.fillStyle = licht > 0.5 ? PALETTE.nacht : a.zeigerFeld === r ? PALETTE.spieler : PALETTE.linie;
    pfeil(g, r, 20);
    g.restore();
    if (licht > 0.5) fx.leuchten(g, f.x + f.b / 2, f.y + f.h / 2, 70, a.feldFarbe[r], 0.5 * licht);
  }

  // Mitte: Scheibe, Zeit-Ring, Pfeil
  const { x, y } = MITTE;
  g.fillStyle = PALETTE.linie;
  kreis(g, x, y, 50);
  g.fillStyle = PALETTE.tiefe;
  kreis(g, x, y, 46);

  if (z.phase === 'zeigt') {
    const rest = restZeit(z);
    g.strokeStyle = rest < 0.3 ? PALETTE.gefahr : PALETTE.hell;
    g.lineWidth = 4;
    g.lineCap = 'round';
    g.beginPath();
    g.arc(x, y, 58, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * rest);
    g.stroke();
  }

  const richtung = z.folge[z.nr];
  if (z.phase === 'zeigt' || (imErgebnis && letztes && letztes.art !== 'fehlstart')) {
    const f: Farbe = z.phase === 'zeigt' ? 'hell' : artFarbe(letztes.art);
    // Erscheinen sehr schnell (0,06 s), damit die Reaktionszeit fair bleibt
    const t = z.phase === 'zeigt' ? klemmen(z.phaseZeit / 0.06, 0, 1) : 1;
    const weg = z.phase === 'ergebnis' ? easing.rein(klemmen((z.phaseZeit - 0.3) / 0.3, 0, 1)) : 0;
    const s = (0.7 + 0.3 * t) * (1 - weg) * (1 + a.pfeilFeder.wert * 0.4);
    if (s > 0.01) {
      fx.leuchten(g, x, y, 70, f === 'hell' ? 'spieler' : f, 0.55);
      g.save();
      g.translate(x, y);
      g.scale(s, s);
      g.fillStyle = PALETTE[f];
      pfeil(g, richtung, 34);
      g.restore();
    }
  } else if (z.phase === 'warten') {
    // Bereit: ruhiger Punkt, der langsam atmet
    const puls = 0.5 + 0.5 * Math.sin(a.zeit * 5);
    g.fillStyle = PALETTE.linie;
    kreis(g, x, y, 8 + 2 * puls);
  } else if (imErgebnis && letztes?.art === 'fehlstart') {
    const s = 1 - easing.rein(klemmen((z.phaseZeit - 0.3) / 0.3, 0, 1));
    g.fillStyle = PALETTE.gefahr;
    if (s > 0.01) kasten(g, x - 24 * s, y - 6 * s, 48 * s, 12 * s, 6 * s);
  }

  // Verlauf oben rechts: die letzten VERLAUF Pfeile, Farbe = wie schnell (gold, grün, hell, rot); rechts der aktuelle
  const b = 10;
  const abstand = 6;
  const x0 = 640 - 24 - VERLAUF * (b + abstand) + abstand;
  const start = Math.max(0, z.nr + 1 - VERLAUF);
  for (let k = 0; k < VERLAUF; k++) {
    const i = start + k;
    const e = z.ergebnisse[i];
    g.fillStyle = PALETTE[e ? artFarbe(e.art) : i === z.nr && z.phase === 'zeigt' ? 'spieler' : 'linie'];
    kasten(g, x0 + k * (b + abstand), 25, b, b, 2);
  }
}

/** so viele Pfeile zeigt der Verlauf oben rechts */
const VERLAUF = 10;

/** Symbol für Titel-Tafel und Map: Pfeil nach rechts in der Scheibe, darunter die vier Felder angedeutet (etwa 80 × 80) */
export function symbol(g: Grafik): void {
  g.fillStyle = PALETTE.linie;
  kasten(g, -12, -44, 24, 16, 4);
  kasten(g, -12, 28, 24, 16, 4);
  kasten(g, -44, -8, 16, 16, 4);
  g.fillStyle = PALETTE.gold;
  kasten(g, 28, -8, 16, 16, 4);
  g.fillStyle = PALETTE.linie;
  kreis(g, 0, 0, 24);
  g.fillStyle = PALETTE.tiefe;
  kreis(g, 0, 0, 20);
  g.fillStyle = PALETTE.hell;
  pfeil(g, 1, 15);
}
