/**
 * Das Andere – reine Spielregeln, ohne Zeichnen (testbar mit Vitest). Neudeutung von altem game6 („Click the white box“).
 * Viele gleiche Formen, eine weicht ab: Farbe, Form oder Drehung. Schnell finden und wählen (Klick oder Rahmen + Aktion).
 * 10 Runden; jede Runde mehr Formen und ein feinerer Unterschied (aber immer große Formen).
 */
import type { Zufall } from '../../kern/zufall';
import type { Farbe } from '../../kern/palette';

export const RUNDEN = 10;
/** Raster je Runde: [Spalten, Zeilen] */
export const RASTER: readonly [number, number][] = [
  [3, 2],
  [4, 2],
  [4, 3],
  [5, 3],
  [6, 3],
  [6, 3],
  [7, 3],
  [7, 3],
  [8, 3],
  [8, 3],
];
export const FELD = { x: 60, y: 76, b: 520, h: 228 };
export const GROESSE = 18;
export const ZEIT = 4.2;
export const ERSCHEINEN = 0.3;
export const NACHHER = 0.75;
export const SPERRE = 0.4;
export const SCHNELL = 1.5;
export const GUT = 3;

export type Form = 'kreis' | 'kasten' | 'dreieck' | 'stern' | 'rund' | 'tropfen';
export interface Aussehen {
  form: Form;
  farbe: Farbe;
  deckkraft: number;
  /** Drehung in Grad */
  drehung: number;
}
export type Merkmal = 'farbe' | 'form' | 'drehung';

/** Unterschiede je Merkmal, vom groben zum feinen */
export const STUFEN: Record<Merkmal, [Partial<Aussehen>, Partial<Aussehen>][]> = {
  farbe: [
    [{ farbe: 'hell' }, { farbe: 'gold' }],
    [{ farbe: 'spieler' }, { farbe: 'hell' }],
    [{ farbe: 'gut' }, { farbe: 'spieler' }],
    [{ farbe: 'hell' }, { farbe: 'hell', deckkraft: 0.62 }],
  ],
  form: [
    [{ form: 'kreis' }, { form: 'dreieck' }],
    [{ form: 'kasten' }, { form: 'kreis' }],
    [{ form: 'stern' }, { form: 'dreieck' }],
    [{ form: 'kasten' }, { form: 'rund' }],
  ],
  drehung: [
    [{ drehung: 0 }, { drehung: 180 }],
    [{ drehung: 0 }, { drehung: 90 }],
    [{ drehung: 0 }, { drehung: 45 }],
    [{ drehung: 0 }, { drehung: 25 }],
  ],
};

export interface Ziel {
  x: number;
  y: number;
}

export type Phase = 'erscheint' | 'suchen' | 'gefunden' | 'verpasst' | 'ende';

export interface Zustand {
  phase: Phase;
  phaseZeit: number;
  runde: number;
  spalten: number;
  zeilen: number;
  orte: Ziel[];
  anders: number;
  merkmal: Merkmal;
  normal: Aussehen;
  abweichung: Aussehen;
  rahmen: number;
  sperre: number;
  /** Fehlgriffe in dieser Runde */
  fehlgriffe: number;
  ergebnisse: { punkte: number; zeit: number | null }[];
  punkte: number;
}

export type Ereignis =
  | { art: 'neu'; runde: number }
  | { art: 'gefunden'; i: number; zeit: number; punkte: number }
  | { art: 'falsch'; i: number }
  | { art: 'verpasst'; i: number }
  | { art: 'ende'; punkte: number };

type Quelle = Pick<Zufall, 'bereich' | 'ganz' | 'chance' | 'wahl'>;

/** Merkmal und Stufe einer Runde: Merkmal wechselt (Reihenfolge zufällig je Dreiergruppe), Stufe steigt alle 3 Runden */
export function plan(zufall: Quelle): { merkmal: Merkmal; stufe: number }[] {
  const out: { merkmal: Merkmal; stufe: number }[] = [];
  for (let g = 0; g < 4; g++) {
    const m: Merkmal[] = ['farbe', 'form', 'drehung'];
    for (let i = m.length - 1; i > 0; i--) {
      const j = zufall.ganz(0, i);
      [m[i], m[j]] = [m[j], m[i]];
    }
    for (const x of m) if (out.length < RUNDEN) out.push({ merkmal: x, stufe: Math.min(3, g) });
  }
  return out;
}

