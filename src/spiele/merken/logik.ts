/**
 * Merken – reine Spielregeln, ohne Zeichnen (testbar mit Vitest).
 * Neun Felder im 3×3-Raster leuchten in einer Folge auf; danach die Folge nachspielen.
 * Jede geschaffte Folge ist um 1 länger (Start 3). Ein Fehler kostet ein Leben (3 Leben) und
 * spielt die gleiche Folge noch einmal vor. Wählen: Klick, Zifferntaste 1–9 oder Pfeile + Aktion.
 */
import type { Eingabe } from '../../kern/eingabe';
import type { Zufall } from '../../kern/zufall';

export const FELD = 80;
export const LUECKE = 20;
export const RASTER_X = 180;
export const RASTER_Y = 60;

/** Länge der ersten Folge und Anzahl Folgen (3, 4, … 9) */
export const START_LAENGE = 3;
export const FOLGEN = 7;
export const LEBEN = 3;
/** Pause vor dem Vorspielen */
export const VOR_PAUSE = 0.7;
/** ein Feld leuchtet so lange, danach Lücke; ab Länge 6 etwas schneller */
export const AN_ZEIT = 0.42;
export const AUS_ZEIT = 0.16;
/** nach geschaffter Folge bzw. nach Fehler */
export const GUT_PAUSE = 0.6;
export const FEHLER_PAUSE = 1.1;
/** so lange ohne Eingabe = Fehler (damit die Runde endet) */
export const WARTE_MAX = 3;
/** harte Grenze für die Runde (falls jemand sehr langsam, aber richtig spielt) */
export const RUNDE_MAX = 58;

export interface Zustand {
  phase: 'pause' | 'zeigen' | 'eingabe' | 'gut' | 'fehler' | 'fertig';
  phaseZeit: number;
  rundenZeit: number;
  folge: number[];
  /** Nummer der Folge (1 = Länge 3) */
  nr: number;
  /** so viele Felder der Folge sind schon richtig nachgespielt */
  pos: number;
  leben: number;
  punkte: number;
  geschafft: number;
  fehl: number;
  auswahl: number;
  letzterZeiger: { x: number; y: number } | null;
  /** Feld, das gerade beim Vorspielen leuchtet (-1 = keins) */
  zeigt: number;
}

export type Ereignis =
  | { art: 'zeigen'; feld: number; index: number }
  | { art: 'bereit' }
  | { art: 'tipp'; feld: number; index: number }
  | { art: 'folge'; laenge: number; punkte: number }
  | { art: 'falsch'; feld: number; richtig: number; leben: number }
  | { art: 'ende'; punkte: number };

export type Ein = Pick<Eingabe, 'aktion' | 'klick' | 'zeiger' | 'richtungNeu' | 'ziffer'>;

export const leer = (): Ein => ({ aktion: false, klick: false, zeiger: { x: 0, y: 0, aktiv: false }, richtungNeu: { x: 0, y: 0 }, ziffer: 0 });

export function feldMitte(f: number): { x: number; y: number } {
  return { x: RASTER_X + (f % 3) * (FELD + LUECKE) + FELD / 2, y: RASTER_Y + Math.floor(f / 3) * (FELD + LUECKE) + FELD / 2 };
}

export function feldBei(x: number, y: number): number {
  const sx = x - RASTER_X;
  const sy = y - RASTER_Y;
  const s = FELD + LUECKE;
  const c = Math.floor(sx / s);
  const r = Math.floor(sy / s);
  if (c < 0 || c > 2 || r < 0 || r > 2 || sx - c * s > FELD || sy - r * s > FELD) return -1;
  return r * 3 + c;
}

export const laengeFuer = (nr: number): number => START_LAENGE + nr - 1;

/** Takt beim Vorspielen: lange Folgen etwas schneller */
export function takt(laenge: number): { an: number; aus: number } {
  const k = laenge >= 6 ? 0.8 : 1;
  return { an: AN_ZEIT * k, aus: AUS_ZEIT * k };
}

export function neuerZustand(): Zustand {
  return {
    phase: 'pause',
    phaseZeit: 0,
    rundenZeit: 0,
    folge: [],
    nr: 0,
    pos: 0,
    leben: LEBEN,
    punkte: 0,
    geschafft: 0,
    fehl: 0,
    auswahl: 4,
    letzterZeiger: null,
    zeigt: -1,
  };
}

