/**
 * Das Andere – reine Spielregeln, ohne Zeichnen (testbar mit Vitest). Neudeutung von altem game6 („Click the white box“).
 * Viele gleiche Formen, eine weicht ab: Farbe, Form oder Drehung. Schnell finden und wählen (Klick oder Rahmen + Aktion).
 * Endlos: jede Runde mehr Formen, weniger Zeit und ein feinerer Unterschied (aber immer große Formen).
 * Falsch gewählt oder Zeit vorbei kostet ein Leben (zählt die Hülle).
 */
import type { Zufall } from '../../kern/zufall';
import type { Farbe } from '../../kern/palette';

/** Raster je Runde: [Spalten, Zeilen]; danach bleibt es beim letzten */
export const RASTER: readonly [number, number][] = [
  [3, 2],
  [4, 2],
  [4, 3],
  [5, 3],
  [6, 3],
  [7, 3],
  [8, 3],
];
export const rasterFuer = (runde: number) => RASTER[Math.min(runde, RASTER.length - 1)];
/** Zeit je Runde: Start 3 s, jede Runde 0,12 s weniger, mindestens 1,6 s */
export const ZEIT_START = 3;
export const ZEIT_MINUS = 0.12;
export const ZEIT_MIN = 1.6;
export const zeitFuer = (runde: number) => Math.max(ZEIT_MIN, ZEIT_START - ZEIT_MINUS * runde);
/** Stufe des Unterschieds: alle 3 Runden feiner, die feinste ab Runde 7 (Index 6) */
export const stufeFuer = (runde: number) => Math.min(2, Math.floor(runde / 3));
export const FELD = { x: 60, y: 76, b: 520, h: 228 };
export const GROESSE = 18;
export const ERSCHEINEN = 0.3;
/** die erste Runde erscheint langsamer (Zeit zum Ankommen) */
export const ANLAUF = 2;
export const NACHHER = 0.75;
export const SPERRE = 0.4;
/** Punkte: bis 40 % der Zeit 3, bis 75 % 2, sonst 1 */
export const SCHNELL = 0.4;
export const GUT = 0.75;

export type Form = 'kreis' | 'kasten' | 'dreieck' | 'stern' | 'tropfen';
export interface Aussehen {
  form: Form;
  farbe: Farbe;
  deckkraft: number;
  /** Drehung in Grad */
  drehung: number;
}
export type Merkmal = 'farbe' | 'form' | 'drehung';

/** Unterschiede je Merkmal, vom groben zum feinen (3 Stufen; die feinste vierte ist auf Wunsch weggefallen) */
export const STUFEN: Record<Merkmal, [Partial<Aussehen>, Partial<Aussehen>][]> = {
  farbe: [
    [{ farbe: 'hell' }, { farbe: 'gold' }],
    [{ farbe: 'spieler' }, { farbe: 'hell' }],
    [{ farbe: 'gut' }, { farbe: 'spieler' }],
  ],
  form: [
    [{ form: 'kreis' }, { form: 'dreieck' }],
    [{ form: 'kasten' }, { form: 'kreis' }],
    [{ form: 'stern' }, { form: 'dreieck' }],
  ],
  drehung: [
    [{ drehung: 0 }, { drehung: 180 }],
    [{ drehung: 0 }, { drehung: 90 }],
    [{ drehung: 0 }, { drehung: 45 }],
  ],
};

export interface Ziel {
  x: number;
  y: number;
}

export type Phase = 'erscheint' | 'suchen' | 'gefunden' | 'verpasst';