const GRUND: Aussehen = { form: 'kasten', farbe: 'hell', deckkraft: 1, drehung: 0 };
const GRUND_FORMEN: Form[] = ['kreis', 'kasten', 'stern', 'tropfen'];
const GRUND_FARBEN: Farbe[] = ['hell', 'spieler', 'gold', 'gut'];

/** Aussehen für eine Runde: Grundform/-farbe zufällig, dann das Merkmal gezielt unterschiedlich */
export function aussehenFuer(merkmal: Merkmal, stufe: number, zufall: Quelle): { normal: Aussehen; abweichung: Aussehen } {
  const basis: Aussehen = { ...GRUND, form: zufall.wahl(GRUND_FORMEN), farbe: zufall.wahl(GRUND_FARBEN) };
  // Drehung braucht eine Form ohne Symmetrie
  if (merkmal === 'drehung') basis.form = zufall.chance(0.5) ? 'tropfen' : 'dreieck';
  if (merkmal === 'farbe' && basis.form === 'tropfen') basis.form = 'kreis';
  const [a, b] = STUFEN[merkmal][stufe];
  const tausch = zufall.chance(0.5) && merkmal !== 'drehung' && !(merkmal === 'farbe' && stufe === 3);
  const normal = { ...basis, ...(tausch ? b : a) };
  const abweichung = { ...basis, ...(tausch ? a : b) };
  if (merkmal === 'drehung') {
    const grund = zufall.wahl([0, 90, 180, 270]);
    normal.drehung = grund;
    abweichung.drehung = grund + (zufall.chance(0.5) ? 1 : -1) * (b.drehung ?? 0);
  }
  return { normal, abweichung };
}

export function orteFuer(spalten: number, zeilen: number, zufall: Quelle): Ziel[] {
  const zb = FELD.b / spalten;
  const zh = FELD.h / zeilen;
  const spiel = Math.min(zb, zh) / 2 - GROESSE - 6;
  const orte: Ziel[] = [];
  for (let r = 0; r < zeilen; r++)
    for (let c = 0; c < spalten; c++)
      orte.push({
        x: Math.round(FELD.x + zb * (c + 0.5) + zufall.bereich(-spiel, spiel)),
        y: Math.round(FELD.y + zh * (r + 0.5) + zufall.bereich(-spiel, spiel)),
      });
  return orte;
}

function rundeStarten(z: Zustand, p: { merkmal: Merkmal; stufe: number }, zufall: Quelle): void {
  const [s, r] = RASTER[z.runde];
  z.spalten = s;
  z.zeilen = r;
  z.orte = orteFuer(s, r, zufall);
  z.anders = zufall.ganz(0, s * r - 1);
  z.merkmal = p.merkmal;
  const a = aussehenFuer(p.merkmal, p.stufe, zufall);
  z.normal = a.normal;
  z.abweichung = a.abweichung;
  z.fehlgriffe = 0;
  z.sperre = 0;
  z.rahmen = Math.min(z.rahmen, s * r - 1);
  z.phase = 'erscheint';
  z.phaseZeit = 0;
}

export function neuerZustand(zufall: Quelle): Zustand & { plan: { merkmal: Merkmal; stufe: number }[] } {
  const p = plan(zufall);
  const z = {
    phase: 'erscheint' as Phase,
    phaseZeit: 0,
    runde: 0,
    spalten: 0,
    zeilen: 0,
    orte: [],
    anders: 0,
    merkmal: 'farbe' as Merkmal,
    normal: GRUND,
    abweichung: GRUND,
    rahmen: 0,
    sperre: 0,
    fehlgriffe: 0,
    ergebnisse: [],
    punkte: 0,
    plan: p,
  };
  rundeStarten(z, p[0], zufall);
  z.rahmen = Math.floor(z.zeilen / 2) * z.spalten + Math.floor(z.spalten / 2);
  return z;
}