/** neue Folge: nie zweimal dasselbe Feld direkt hintereinander */
export function neueFolge(laenge: number, r: Zufall): number[] {
  const f: number[] = [];
  for (let i = 0; i < laenge; i++) {
    let x = r.ganz(0, 8);
    if (x === f[i - 1]) x = (x + r.ganz(1, 8)) % 9;
    f.push(x);
  }
  return f;
}

function naechsteFolge(z: Zustand, r: Zufall): void {
  z.nr++;
  z.folge = neueFolge(laengeFuer(z.nr), r);
  z.pos = 0;
  z.phase = 'pause';
  z.phaseZeit = 0;
}

function beenden(z: Zustand, ev: Ereignis[]): void {
  z.phase = 'fertig';
  z.zeigt = -1;
  ev.push({ art: 'ende', punkte: z.punkte });
}

/** Ein fester Schritt. Gibt die Ereignisse zurück (für Effekte und Ton). */
export function schritt(z: Zustand, dt: number, e: Ein, r: Zufall): Ereignis[] {
  const ev: Ereignis[] = [];
  if (z.phase === 'fertig') return ev;
  if (z.nr === 0) naechsteFolge(z, r);
  z.phaseZeit += dt;
  z.rundenZeit += dt;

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
  let wahl = -1;
  if (e.ziffer && e.ziffer >= 1 && e.ziffer <= 9) {
    wahl = e.ziffer - 1;
    z.auswahl = wahl;
  } else if (e.aktion) {
    wahl = e.klick ? feldBei(e.zeiger.x, e.zeiger.y) : z.auswahl;
    if (e.klick && wahl >= 0) z.auswahl = wahl;
  }

  switch (z.phase) {
    case 'pause':
      if (z.phaseZeit >= VOR_PAUSE) {
        z.phase = 'zeigen';
        z.phaseZeit = 0;
        z.zeigt = -1;
      }
      break;
    case 'zeigen': {
      const { an, aus } = takt(z.folge.length);
      const i = Math.floor(z.phaseZeit / (an + aus));
      const imTakt = z.phaseZeit - i * (an + aus);
      if (i >= z.folge.length) {
        z.zeigt = -1;
        z.phase = 'eingabe';
        z.phaseZeit = 0;
        ev.push({ art: 'bereit' });
        break;
      }
      const jetzt = imTakt < an ? z.folge[i] : -1;
      if (jetzt >= 0 && z.zeigt !== jetzt) ev.push({ art: 'zeigen', feld: jetzt, index: i });
      z.zeigt = jetzt;
      break;
    }
    case 'eingabe': {
      const richtig = z.folge[z.pos];
      if (wahl >= 0) {
        z.phaseZeit = 0;
        if (wahl === richtig) {
          ev.push({ art: 'tipp', feld: wahl, index: z.pos });
          z.pos++;
          if (z.pos >= z.folge.length) {
            const p = z.folge.length;
            z.punkte += p;
            z.geschafft++;
            ev.push({ art: 'folge', laenge: p, punkte: p });
            z.phase = 'gut';
            z.phaseZeit = 0;
          }
        } else fehler(z, wahl, richtig, ev);
      } else if (z.phaseZeit >= WARTE_MAX) fehler(z, -1, richtig, ev);
      break;
    }
    case 'gut':
      if (z.phaseZeit >= GUT_PAUSE) {
        if (z.nr >= FOLGEN) beenden(z, ev);
        else naechsteFolge(z, r);
      }
      break;
    case 'fehler':
      if (z.phaseZeit >= FEHLER_PAUSE) {
        if (z.leben <= 0) beenden(z, ev);
        else {
          // dieselbe Folge noch einmal vorspielen
          z.pos = 0;
          z.phase = 'pause';
          z.phaseZeit = 0;
        }
      }
      break;
  }
  if ((z.phase as Zustand['phase']) !== 'fertig' && z.rundenZeit >= RUNDE_MAX) beenden(z, ev);
  return ev;
}

function fehler(z: Zustand, feld: number, richtig: number, ev: Ereignis[]): void {
  z.leben--;
  z.fehl++;
  ev.push({ art: 'falsch', feld, richtig, leben: z.leben });
  z.phase = 'fehler';
  z.phaseZeit = 0;
}

/**
 * Punkte = Summe der Längen aller geschafften Folgen (höchstens 3+4+…+9 = 42).
 * Sterne: 7 (Länge 3 und 4), 18 (bis Länge 6), 33 (bis Länge 8).
 */
export const STERNE: [number, number, number] = [7, 18, 33];
