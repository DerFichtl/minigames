/**
 * Schnelltaste – reine Spielregeln, ohne Zeichnen (testbar mit Vitest).
 * Nach einer kurzen, zufälligen Wartezeit erscheint ein Pfeil. Der Spieler drückt so schnell wie möglich
 * die passende Richtung (Pfeiltaste/WASD) oder klickt das Feld in diese Richtung.
 * Endlos (T-104): die Zeit je Pfeil sinkt stetig bis ZEIT_MIN; falsch, zu spät oder Fehlstart kostet ein Leben.
 */
import type { Zufall } from '../../kern/zufall';

/** 0 = oben, 1 = rechts, 2 = unten, 3 = links */
export type Richtung = 0 | 1 | 2 | 3;
export const RICHTUNGEN: readonly Richtung[] = [0, 1, 2, 3];
export const VEKTOR: Record<Richtung, { x: number; y: number }> = {
  0: { x: 0, y: -1 },
  1: { x: 1, y: 0 },
  2: { x: 0, y: 1 },
  3: { x: -1, y: 0 },
};

/** Wartezeit vor jedem Pfeil (zufällig, damit man nicht vorausdrücken kann) */
export const WARTEN_MIN = 0.7;
export const WARTEN_MAX = 1.6;
/** Drücken in den ersten Augenblicken der Wartezeit zählt noch nicht als Fehlstart */
export const NACHLAUF = 0.3;
/** am Anfang: so lange zählt kein Drücken (bereit machen) */
export const START_SPERRE = 1.0;
/** Reaktionszeit-Stufen (s): schnell = 3 Punkte, gut = 2, sonst 1, nach ZEIT_MAX = 0 */
export const SCHNELL = 0.45;
export const GUT = 0.75;
/** Zeit für den ersten Pfeil; je Pfeil ZEIT_MINUS weniger, nie unter ZEIT_MIN */
export const ZEIT_MAX = 2;
export const ZEIT_MINUS = 0.045;
export const ZEIT_MIN = 0.5;
export const ERGEBNIS_DAUER = 0.6;
/** nach einem Fehler etwas länger Pause (Leben-Verlust sehen) */
export const FEHLER_DAUER = 1.4;

export const zeitFuer = (nr: number): number => Math.max(ZEIT_MIN, ZEIT_MAX - ZEIT_MINUS * nr);

export type Art = 'schnell' | 'gut' | 'langsam' | 'falsch' | 'fehlstart' | 'zeit';

export interface Ergebnis {
  art: Art;
  /** Reaktionszeit in s (nur bei schnell/gut/langsam/falsch) */
  zeit: number | null;
  punkte: number;
  /** was gedrückt wurde (falls etwas) */
  gewaehlt: Richtung | null;
}

export type Phase = 'warten' | 'zeigt' | 'ergebnis';

export interface Zustand {
  phase: Phase;
  phaseZeit: number;
  wartezeit: number;
  /** Pfeile bisher und der aktuelle (wächst endlos; zufällig, nie dreimal gleich hintereinander) */
  folge: Richtung[];
  nr: number;
  ergebnisse: Ergebnis[];
  punkte: number;
}

export type Ereignis =
  | { art: 'pfeil'; richtung: Richtung; nr: number }
  | { art: 'ergebnis'; ergebnis: Ergebnis; richtung: Richtung; nr: number };

type Zufallsquelle = Pick<Zufall, 'bereich' | 'ganz'>;

/** nächster Pfeil: zufällig, nie dreimal dieselbe Richtung hintereinander */
export function naechsterPfeil(folge: Richtung[], zufall: Zufallsquelle): Richtung {
  const n = folge.length;
  let r = zufall.ganz(0, 3) as Richtung;
  if (n >= 2 && folge[n - 1] === r && folge[n - 2] === r) r = ((r + zufall.ganz(1, 3)) % 4) as Richtung;
  return r;
}

export function neuerZustand(zufall: Zufallsquelle): Zustand {
  return {
    phase: 'warten',
    phaseZeit: 0,
    wartezeit: START_SPERRE + zufall.bereich(WARTEN_MIN, WARTEN_MAX),
    folge: [naechsterPfeil([], zufall)],
    nr: 0,
    ergebnisse: [],
    punkte: 0,
  };
}

export function punkteFuer(zeit: number): { art: Art; punkte: number } {
  if (zeit <= SCHNELL) return { art: 'schnell', punkte: 3 };
  if (zeit <= GUT) return { art: 'gut', punkte: 2 };
  return { art: 'langsam', punkte: 1 };
}

/** aktueller Pfeil (oder null, wenn gerade keiner gilt) */
export function aktuell(z: Zustand): Richtung | null {
  return z.folge[z.nr] ?? null;
}