/** Form unter dem Zeiger (oder -1) */
export function formAn(z: Zustand, x: number, y: number): number {
  let beste = -1;
  let d = (GROESSE + 12) ** 2;
  z.orte.forEach((o, i) => {
    const e = (o.x - x) ** 2 + (o.y - y) ** 2;
    if (e < d) {
      d = e;
      beste = i;
    }
  });
  return beste;
}

/** Rahmen mit Richtung bewegen (Raster, am Rand umlaufend) */
export function rahmenBewegen(z: Zustand, dx: number, dy: number): void {
  const c = z.rahmen % z.spalten;
  const r = Math.floor(z.rahmen / z.spalten);
  const nc = (c + dx + z.spalten) % z.spalten;
  const nr = (r + dy + z.zeilen) % z.zeilen;
  z.rahmen = nr * z.spalten + nc;
}

export function punkteFuer(zeit: number, fehlgriffe: number): number {
  const p = zeit <= SCHNELL ? 3 : zeit <= GUT ? 2 : 1;
  return Math.max(1, p - fehlgriffe);
}

/**
 * Ein fester Schritt. `richtung` bewegt den Rahmen, `wahl` = gewählte Form (Index) oder null.
 * Tastatur: wahl = z.rahmen bei Aktion; Maus: Index unter dem Zeiger.
 */
export function schritt(
  z: Zustand & { plan: { merkmal: Merkmal; stufe: number }[] },
  dt: number,
  richtung: { x: number; y: number },
  wahl: number | null,
  zufall: Quelle,
): Ereignis[] {
  const ev: Ereignis[] = [];
  if (z.phase === 'ende') return ev;
  z.phaseZeit += dt;
  z.sperre = Math.max(0, z.sperre - dt);
  if (richtung.x || richtung.y) rahmenBewegen(z, richtung.x, richtung.y);
  switch (z.phase) {
    case 'erscheint':
      if (z.phaseZeit >= ERSCHEINEN) {
        z.phase = 'suchen';
        z.phaseZeit = 0;
      }
      break;
    case 'suchen':
      if (wahl !== null && wahl >= 0 && z.sperre <= 0) {
        if (wahl === z.anders) {
          const p = punkteFuer(z.phaseZeit, z.fehlgriffe);
          z.punkte += p;
          z.ergebnisse.push({ punkte: p, zeit: z.phaseZeit });
          ev.push({ art: 'gefunden', i: wahl, zeit: z.phaseZeit, punkte: p });
          z.phase = 'gefunden';
          z.phaseZeit = 0;
        } else {
          z.fehlgriffe++;
          z.sperre = SPERRE;
          ev.push({ art: 'falsch', i: wahl });
        }
      } else if (z.phaseZeit >= ZEIT) {
        z.ergebnisse.push({ punkte: 0, zeit: null });
        ev.push({ art: 'verpasst', i: z.anders });
        z.phase = 'verpasst';
        z.phaseZeit = 0;
      }
      break;
    case 'gefunden':
    case 'verpasst':
      if (z.phaseZeit >= (z.phase === 'verpasst' ? NACHHER + 0.3 : NACHHER)) {
        z.runde++;
        if (z.runde >= RUNDEN) {
          z.phase = 'ende';
          z.phaseZeit = 0;
          ev.push({ art: 'ende', punkte: z.punkte });
        } else {
          rundeStarten(z, z.plan[z.runde], zufall);
          ev.push({ art: 'neu', runde: z.runde });
        }
      }
      break;
  }
  return ev;
}

/**
 * Sterne-Schwellen: je Runde 3 (bis 1,5 s), 2 (bis 3 s) oder 1 Punkt, je Fehlgriff 1 weniger (mindestens 1); verpasst = 0.
 * Höchstens 30. 12 = meist gefunden, 20 = meist unter 3 s, 26 = fast immer unter 1,5 s.
 */
export const STERNE: [number, number, number] = [12, 20, 26];
