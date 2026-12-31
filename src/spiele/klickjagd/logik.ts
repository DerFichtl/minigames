/**
 * Klick-Jagd – reine Spielregeln, ohne Zeichnen (testbar mit Vitest).
 * Neun Felder im 3×3-Raster. Auf einem taucht ein Ziel auf und schrumpft; triff es, bevor es weg ist.
 * Wählen: Klick auf das Feld, Zifferntaste 1–9 oder Pfeile + Aktion. Ein leeres Feld kostet das Ziel Zeit.
 */
import type { Eingabe } from '../../kern/eingabe';
import type { Zufall } from '../../kern/zufall';

export const ZIELE = 15;
export const FELD = 80;
export const LUECKE = 20;
/** linke obere Ecke des Rasters */
export const RASTER_X = 180;
export const RASTER_Y = 60;
/** Lebenszeit des ersten Ziels, je Ziel kürzer, nie unter LEBEN_MIN */
export const LEBEN_START = 1.8;
export const LEBEN_MINUS = 0.06;
export const LEBEN_MIN = 0.9;
/** Pause vor jedem Ziel (Runde bleibt über 10 s) */
export const PAUSE = 0.4;
/** Treffer im ersten Teil der Lebenszeit = schnell (+1) */
export const SCHNELL_ANTEIL = 0.45;
/** falsches Feld: das Ziel verliert so viel Lebenszeit */
export const FALSCH_ZEIT = 0.25;

export interface Ziel {
  feld: number;
  leben: number;
  alter: number;
}

export interface Zustand {
  phase: 'pause' | 'ziel' | 'fertig';
  phaseZeit: number;
  ziel: Ziel | null;
  /** Feld unter dem Auswahlrahmen (0–8) */
  auswahl: number;
  letzterZeiger: { x: number; y: number } | null;
  /** Anzahl erschienener Ziele */
  nr: number;
  treffer: number;
  schnell: number;
  fehl: number;
  punkte: number;
  letztesFeld: number;
}

export type Ereignis =
  | { art: 'neu'; feld: number; leben: number }
  | { art: 'treffer'; feld: number; schnell: boolean; rest: number }
  | { art: 'falsch'; feld: number }
  | { art: 'weg'; feld: number }
  | { art: 'ende'; punkte: number };

export type Ein = Pick<Eingabe, 'aktion' | 'klick' | 'zeiger' | 'richtungNeu' | 'ziffer'>;

export const leer = (): Ein => ({ aktion: false, klick: false, zeiger: { x: 0, y: 0, aktiv: false }, richtungNeu: { x: 0, y: 0 }, ziffer: 0 });

/** Mitte eines Feldes (0–8) */
export function feldMitte(f: number): { x: number; y: number } {
  return { x: RASTER_X + (f % 3) * (FELD + LUECKE) + FELD / 2, y: RASTER_Y + Math.floor(f / 3) * (FELD + LUECKE) + FELD / 2 };
}

/** Feld (0–8) unter einem Punkt oder -1 */
export function feldBei(x: number, y: number): number {
  const sx = x - RASTER_X;
  const sy = y - RASTER_Y;
  const s = FELD + LUECKE;
  const c = Math.floor(sx / s);
  const r = Math.floor(sy / s);
  if (c < 0 || c > 2 || r < 0 || r > 2 || sx - c * s > FELD || sy - r * s > FELD) return -1;
  return r * 3 + c;
}

export function lebenFuer(nr: number): number {
  return Math.max(LEBEN_MIN, LEBEN_START - LEBEN_MINUS * (nr - 1));
}

/** 0–1: wie viel vom Ziel noch übrig ist (1 = gerade aufgetaucht) */
export function rest(z: Zustand): number {
  return z.ziel ? Math.max(0, 1 - z.ziel.alter / z.ziel.leben) : 0;
}

