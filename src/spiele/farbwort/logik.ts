/**
 * Gleiche Farbe (id farbwort, wegen Speicherstand) – reine Spielregeln, ohne Zeichnen (testbar mit Vitest).
 * Altes Spiel: Farbwort auf andersfarbigem Grund. Neu, ganz einfach und ohne Schrift: Oben eine große Form in einer Farbe,
 * unten vier gleiche Kreise in den vier Farben. Tipp den Kreis mit der gleichen Farbe. Die Form oben wechselt nur
 * als leichte Ablenkung, die Reihenfolge der Farben unten wechselt jede Aufgabe. 16 Aufgaben, die Zeit je Aufgabe sinkt.
 * Wählen: Klick, Zifferntaste 1–4 oder Pfeile links/rechts + Aktion.
 */
import type { Eingabe } from '../../kern/eingabe';
import type { Zufall } from '../../kern/zufall';

export const FORMEN = ['kreis', 'quadrat', 'dreieck'] as const;
export const FARBEN = ['spieler', 'gold', 'gefahr', 'gut'] as const;
export type Form = (typeof FORMEN)[number];
export type FFarbe = (typeof FARBEN)[number];

export const AUFGABEN = 16;
/** Zeit je Aufgabe: sinkt von ZEIT_START bis ZEIT_MIN */
export const ZEIT_START = 2.4;
export const ZEIT_MINUS = 0.07;
export const ZEIT_MIN = 1.3;
/** Antwort bis zu dieser Zeit = schnell (+2) */
export const SCHNELL = 0.8;
export const PAUSE = 0.35;
/** nach der Antwort: richtiges Feld zeigen */
export const ZEIGEN = 0.45;

/** Antwortfelder unten */
export const FELD = 80;
export const LUECKE = 20;
export const FELDER_X = 130;
export const FELDER_Y = 240;
/** Ort der Vorlage oben */
export const VORLAGE = { x: 320, y: 110 };

export interface Aufgabe {
  /** Form und Farbe oben */
  form: Form;
  farbe: FFarbe;
  /** Farben der vier Kreise unten, von links */
  farben: FFarbe[];
  /** Index des Kreises mit der gleichen Farbe */
  richtig: number;
  zeit: number;
  alter: number;
}

export interface Zustand {
  phase: 'pause' | 'aufgabe' | 'zeigen' | 'fertig';
  phaseZeit: number;
  aufgabe: Aufgabe | null;
  nr: number;
  auswahl: number;
  letzterZeiger: { x: number; y: number } | null;
  richtigAnz: number;
  schnell: number;
  fehl: number;
  punkte: number;
  /** letzte Wahl (für die Anzeige in der Phase „zeigen“), -1 = Zeit abgelaufen */
  gewaehlt: number;
  /** Farben der vorigen Aufgabe (die neue Reihenfolge ist immer anders) */
  vorher: FFarbe[];
  vorherRichtig: number;
}

export type Ereignis =
  | { art: 'neu'; zeit: number }
  | { art: 'richtig'; feld: number; schnell: boolean }
  | { art: 'falsch'; feld: number; richtig: number }
  | { art: 'zeit'; richtig: number }
  | { art: 'ende'; punkte: number };

export type Ein = Pick<Eingabe, 'aktion' | 'klick' | 'zeiger' | 'richtungNeu' | 'ziffer'>;
export const leer = (): Ein => ({ aktion: false, klick: false, zeiger: { x: 0, y: 0, aktiv: false }, richtungNeu: { x: 0, y: 0 }, ziffer: 0 });

export function feldMitte(i: number): { x: number; y: number } {
  return { x: FELDER_X + i * (FELD + LUECKE) + FELD / 2, y: FELDER_Y + FELD / 2 };
}

export function feldBei(x: number, y: number): number {
  const sx = x - FELDER_X;
  const s = FELD + LUECKE;
  const c = Math.floor(sx / s);
  if (c < 0 || c > 3 || sx - c * s > FELD || y < FELDER_Y || y > FELDER_Y + FELD) return -1;
  return c;
}

export const zeitFuer = (nr: number): number => Math.max(ZEIT_MIN, ZEIT_START - ZEIT_MINUS * (nr - 1));

function mischen<T>(l: T[], r: Zufall): T[] {
  for (let i = l.length - 1; i > 0; i--) {
    const j = r.ganz(0, i);
    [l[i], l[j]] = [l[j], l[i]];
  }
  return l;
}

