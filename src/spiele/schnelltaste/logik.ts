/**
 * Schnelltaste – reine Spielregeln, ohne Zeichnen (testbar mit Vitest).
 * Nach einer kurzen, zufälligen Wartezeit erscheint ein Pfeil. Der Spieler drückt so schnell wie möglich
 * die passende Richtung (Pfeiltaste/WASD) oder klickt das Feld in diese Richtung. 10 Pfeile.
 */
import type { Zufall } from '../../kern/zufall';

export const PFEILE = 10;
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
export const NACHLAUF = 0.15;
/** Reaktionszeit-Stufen (s): schnell = 3 Punkte, gut = 2, sonst 1, nach ZEIT_MAX = 0 */
export const SCHNELL = 0.45;
export const GUT = 0.75;
export const ZEIT_MAX = 2;
export const ERGEBNIS_DAUER = 0.6;

export type Art = 'schnell' | 'gut' | 'langsam' | 'falsch' | 'fehlstart' | 'zeit';

export interface Ergebnis {
  art: Art;
  /** Reaktionszeit in s (nur bei schnell/gut/langsam/falsch) */
  zeit: number | null;
  punkte: number;
  /** was gedrückt wurde (falls etwas) */
  gewaehlt: Richtung | null;
}

export type Phase = 'warten' | 'zeigt' | 'ergebnis' | 'fertig';

export interface Zustand {
  phase: Phase;
  phaseZeit: number;
  wartezeit: number;
  /** Reihenfolge der Pfeile: jede Richtung mindestens zweimal (der alte Fehler: eine Taste kam nie) */
  folge: Richtung[];
  nr: number;
  ergebnisse: Ergebnis[];
  punkte: number;
}

export type Ereignis =
  | { art: 'pfeil'; richtung: Richtung; nr: number }
  | { art: 'ergebnis'; ergebnis: Ergebnis; richtung: Richtung; nr: number }
  | { art: 'ende'; punkte: number };

type Zufallsquelle = Pick<Zufall, 'bereich' | 'ganz'>;

/** 10 Pfeile: jede Richtung zweimal, dazu zwei zufällige, gemischt; nie dreimal dieselbe hintereinander */
export function neueFolge(zufall: Zufallsquelle): Richtung[] {
  for (;;) {
    const f: Richtung[] = [...RICHTUNGEN, ...RICHTUNGEN];
    while (f.length < PFEILE) f.push(zufall.ganz(0, 3) as Richtung);
    for (let i = f.length - 1; i > 0; i--) {
      const j = zufall.ganz(0, i);
      [f[i], f[j]] = [f[j], f[i]];
    }
    if (!f.some((r, i) => i >= 2 && r === f[i - 1] && r === f[i - 2])) return f;
  }
}

export function neuerZustand(zufall: Zufallsquelle): Zustand {
  return {
    phase: 'warten',
    phaseZeit: 0,
    wartezeit: zufall.bereich(WARTEN_MIN, WARTEN_MAX),
    folge: neueFolge(zufall),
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
  return z.nr < PFEILE ? z.folge[z.nr] : null;
}

/** Restzeit des gezeigten Pfeils, 0–1 */
export function restZeit(z: Zustand): number {
  return z.phase === 'zeigt' ? Math.max(0, 1 - z.phaseZeit / ZEIT_MAX) : 1;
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
  if (z.phase === 'fertig') return ev;
  z.phaseZeit += dt;
  switch (z.phase) {
    case 'warten':
      if (wahl !== null && z.phaseZeit > NACHLAUF) {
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
      } else if (zeit >= ZEIT_MAX) {
        abschliessen(z, { art: 'zeit', zeit: null, punkte: 0, gewaehlt: null }, ev);
      }
      break;
    }
    case 'ergebnis':
      if (z.phaseZeit >= ERGEBNIS_DAUER) {
        z.nr++;
        if (z.nr >= PFEILE) {
          wechsel(z, 'fertig');
          ev.push({ art: 'ende', punkte: z.punkte });
        } else {
          z.wartezeit = zufall.bereich(WARTEN_MIN, WARTEN_MAX);
          wechsel(z, 'warten');
        }
      }
      break;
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

/**
 * Sterne-Schwellen: je Pfeil 3 (bis 0,45 s), 2 (bis 0,75 s) oder 1 Punkt, höchstens 30.
 * 10 = jeder Pfeil richtig, 18 = meist unter 0,75 s, 25 = überwiegend unter 0,45 s.
 */
export const STERNE: [number, number, number] = [10, 18, 25];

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