/** Restzeit des gezeigten Pfeils, 0–1 */
export function restZeit(z: Zustand): number {
  return z.phase === 'zeigt' ? Math.max(0, 1 - z.phaseZeit / zeitFuer(z.nr)) : 1;
}

function wechsel(z: Zustand, p: Phase): void {
  z.phase = p;
  z.phaseZeit = 0;
}

function abschliessen(z: Zustand, e: Ergebnis, ev: Ereignis[]): void {
  z.ergebnisse.push(e);
  z.punkte += e.punkte;
  ev.push({ art: 'ergebnis', ergebnis: e, richtung: z.folge[z.nr], nr: z.nr });
  wechsel(z, 'ergebnis');
}

/**
 * Ein fester Schritt. `wahl` = in diesem Schritt neu gewählte Richtung (Taste oder Feld-Klick), sonst null.
 * Die Reaktionszeit zählt ab dem Schritt, in dem der Pfeil erscheint.
 */
export function schritt(z: Zustand, dt: number, wahl: Richtung | null, zufall: Zufallsquelle): Ereignis[] {
  const ev: Ereignis[] = [];
  z.phaseZeit += dt;
  switch (z.phase) {
    case 'warten':
      if (wahl !== null && z.phaseZeit > (z.nr === 0 ? START_SPERRE : NACHLAUF)) {
        abschliessen(z, { art: 'fehlstart', zeit: null, punkte: 0, gewaehlt: wahl }, ev);
      } else if (z.phaseZeit >= z.wartezeit) {
        wechsel(z, 'zeigt');
        ev.push({ art: 'pfeil', richtung: z.folge[z.nr], nr: z.nr });
      }
      break;
    case 'zeigt': {
      const zeit = z.phaseZeit;
      if (wahl !== null) {
        if (wahl === z.folge[z.nr]) abschliessen(z, { ...punkteFuer(zeit), zeit, gewaehlt: wahl }, ev);
        else abschliessen(z, { art: 'falsch', zeit, punkte: 0, gewaehlt: wahl }, ev);
      } else if (zeit >= zeitFuer(z.nr)) {
        abschliessen(z, { art: 'zeit', zeit: null, punkte: 0, gewaehlt: null }, ev);
      }
      break;
    }
    case 'ergebnis': {
      const letzte = z.ergebnisse[z.ergebnisse.length - 1];
      const dauer = letzte && letzte.punkte === 0 ? FEHLER_DAUER : ERGEBNIS_DAUER;
      if (z.phaseZeit >= dauer) {
        z.nr++;
        z.folge.push(naechsterPfeil(z.folge, zufall));
        z.wartezeit = zufall.bereich(WARTEN_MIN, WARTEN_MAX);
        wechsel(z, 'warten');
      }
      break;
    }
  }
  return ev;
}

/** Richtung aus einem Tastendruck (nur eine Achse) */
export function richtungAus(v: { x: number; y: number }): Richtung | null {
  if (v.x === 0 && v.y < 0) return 0;
  if (v.x > 0 && v.y === 0) return 1;
  if (v.x === 0 && v.y > 0) return 2;
  if (v.x < 0 && v.y === 0) return 3;
  return null;
}

/** Fehler: falsch, zu spät oder Fehlstart (kostet ein Leben) */
export const istFehler = (a: Art): boolean => a === 'falsch' || a === 'zeit' || a === 'fehlstart';

/**
 * Sterne-Schwellen: je Pfeil 3 (bis 0,45 s), 2 (bis 0,75 s) oder 1 Punkt, ohne Ende.
 * 15 = ein paar Pfeile (leicht), 50 = gut eine Minute solide, 90 = schnell über ca. 60–75 s.
 */
export const STERNE: [number, number, number] = [15, 50, 90];

// ——— Felder für die Maus (auch Trefferprüfung, darum hier) ———
export const MITTE = { x: 320, y: 190 };
export interface Feld {
  x: number;
  y: number;
  b: number;
  h: number;
}
export const FELDER: Record<Richtung, Feld> = {
  0: { x: 260, y: 50, b: 120, h: 80 },
  1: { x: 400, y: 150, b: 130, h: 80 },
  2: { x: 260, y: 250, b: 120, h: 80 },
  3: { x: 110, y: 150, b: 130, h: 80 },
};

/** Feld unter dem Zeiger (oder null) */
export function feldAn(x: number, y: number): Richtung | null {
  for (const r of RICHTUNGEN) {
    const f = FELDER[r];
    if (x >= f.x && x <= f.x + f.b && y >= f.y && y <= f.y + f.h) return r;
  }
  return null;
}
