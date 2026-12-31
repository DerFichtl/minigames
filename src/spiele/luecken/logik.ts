/**
 * Lücken stopfen – reine Spielregeln, ohne Zeichnen (testbar mit Vitest). Alte game7 (Lücken) + game8 (Hindernisse).
 * Ein Balken wächst auf einer Bahn nach rechts. Kurz vor ihm tauchen Lücken (Deckel offen) und Hindernisse auf.
 * Aktion löst die nächste offene Stelle (Deckel zu bzw. Hindernis weg), mit der Maus klickt man die Stelle an.
 * Ein Druck ins Leere sperrt kurz. Erreicht der Balken eine offene Stelle, ist die Bahn kaputt. 6 Bahnen, immer schneller.
 */
import type { Zufall } from '../../kern/zufall';

export const BAHNEN = 6;
export const STELLEN_JE_BAHN = [3, 3, 4, 4, 5, 5] as const;
export const STELLEN = STELLEN_JE_BAHN.reduce((a, b) => a + b, 0);
export const START_X = 60;
export const ZIEL_X = 580;
export const BAHN_Y = 200;
export const STELLE_B = 40;
/** Tempo des Balkens je Bahn (px/s) */
export const TEMPO = [130, 150, 170, 190, 210, 235] as const;
/** Stelle taucht so viele Sekunden auf, bevor der Kopf sie erreicht */
export const VORLAUF_MIN = 0.6;
export const VORLAUF_MAX = 0.95;
/** erster möglicher Platz (genug Anlauf, damit die Reaktionszeit immer reicht) */
export const ERSTER_PLATZ = 220;
export const SPERRE = 0.35;
export const BAHN_START = 0.6;
export const BAHN_ENDE = 0.7;
export const SAUBER_BONUS = 2;

export type Art = 'luecke' | 'hindernis';
export type StellenZustand = 'versteckt' | 'offen' | 'geloest' | 'kaputt';

export interface Stelle {
  art: Art;
  /** linke Kante */
  x: number;
  /** taucht auf, wenn der Kopf diese x-Position erreicht */
  sichtbarAb: number;
  zustand: StellenZustand;
}

export type Phase = 'start' | 'laeuft' | 'kaputt' | 'fertig' | 'ende';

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
  | { art: 'neueBahn'; nr: number }
  | { art: 'ende'; punkte: number };

type Quelle = Pick<Zufall, 'bereich' | 'ganz' | 'chance'>;

/** Stellen einer Bahn: Plätze im 20-px-Raster, mindestens 70 px auseinander, beide Arten gemischt */
export function neueBahn(nr: number, zufall: Quelle): Stelle[] {
  const n = STELLEN_JE_BAHN[nr];
  const plaetze: number[] = [];
  for (let x = ERSTER_PLATZ; x <= ZIEL_X - 40; x += 20) plaetze.push(x);
  for (;;) {
    const wahl = [...plaetze];
    for (let i = wahl.length - 1; i > 0; i--) {
      const j = zufall.ganz(0, i);
      [wahl[i], wahl[j]] = [wahl[j], wahl[i]];
    }
    const xs = wahl.slice(0, n).sort((a, b) => a - b);
    if (xs.some((x, i) => i > 0 && x - xs[i - 1] < 70)) continue;
    const stellen = xs.map((x) => ({
      art: (zufall.chance(0.5) ? 'luecke' : 'hindernis') as Art,
      x,
      sichtbarAb: Math.max(START_X + 10, x - TEMPO[nr] * zufall.bereich(VORLAUF_MIN, VORLAUF_MAX)),
      zustand: 'versteckt' as StellenZustand,
    }));
    // beide Arten in jeder Bahn
    if (stellen.every((s) => s.art === stellen[0].art)) stellen[zufall.ganz(0, n - 1)].art = stellen[0].art === 'luecke' ? 'hindernis' : 'luecke';
    return stellen;
  }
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
  if (z.phase === 'ende') return ev;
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
      z.kopf += TEMPO[z.bahn] * dt;
      z.stellen.forEach((s, i) => {
        if (s.zustand === 'versteckt' && z.kopf >= s.sichtbarAb) {
          s.zustand = 'offen';
          ev.push({ art: 'auftauchen', i, stelle: s });
        }
      });
      const offen = z.stellen.findIndex((s) => s.zustand === 'offen' && z.kopf >= s.x);
      if (offen >= 0) {
        const s = z.stellen[offen];
        z.kopf = s.x;
        s.zustand = 'kaputt';
        z.fehl++;
        // was danach noch kommt, ist auch verloren
        for (const t of z.stellen) if (t !== s && (t.zustand === 'versteckt' || t.zustand === 'offen')) z.fehl++;
        ev.push({ art: 'kaputt', i: offen, stelle: s });
        wechsel(z, 'kaputt');
      } else if (z.kopf >= ZIEL_X) {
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
    case 'kaputt':
    case 'fertig':
      if (z.phaseZeit >= (z.phase === 'kaputt' ? BAHN_ENDE + 0.3 : BAHN_ENDE)) {
        z.bahn++;
        if (z.bahn >= BAHNEN) {
          wechsel(z, 'ende');
          ev.push({ art: 'ende', punkte: z.punkte });
        } else {
          z.kopf = START_X;
          z.stellen = neueBahn(z.bahn, zufall);
          z.sperre = 0;
          wechsel(z, 'start');
          ev.push({ art: 'neueBahn', nr: z.bahn });
        }
      }
      break;
  }
  return ev;
}

/**
 * Sterne-Schwellen: 1 Punkt je gelöster Stelle (24), +2 je sauberer Bahn (6), höchstens 36.
 * 14 = gut die Hälfte, 24 = fast alles gelöst, 32 = höchstens eine kaputte Bahn.
 */
export const STERNE: [number, number, number] = [14, 24, 32];