export interface Zustand {
  phase: Phase;
  phaseZeit: number;
  runde: number;
  /** Zeit dieser Runde (s) */
  zeit: number;
  /** Merkmale der laufenden Dreiergruppe */
  reihe: Merkmal[];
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
  | { art: 'verpasst'; i: number };

type Quelle = Pick<Zufall, 'bereich' | 'ganz' | 'chance' | 'wahl'>;

/** Merkmal einer Runde: wechselt in jeder Dreiergruppe (Reihenfolge zufällig) */
function merkmalFuer(z: { runde: number; reihe: Merkmal[] }, zufall: Quelle): Merkmal {
  if (z.runde % 3 === 0 || z.reihe.length === 0) {
    const m: Merkmal[] = ['farbe', 'form', 'drehung'];
    for (let i = m.length - 1; i > 0; i--) {
      const j = zufall.ganz(0, i);
      [m[i], m[j]] = [m[j], m[i]];
    }
    z.reihe = m;
  }
  return z.reihe[z.runde % 3];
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
  const tausch = zufall.chance(0.5) && merkmal !== 'drehung';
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

function rundeStarten(z: Zustand, zufall: Quelle): void {
  const [s, r] = rasterFuer(z.runde);
  z.spalten = s;
  z.zeilen = r;
  z.orte = orteFuer(s, r, zufall);
  z.anders = zufall.ganz(0, s * r - 1);
  z.merkmal = merkmalFuer(z, zufall);
  const a = aussehenFuer(z.merkmal, stufeFuer(z.runde), zufall);
  z.normal = a.normal;
  z.abweichung = a.abweichung;
  z.zeit = zeitFuer(z.runde);
  z.fehlgriffe = 0;
  z.sperre = 0;
  z.rahmen = Math.min(z.rahmen, s * r - 1);
  z.phase = 'erscheint';
  z.phaseZeit = 0;
}

export function neuerZustand(zufall: Quelle): Zustand {
  const z: Zustand = {
    phase: 'erscheint',
    phaseZeit: 0,
    runde: 0,
    zeit: ZEIT_START,
    reihe: [],
    spalten: 0,
    zeilen: 0,
    orte: [],
    anders: 0,
    merkmal: 'farbe',
    normal: GRUND,
    abweichung: GRUND,
    rahmen: 0,
    sperre: 0,
    fehlgriffe: 0,
    ergebnisse: [],
    punkte: 0,
  };
  rundeStarten(z, zufall);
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

export function punkteFuer(anteil: number, fehlgriffe: number): number {
  const p = anteil <= SCHNELL ? 3 : anteil <= GUT ? 2 : 1;
  return Math.max(1, p - fehlgriffe);
}

/**
 * Ein fester Schritt. `richtung` bewegt den Rahmen, `wahl` = gewählte Form (Index) oder null.
 * Tastatur: wahl = z.rahmen bei Aktion; Maus: Index unter dem Zeiger.
 */
export function schritt(
  z: Zustand,
  dt: number,
  richtung: { x: number; y: number },
  wahl: number | null,
  zufall: Quelle,
): Ereignis[] {
  const ev: Ereignis[] = [];
  z.phaseZeit += dt;
  z.sperre = Math.max(0, z.sperre - dt);
  if (richtung.x || richtung.y) rahmenBewegen(z, richtung.x, richtung.y);
  switch (z.phase) {
    case 'erscheint':
      if (z.phaseZeit >= (z.runde === 0 ? ANLAUF : ERSCHEINEN)) {
        z.phase = 'suchen';
        z.phaseZeit = 0;
      }
      break;
    case 'suchen':
      if (wahl !== null && wahl >= 0 && z.sperre <= 0) {
        if (wahl === z.anders) {
          const p = punkteFuer(z.phaseZeit / z.zeit, z.fehlgriffe);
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
      } else if (z.phaseZeit >= z.zeit) {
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
        rundeStarten(z, zufall);
        ev.push({ art: 'neu', runde: z.runde });
      }
      break;
  }
  return ev;
}

/**
 * Sterne-Schwellen (endlos, T-104): 1 Stern leicht, 3 Sterne für einen guten Spieler nach etwa 60–90 s.
 * Runde 3/2/1 Punkte (Fehlgriff −1). Demo: ~31 nach 30 s, ~51 nach 60 s, ~72 nach 90 s.
 */
export const STERNE: [number, number, number] = [15, 35, 60];
