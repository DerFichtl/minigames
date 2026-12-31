/**
 * Lücken stopfen – reine Spielregeln, ohne Zeichnen (testbar mit Vitest). Alte game7 + game8.
 * Ein Balken wächst auf einer Bahn nach rechts. Kurz vor ihm klappt eine Lücke auf (Deckel offen).
 * Aktion schließt die nächste offene Lücke, mit der Maus klickt man sie an. Ein Druck ins Leere sperrt kurz.
 * Erreicht der Balken eine offene Lücke, kostet das ein Leben (zählt die Hülle); die Bahn läuft weiter.
 * Endlos: Bahn um Bahn, jede etwas schneller, mit mehr Lücken und kürzerer Vorwarnzeit (bis zu einer Grenze).
 */
import type { Zufall } from '../../kern/zufall';

export const START_X = 60;
export const ZIEL_X = 580;
export const BAHN_Y = 200;
export const STELLE_B = 40;
/** Lücken je Bahn: 2 am Anfang, jede zweite Bahn eine mehr, höchstens 5 */
export const luecken = (bahn: number) => Math.min(5, 2 + Math.floor(bahn / 2));
/** Mindestabstand zweier Lücken (linke Kanten) */
export const ABSTAND = 70;
/** Tempo des Balkens (px/s): langsam am Anfang, je Bahn schneller, höchstens TEMPO_MAX */
export const TEMPO_START = 100;
export const TEMPO_PLUS = 14;
export const TEMPO_MAX = 290;
export const tempo = (bahn: number) => Math.min(TEMPO_MAX, TEMPO_START + TEMPO_PLUS * bahn);
/** Vorwarnzeit (s), bevor der Kopf die Lücke erreicht: am Anfang großzügig, sinkt bis VORLAUF_MIN */
export const VORLAUF_START = 1.5;
export const VORLAUF_MINUS = 0.07;
export const VORLAUF_MIN = 0.55;
export const vorlauf = (bahn: number) => Math.max(VORLAUF_MIN, VORLAUF_START - VORLAUF_MINUS * bahn);
/** erster möglicher Platz */
export const ERSTER_PLATZ = 200;
export const SPERRE = 0.35;
export const BAHN_START = 0.6;
export const BAHN_ENDE = 0.7;
export const SAUBER_BONUS = 2;

export type StellenZustand = 'versteckt' | 'offen' | 'geloest' | 'kaputt';

export interface Stelle {
  /** linke Kante */
  x: number;
  /** taucht auf, wenn der Kopf diese x-Position erreicht */
  sichtbarAb: number;
  zustand: StellenZustand;
}

export type Phase = 'start' | 'laeuft' | 'fertig';

export interface Zustand {
  phase: Phase;
  phaseZeit: number;
  bahn: number;
  kopf: number;
  stellen: Stelle[];
  sperre: number;
  geloest: number;
  fehl: number;
  sauber: number;
  punkte: number;
}

export type Ereignis =
  | { art: 'auftauchen'; i: number; stelle: Stelle }
  | { art: 'geloest'; i: number; stelle: Stelle; knapp: boolean }
  | { art: 'leer'; x: number; y: number }
  | { art: 'kaputt'; i: number; stelle: Stelle }
  | { art: 'bahnFertig'; sauber: boolean }
  | { art: 'neueBahn'; nr: number };

type Quelle = Pick<Zufall, 'bereich' | 'ganz' | 'chance'>;

/** Lücken einer Bahn: zufällig verteilt, mindestens ABSTAND auseinander (direkt erzeugt, ohne Probieren) */
export function neueBahn(nr: number, zufall: Quelle): Stelle[] {
  const n = luecken(nr);
  const spielraum = ZIEL_X - 40 - ERSTER_PLATZ - (n - 1) * ABSTAND;
  const r = Array.from({ length: n }, () => zufall.bereich(0, spielraum)).sort((a, b) => a - b);
  const v = vorlauf(nr);
  return r.map((o, i) => {
    const x = Math.round((ERSTER_PLATZ + o + i * ABSTAND) / 10) * 10;
    return {
      x,
      sichtbarAb: Math.max(START_X + 10, x - tempo(nr) * zufall.bereich(v * 0.85, v * 1.1)),
      zustand: 'versteckt' as StellenZustand,
    };
  });
}

