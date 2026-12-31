/**
 * Farbe oder Form (id farbwort) – reine Spielregeln, ohne Zeichnen (testbar mit Vitest).
 * Altes Spiel: Farbwort auf andersfarbigem Grund (Stroop). Neu ohne Schrift: Oben erscheint eine Form in einer Farbe,
 * ein Zeichen sagt, was zählt: die Farbe oder die Form. Unten vier Felder; genau eines hat die gleiche Farbe,
 * genau eines die gleiche Form. Das jeweils andere ist die Falle. Die Regel wechselt immer wieder.
 * Wählen: Klick, Zifferntaste 1–4 oder Pfeile links/rechts + Aktion.
 */
import type { Eingabe } from '../../kern/eingabe';
import type { Zufall } from '../../kern/zufall';

export const FORMEN = ['kreis', 'quadrat', 'dreieck'] as const;
export const FARBEN = ['spieler', 'gold', 'gefahr', 'gut'] as const;
export type Form = (typeof FORMEN)[number];
export type FFarbe = (typeof FARBEN)[number];
export type Regel = 'farbe' | 'form';
export interface Ding {
  form: Form;
  farbe: FFarbe;
}

export const AUFGABEN = 16;
/** Zeit je Aufgabe: sinkt von ZEIT_START bis ZEIT_MIN */
export const ZEIT_START = 2.8;
export const ZEIT_MINUS = 0.06;
export const ZEIT_MIN = 1.9;
/** Antwort bis zu dieser Zeit = schnell (+2) */
export const SCHNELL = 1.0;
export const PAUSE = 0.35;
/** nach der Antwort: richtiges Feld zeigen */
export const ZEIGEN = 0.5;
/** nach einem Regelwechsel etwas mehr Zeit zum Umdenken */
export const WECHSEL_EXTRA = 0.4;

/** Antwortfelder unten */
export const FELD = 80;
export const LUECKE = 20;
export const FELDER_X = 130;
export const FELDER_Y = 240;
/** Ort der Vorlage oben */
export const VORLAGE = { x: 320, y: 110 };

export interface Aufgabe {
  ziel: Ding;
  regel: Regel;
  antworten: Ding[];
  /** Index der richtigen Antwort und der Falle (gleiches anderes Merkmal) */
  richtig: number;
  falle: number;
  zeit: number;
  alter: number;
  wechsel: boolean;
}

export interface Zustand {
  phase: 'pause' | 'aufgabe' | 'zeigen' | 'fertig';
  phaseZeit: number;
  aufgabe: Aufgabe | null;
  nr: number;
  auswahl: number;
  letzterZeiger: { x: number; y: number } | null;
  /** Regel-Plan: Regel für jede Aufgabe */
  plan: Regel[];
  richtigAnz: number;
  schnell: number;
  fehl: number;
  punkte: number;
  /** letzte Wahl (für die Anzeige in der Phase „zeigen“), -1 = Zeit abgelaufen */
  gewaehlt: number;
}

export type Ereignis =
  | { art: 'neu'; regel: Regel; wechsel: boolean; zeit: number }
  | { art: 'richtig'; feld: number; schnell: boolean }
  | { art: 'falsch'; feld: number; richtig: number; falle: boolean }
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

/** Regel-Plan: Blöcke von 2–4 Aufgaben, abwechselnd; jede Regel kommt oft genug vor */
export function regelPlan(r: Zufall): Regel[] {
  const plan: Regel[] = [];
  let regel: Regel = r.chance(0.5) ? 'farbe' : 'form';
  while (plan.length < AUFGABEN) {
    const n = r.ganz(2, 4);
    for (let i = 0; i < n && plan.length < AUFGABEN; i++) plan.push(regel);
    regel = regel === 'farbe' ? 'form' : 'farbe';
  }
  return plan;
}

/**
 * Vier Antworten: A = gleiche Farbe (andere Form), B = gleiche Form (andere Farbe),
 * C, D = weder noch. So hat genau eine Antwort die Farbe und genau eine die Form der Vorlage.
 */
export function neueAufgabe(nr: number, regel: Regel, wechsel: boolean, r: Zufall): Aufgabe {
  const ziel: Ding = { form: r.wahl(FORMEN), farbe: r.wahl(FARBEN) };
  const andereFormen = FORMEN.filter((f) => f !== ziel.form);
  const andereFarben = mischen(FARBEN.filter((f) => f !== ziel.farbe), r);
  const a: Ding = { form: r.wahl(andereFormen), farbe: ziel.farbe };
  const b: Ding = { form: ziel.form, farbe: andereFarben[0] };
  const c: Ding = { form: andereFormen[0], farbe: andereFarben[1] };
  const d: Ding = { form: andereFormen[1], farbe: andereFarben[2] };
  const liste = mischen([a, b, c, d], r);
  const ia = liste.indexOf(a);
  const ib = liste.indexOf(b);
  const zeit = zeitFuer(nr) + (wechsel ? WECHSEL_EXTRA : 0);
  return {
    ziel,
    regel,
    antworten: liste,
    richtig: regel === 'farbe' ? ia : ib,
    falle: regel === 'farbe' ? ib : ia,
    zeit,
    alter: 0,
    wechsel,
  };
}

export function neuerZustand(r: Zufall): Zustand {
  return {
    phase: 'pause',
    phaseZeit: 0,
    aufgabe: null,
    nr: 0,
    auswahl: 0,
    letzterZeiger: null,
    plan: regelPlan(r),
    richtigAnz: 0,
    schnell: 0,
    fehl: 0,
    punkte: 0,
    gewaehlt: -1,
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
        const regel = z.plan[z.nr - 1];
        const wechsel = z.nr > 1 && regel !== z.plan[z.nr - 2];
        z.aufgabe = neueAufgabe(z.nr, regel, wechsel, r);
        z.phase = 'aufgabe';
        z.phaseZeit = 0;
        z.gewaehlt = -1;
        ev.push({ art: 'neu', regel, wechsel, zeit: z.aufgabe.zeit });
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
          ev.push({ art: 'falsch', feld: wahl, richtig: a.richtig, falle: wahl === a.falle });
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
        z.aufgabe = null;
        z.phaseZeit = 0;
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
  return a ? Math.max(0, 1 - a.alter / a.zeit) : 0;
}

/**
 * Sterne (richtig +1, schnell bis 1 s +2, höchstens 32): 12 / 20 / 27.
 * Abgestimmt im Test: alles richtig in 0,8 s = 3 Sterne; alles richtig in 1,3 s = 1 Stern (16);
 * schnell, aber jede 4. Aufgabe in die Falle = 2 Sterne (24).
 */
export const STERNE: [number, number, number] = [12, 20, 27];