/** neue Aufgabe: Reihenfolge der Farben anders als zuvor, die gesuchte Farbe steht nicht am selben Platz wie zuvor */
export function neueAufgabe(nr: number, vorher: FFarbe[], vorherRichtig: number, r: Zufall): Aufgabe {
  const farbe = r.wahl(FARBEN);
  let farben = mischen([...FARBEN], r);
  for (let i = 0; i < 20 && (farben.join() === vorher.join() || farben.indexOf(farbe) === vorherRichtig); i++)
    farben = mischen([...FARBEN], r);
  return { form: r.wahl(FORMEN), farbe, farben, richtig: farben.indexOf(farbe), zeit: zeitFuer(nr), alter: 0 };
}

export function neuerZustand(): Zustand {
  return {
    phase: 'pause',
    phaseZeit: 0,
    aufgabe: null,
    nr: 0,
    auswahl: 0,
    letzterZeiger: null,
    richtigAnz: 0,
    schnell: 0,
    fehl: 0,
    punkte: 0,
    gewaehlt: -1,
    vorher: [],
    vorherRichtig: -1,
  };
}

/** Ein fester Schritt. Gibt die Ereignisse zurück (für Effekte und Ton). */
export function schritt(z: Zustand, dt: number, e: Ein, r: Zufall): Ereignis[] {
  const ev: Ereignis[] = [];
  if (z.phase === 'fertig') return ev;
  z.phaseZeit += dt;

  if (e.zeiger.aktiv) {
    const lz = z.letzterZeiger;
    if (!lz || lz.x !== e.zeiger.x || lz.y !== e.zeiger.y) {
      const f = feldBei(e.zeiger.x, e.zeiger.y);
      if (f >= 0) z.auswahl = f;
      z.letzterZeiger = { x: e.zeiger.x, y: e.zeiger.y };
    }
  }
  if (e.richtungNeu.x) z.auswahl = Math.max(0, Math.min(3, z.auswahl + e.richtungNeu.x));
  let wahl = -1;
  if (e.ziffer && e.ziffer >= 1 && e.ziffer <= 4) {
    wahl = e.ziffer - 1;
    z.auswahl = wahl;
  } else if (e.aktion) {
    wahl = e.klick ? feldBei(e.zeiger.x, e.zeiger.y) : z.auswahl;
    if (e.klick && wahl >= 0) z.auswahl = wahl;
  }

  switch (z.phase) {
    case 'pause':
      if (z.phaseZeit >= PAUSE) {
        z.nr++;
        z.aufgabe = neueAufgabe(z.nr, z.vorher, z.vorherRichtig, r);
        z.vorher = z.aufgabe.farben;
        z.vorherRichtig = z.aufgabe.richtig;
        z.phase = 'aufgabe';
        z.phaseZeit = 0;
        z.gewaehlt = -1;
        ev.push({ art: 'neu', zeit: z.aufgabe.zeit });
      }
      break;
    case 'aufgabe': {
      const a = z.aufgabe!;
      if (wahl >= 0) {
        z.gewaehlt = wahl;
        if (wahl === a.richtig) {
          const schnell = a.alter <= SCHNELL;
          z.richtigAnz++;
          if (schnell) z.schnell++;
          z.punkte += schnell ? 2 : 1;
          ev.push({ art: 'richtig', feld: wahl, schnell });
        } else {
          z.fehl++;
          ev.push({ art: 'falsch', feld: wahl, richtig: a.richtig });
        }
        z.phase = 'zeigen';
        z.phaseZeit = 0;
        break;
      }
      a.alter += dt;
      if (a.alter >= a.zeit) {
        z.fehl++;
        ev.push({ art: 'zeit', richtig: a.richtig });
        z.phase = 'zeigen';
        z.phaseZeit = 0;
      }
      break;
    }
    case 'zeigen':
      if (z.phaseZeit >= ZEIGEN) {
        z.phaseZeit = 0;
        z.aufgabe = null;
        if (z.nr >= AUFGABEN) {
          z.phase = 'fertig';
          ev.push({ art: 'ende', punkte: z.punkte });
        } else z.phase = 'pause';
      }
      break;
  }
  return ev;
}

/** 0–1: wie viel Zeit für die Aufgabe noch bleibt */
export function rest(z: Zustand): number {
  const a = z.aufgabe;
  return a && z.phase === 'aufgabe' ? Math.max(0, 1 - a.alter / a.zeit) : 0;
}

/**
 * Sterne (richtig +1, schnell bis 0,8 s +2, höchstens 32): 12 / 20 / 28.
 * Test: alles richtig in 0,6 s = 3 Sterne; in 0,9 s = 1 Stern (16); schnell, aber jede 4. falsch = 2 Sterne (24).
 */
export const STERNE: [number, number, number] = [12, 20, 28];