export function neuerZustand(zufall: Quelle): Zustand {
  return {
    phase: 'start',
    phaseZeit: 0,
    bahn: 0,
    kopf: START_X,
    stellen: neueBahn(0, zufall),
    sperre: 0,
    geloest: 0,
    fehl: 0,
    sauber: 0,
    punkte: 0,
  };
}

function wechsel(z: Zustand, p: Phase): void {
  z.phase = p;
  z.phaseZeit = 0;
}

/** Index der Stelle, die die Tastatur jetzt lösen würde (die vorderste offene), sonst -1 */
export function gewaehlt(z: Zustand): number {
  if (z.phase !== 'laeuft') return -1;
  return z.stellen.findIndex((s) => s.zustand === 'offen');
}

/** Stelle unter dem Zeiger (Fläche über und auf der Bahn), sonst -1 */
export function stelleAn(z: Zustand, x: number, y: number): number {
  if (y < BAHN_Y - 70 || y > BAHN_Y + 60) return -1;
  return z.stellen.findIndex((s) => x >= s.x - 10 && x <= s.x + STELLE_B + 10);
}

/**
 * Ein fester Schritt. `aktion` = gedrückt; `ziel` = angeklickte Stelle (Index, -1 = daneben) oder null für Tastatur.
 */
export function schritt(z: Zustand, dt: number, aktion: boolean, ziel: number | null, zufall: Quelle): Ereignis[] {
  const ev: Ereignis[] = [];
  z.phaseZeit += dt;
  z.sperre = Math.max(0, z.sperre - dt);

  switch (z.phase) {
    case 'start':
      if (z.phaseZeit >= BAHN_START) wechsel(z, 'laeuft');
      break;
    case 'laeuft': {
      if (aktion && z.sperre <= 0) {
        const i = ziel === null ? gewaehlt(z) : ziel;
        const s = i >= 0 ? z.stellen[i] : null;
        if (s && s.zustand === 'offen') {
          s.zustand = 'geloest';
          z.geloest++;
          z.punkte++;
          ev.push({ art: 'geloest', i, stelle: s, knapp: s.x - z.kopf < 40 });
        } else {
          z.sperre = SPERRE;
          ev.push({ art: 'leer', x: s ? s.x + STELLE_B / 2 : Math.min(ZIEL_X, z.kopf + 60), y: BAHN_Y });
        }
      }
      z.kopf += tempo(z.bahn) * dt;
      z.stellen.forEach((s, i) => {
        if (s.zustand === 'versteckt' && z.kopf >= s.sichtbarAb) {
          s.zustand = 'offen';
          ev.push({ art: 'auftauchen', i, stelle: s });
        }
      });
      // offene Lücke erreicht: Leben weg, Lücke bleibt kaputt (rot), der Balken läuft weiter
      z.stellen.forEach((s, i) => {
        if (s.zustand === 'offen' && z.kopf >= s.x) {
          s.zustand = 'kaputt';
          z.fehl++;
          ev.push({ art: 'kaputt', i, stelle: s });
        }
      });
      if (z.kopf >= ZIEL_X) {
        z.kopf = ZIEL_X;
        const sauber = z.stellen.every((s) => s.zustand === 'geloest');
        if (sauber) {
          z.sauber++;
          z.punkte += SAUBER_BONUS;
        }
        ev.push({ art: 'bahnFertig', sauber });
        wechsel(z, 'fertig');
      }
      break;
    }
    case 'fertig':
      if (z.phaseZeit >= BAHN_ENDE) {
        z.bahn++;
        z.kopf = START_X;
        z.stellen = neueBahn(z.bahn, zufall);
        z.sperre = 0;
        wechsel(z, 'start');
        ev.push({ art: 'neueBahn', nr: z.bahn });
      }
      break;
  }
  return ev;
}

/**
 * Sterne-Schwellen (endlos, T-104): 1 Stern leicht, 3 Sterne für einen guten Spieler nach etwa 60–90 s.
 * Lücke +1, saubere Bahn +2. Demo: ~27 nach 30 s, ~83 nach 60 s.
 */
export const STERNE: [number, number, number] = [20, 50, 85];