export function neuerZustand(): Zustand {
  return {
    phase: 'pause',
    phaseZeit: 0,
    ziel: null,
    auswahl: 4,
    letzterZeiger: null,
    nr: 0,
    treffer: 0,
    schnell: 0,
    fehl: 0,
    punkte: 0,
    letztesFeld: -1,
  };
}

function weiter(z: Zustand, ev: Ereignis[]): void {
  z.ziel = null;
  z.phaseZeit = 0;
  if (z.nr >= ZIELE) {
    z.phase = 'fertig';
    ev.push({ art: 'ende', punkte: z.punkte });
  } else z.phase = 'pause';
}

/** Ein fester Schritt. Gibt die Ereignisse zurück (für Effekte und Ton). */
export function schritt(z: Zustand, dt: number, e: Ein, r: Zufall): Ereignis[] {
  const ev: Ereignis[] = [];
  if (z.phase === 'fertig') return ev;
  z.phaseZeit += dt;

  // Auswahlrahmen: Maus darüber, Pfeile verschieben, Ziffer springt
  if (e.zeiger.aktiv) {
    const lz = z.letzterZeiger;
    if (!lz || lz.x !== e.zeiger.x || lz.y !== e.zeiger.y) {
      const f = feldBei(e.zeiger.x, e.zeiger.y);
      if (f >= 0) z.auswahl = f;
      z.letzterZeiger = { x: e.zeiger.x, y: e.zeiger.y };
    }
  }
  const { x: rx, y: ry } = e.richtungNeu;
  if (rx || ry) {
    const c = Math.max(0, Math.min(2, (z.auswahl % 3) + rx));
    const rr = Math.max(0, Math.min(2, Math.floor(z.auswahl / 3) + ry));
    z.auswahl = rr * 3 + c;
  }
  // gewähltes Feld in diesem Schritt
  let wahl = -1;
  if (e.ziffer && e.ziffer >= 1 && e.ziffer <= 9) {
    wahl = e.ziffer - 1;
    z.auswahl = wahl;
  } else if (e.aktion) {
    wahl = e.klick ? feldBei(e.zeiger.x, e.zeiger.y) : z.auswahl;
    if (e.klick && wahl >= 0) z.auswahl = wahl;
  }

  if (z.phase === 'pause') {
    if (z.phaseZeit >= PAUSE) {
      z.nr++;
      let f = r.ganz(0, 8);
      if (f === z.letztesFeld) f = (f + r.ganz(1, 8)) % 9;
      z.letztesFeld = f;
      z.ziel = { feld: f, leben: lebenFuer(z.nr), alter: 0 };
      z.phase = 'ziel';
      z.phaseZeit = 0;
      ev.push({ art: 'neu', feld: f, leben: z.ziel.leben });
    }
    return ev;
  }

  // Ziel ist da
  const ziel = z.ziel!;
  if (wahl >= 0) {
    if (wahl === ziel.feld) {
      const schnell = ziel.alter <= ziel.leben * SCHNELL_ANTEIL;
      z.treffer++;
      z.punkte += schnell ? 2 : 1;
      if (schnell) z.schnell++;
      ev.push({ art: 'treffer', feld: ziel.feld, schnell, rest: rest(z) });
      weiter(z, ev);
      return ev;
    }
    ziel.alter += FALSCH_ZEIT;
    ev.push({ art: 'falsch', feld: wahl });
  }
  ziel.alter += dt;
  if (ziel.alter >= ziel.leben) {
    z.fehl++;
    ev.push({ art: 'weg', feld: ziel.feld });
    weiter(z, ev);
  }
  return ev;
}

/**
 * Sterne-Schwellen (Treffer +1, schnell +2, höchstens 30): 8 / 16 / 24.
 * Abgestimmt im Test: 0,45 s Reaktion ≈ 3 Sterne, 0,7 s ≈ 2, 1 s ≈ 1.
 */
export const STERNE: [number, number, number] = [8, 16, 24];
