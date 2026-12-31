/**
 * Stopp! – reine Spielregeln, ohne Zeichnen (testbar mit Vitest).
 * Drei Blöcke fahren in ihren Schienen auf und ab, jeder in eigenem Tempo. Aktion hält den nächsten
 * (von links) an. Steht er in der grünen Zone, gibt es Punkte. Endlos: Durchgang um Durchgang, jeder schneller
 * (bis zu einer Obergrenze). Ein verfehlter Block kostet ein Leben (die Hülle zählt die Leben und beendet die Runde).
 */
import type { Zufall } from '../../kern/zufall';

export const SPALTEN = [220, 320, 420] as const;
export const BLOCK = 40;
/** Bahn: Mitte des Blocks fährt zwischen OBEN und UNTEN */
export const OBEN = 80;
export const UNTEN = 280;
/** Zielzone (Mitte und halbe Höhe) */
export const ZONE_Y = 180;
export const ZONE_H = 70;
/** Treffer: Blockmitte höchstens so weit von der Zonenmitte (Block ganz in der Zone, plus 5 px Kulanz) */
export const TREFFER = ZONE_H / 2 - BLOCK / 2 + 5;
/** perfekt: höchstens so weit von der Zonenmitte */
export const PERFEKT = 5;
/** Tempo je Spalte im ersten Durchgang (px/s); jeder Durchgang +TEMPO_PLUS (Anteil), höchstens ×TEMPO_MAX */
export const TEMPO = [130, 170, 215] as const;
export const TEMPO_PLUS = 0.08;
export const TEMPO_MAX = 2.4;
export const tempoFaktor = (durchgang: number) => Math.min(TEMPO_MAX, 1 + TEMPO_PLUS * durchgang);
/** Zeit je Durchgang; was dann noch fährt, zählt als verfehlt (kostet zusammen ein Leben) */
export const ZEIT_DURCHGANG = 7;
export const ERSCHEINEN = 0.55;
/** vor dem allerersten Durchgang etwas länger (Zeit zum Ankommen) */
export const ANLAUF = 2;
export const ABRAEUMEN = 0.8;
/** nach einem Druck kurz gesperrt, damit ein Doppeldruck nicht zwei Blöcke anhält */
export const SPERRE = 0.12;

export type Ergebnis = 'perfekt' | 'treffer' | 'daneben' | 'zeit';

export interface Block {
  y: number;
  richtung: 1 | -1;
  tempo: number;
  ergebnis: Ergebnis | null;
}

export type Phase = 'erscheint' | 'faehrt' | 'abraeumen';

export interface Zustand {
  phase: Phase;
  phaseZeit: number;
  durchgang: number;
  bloecke: Block[];
  sperre: number;
  gestoppt: number;
  treffer: number;
  perfekt: number;
  fehl: number;
  punkte: number;
}

export type Ereignis =
  | { art: 'stopp'; spalte: number; x: number; y: number; ergebnis: Ergebnis; abstand: number }
  | { art: 'zeit'; spalten: number[] }
  | { art: 'durchgang'; nr: number; alleGetroffen: boolean }
  | { art: 'neu'; nr: number };

/** Startlagen für einen Durchgang (zufällig, aber nie schon in der Zone) */
function bloeckeFuer(durchgang: number, zufall: Pick<Zufall, 'bereich' | 'chance'>): Block[] {
  const f = tempoFaktor(durchgang);
  return SPALTEN.map((_, i) => {
    const oben = zufall.chance(0.5);
    return {
      y: oben ? zufall.bereich(OBEN, ZONE_Y - TREFFER - 30) : zufall.bereich(ZONE_Y + TREFFER + 30, UNTEN),
      richtung: zufall.chance(0.5) ? 1 : -1,
      tempo: TEMPO[i] * f,
      ergebnis: null,
    };
  });
}

export function neuerZustand(zufall: Pick<Zufall, 'bereich' | 'chance'>): Zustand {
  return {
    phase: 'erscheint',
    phaseZeit: 0,
    durchgang: 0,
    bloecke: bloeckeFuer(0, zufall),
    sperre: 0,
    gestoppt: 0,
    treffer: 0,
    perfekt: 0,
    fehl: 0,
    punkte: 0,
  };
}

function wechsel(z: Zustand, p: Phase): void {
  z.phase = p;
  z.phaseZeit = 0;
}

/** Index des Blocks, den die nächste Aktion anhält (von links), oder -1 */
export function naechster(z: Zustand): number {
  if (z.phase !== 'faehrt') return -1;
  return z.bloecke.findIndex((b) => b.ergebnis === null);
}

/** Restzeit des Durchgangs, 0–1 */
export function restZeit(z: Zustand): number {
  return z.phase === 'faehrt' ? Math.max(0, 1 - z.phaseZeit / ZEIT_DURCHGANG) : 1;
}

export function bewerten(y: number): { ergebnis: Ergebnis; abstand: number } {
  const abstand = y - ZONE_Y;
  const a = Math.abs(abstand);
  return { ergebnis: a <= PERFEKT ? 'perfekt' : a <= TREFFER ? 'treffer' : 'daneben', abstand };
}

function durchgangFertig(z: Zustand, ev: Ereignis[]): void {
  ev.push({ art: 'durchgang', nr: z.durchgang, alleGetroffen: z.bloecke.every((b) => b.ergebnis === 'perfekt' || b.ergebnis === 'treffer') });
  wechsel(z, 'abraeumen');
}

/** Ein fester Schritt. `aktion` = in diesem Schritt gedrückt. Gibt die Ereignisse zurück (für Effekte und Ton). */
export function schritt(z: Zustand, dt: number, aktion: boolean, zufall: Pick<Zufall, 'bereich' | 'chance'>): Ereignis[] {
  const ev: Ereignis[] = [];
  z.phaseZeit += dt;
  z.sperre = Math.max(0, z.sperre - dt);

  switch (z.phase) {
    case 'erscheint':
      if (z.phaseZeit >= (z.durchgang === 0 ? ANLAUF : ERSCHEINEN)) wechsel(z, 'faehrt');
      break;
    case 'faehrt': {
      // fahren (Pendeln zwischen OBEN und UNTEN)
      for (const b of z.bloecke) {
        if (b.ergebnis) continue;
        b.y += b.richtung * b.tempo * dt;
        if (b.y > UNTEN) {
          b.y = UNTEN - (b.y - UNTEN);
          b.richtung = -1;
        } else if (b.y < OBEN) {
          b.y = OBEN + (OBEN - b.y);
          b.richtung = 1;
        }
      }
      const i = naechster(z);
      if (aktion && i >= 0 && z.sperre <= 0) {
        const b = z.bloecke[i];
        const { ergebnis, abstand } = bewerten(b.y);
        b.ergebnis = ergebnis;
        z.gestoppt++;
        z.sperre = SPERRE;
        if (ergebnis === 'daneben') z.fehl++;
        else {
          z.treffer++;
          z.punkte += 1;
          if (ergebnis === 'perfekt') {
            z.perfekt++;
            z.punkte += 1;
          }
        }
        ev.push({ art: 'stopp', spalte: i, x: SPALTEN[i], y: b.y, ergebnis, abstand });
        if (naechster(z) < 0) durchgangFertig(z, ev);
      } else if (z.phaseZeit >= ZEIT_DURCHGANG) {
        const spalten: number[] = [];
        z.bloecke.forEach((b, j) => {
          if (!b.ergebnis) {
            b.ergebnis = 'zeit';
            z.gestoppt++;
            z.fehl++;
            spalten.push(j);
          }
        });
        ev.push({ art: 'zeit', spalten });
        durchgangFertig(z, ev);
      }
      break;
    }
    case 'abraeumen':
      if (z.phaseZeit >= ABRAEUMEN) {
        z.durchgang++;
        z.bloecke = bloeckeFuer(z.durchgang, zufall);
        wechsel(z, 'erscheint');
        ev.push({ art: 'neu', nr: z.durchgang });
      }
      break;
  }
  return ev;
}

/** Wo steht der nächste Block, wenn jetzt gedrückt wird? (für den Demo-Spieler) */
export function vorhersage(z: Zustand, dt: number): { abstand: number; schrittweite: number } | null {
  const i = naechster(z);
  if (i < 0 || z.sperre > 0) return null;
  const b = z.bloecke[i];
  let y = b.y + b.richtung * b.tempo * dt;
  if (y > UNTEN) y = UNTEN - (y - UNTEN);
  else if (y < OBEN) y = OBEN + (OBEN - y);
  return { abstand: y - ZONE_Y, schrittweite: b.tempo * dt };
}

/**
 * Sterne-Schwellen (endlos, T-104): 1 Stern leicht, 3 Sterne für einen guten Spieler nach etwa 60–90 s.
 * Treffer +1, perfekt +2. Demo-Spieler (±35 ms): ~40 nach 30 s, ~90 nach 60 s.
 */
export const STERNE: [number, number, number] = [15, 50, 100];
