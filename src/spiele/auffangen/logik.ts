/**
 * Auffangen – reine Spielregeln, ohne Zeichnen (testbar mit Vitest).
 * Kugeln fallen nacheinander. Die Spielfigur trägt eine Schale (Balken) auf dem Kopf, fährt mit Links/Rechts
 * (oder folgt der Maus) und fängt sie. Grüne Kugel +1, goldene Münz-Kugel (schneller) +2.
 * Endlos: eine verpasste grüne Kugel kostet ein Leben (die Hülle zählt), eine verpasste goldene nicht.
 * Fallen und Abstand werden mit jeder Kugel schneller, bis zum Maximum.
 */
import type { Eingabe } from '../../kern/eingabe';
import type { Zufall } from '../../kern/zufall';

/** nach so vielen Kugeln sind Fallen und Abstand am Maximum */
export const RAMPE = 60;
export const KUGEL_R = 14;
export const BALKEN_B = 100;
export const BALKEN_H = 16;
/** Oberkante des Balkens */
export const BALKEN_Y = 278;
export const BODEN_Y = 330;
/** Balkenmitte bewegt sich zwischen diesen Grenzen */
export const BALKEN_MIN = 70;
export const BALKEN_MAX = 570;
/** Kugeln tauchen hier auf (Mitte) */
export const START_Y = 50;
export const KUGEL_MIN = 80;
export const KUGEL_MAX = 560;
/** Tastatur px/s; Maus folgt höchstens so schnell */
export const TEMPO_TASTE = 460;
export const TEMPO_MAUS = 1000;
/** Fallgeschwindigkeit und Abstand, von der ersten Kugel bis zum Ende der Rampe */
export const FALL = [140, 330] as const;
export const ABSTAND = [1.3, 0.55] as const;
/** jede Kugel ab der dritten ist mit dieser Chance golden (nie zwei hintereinander), und so viel schneller */
export const GOLD_CHANCE = 0.2;
/** höchstens so viele goldene Münz-Kugeln je Runde (Wirtschaft der Map); danach nur grüne */
export const GOLD = 6;
export const GOLD_TEMPO = 1.3;
/** neue Kugel höchstens so weit seitlich von der vorigen (mit der Tastatur erreichbar) */
export const SPRUNG_MAX = 300;

export interface Kugel {
  x: number;
  y: number;
  tempo: number;
  gold: boolean;
  /** 0–1: Auftauchen */
  alter: number;
}

export interface Zustand {
  phase: 'spiel';
  balkenX: number;
  kugeln: Kugel[];
  geworfen: number;
  goldGeworfen: number;
  letzteGold: boolean;
  erledigt: number;
  bisWurf: number;
  letztesX: number;
  letzterZeiger: { x: number; y: number } | null;
  mausZiel: number | null;
  gefangen: number;
  gold: number;
  fehl: number;
  punkte: number;
}

export type Ereignis =
  | { art: 'neu'; x: number; gold: boolean }
  | { art: 'fang'; x: number; gold: boolean; versatz: number }
  | { art: 'verpasst'; x: number; gold: boolean }


export type Ein = Pick<Eingabe, 'zeiger' | 'richtung'>;
export const leer = (): Ein => ({ zeiger: { x: 0, y: 0, aktiv: false }, richtung: { x: 0, y: 0 } });

const mischen = (a: readonly [number, number], t: number) => a[0] + (a[1] - a[0]) * Math.min(1, t);
const klemm = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

export function neuerZustand(): Zustand {
  return {
    phase: 'spiel',
    balkenX: 320,
    kugeln: [],
    geworfen: 0,
    goldGeworfen: 0,
    letzteGold: false,
    erledigt: 0,
    bisWurf: 0.6,
    letztesX: 320,
    letzterZeiger: null,
    mausZiel: null,
    gefangen: 0,
    gold: 0,
    fehl: 0,
    punkte: 0,
  };
}

export function schritt(z: Zustand, dt: number, e: Ein, r: Zufall): Ereignis[] {
  const ev: Ereignis[] = [];

  // Balken: Tastatur schiebt, Maus setzt ein Ziel, dem er schnell folgt
  if (e.zeiger.aktiv) {
    const lz = z.letzterZeiger;
    if (!lz || lz.x !== e.zeiger.x || lz.y !== e.zeiger.y) {
      z.mausZiel = klemm(e.zeiger.x, BALKEN_MIN, BALKEN_MAX);
      z.letzterZeiger = { x: e.zeiger.x, y: e.zeiger.y };
    }
  }
  if (e.richtung.x) {
    z.mausZiel = null;
    z.balkenX = klemm(z.balkenX + e.richtung.x * TEMPO_TASTE * dt, BALKEN_MIN, BALKEN_MAX);
  } else if (z.mausZiel !== null) {
    const d = z.mausZiel - z.balkenX;
    const m = TEMPO_MAUS * dt;
    z.balkenX += Math.abs(d) <= m ? d : Math.sign(d) * m;
  }

  // neue Kugel
  z.bisWurf -= dt;
  if (z.bisWurf <= 0) {
    const t = Math.min(1, z.geworfen / RAMPE);
    z.bisWurf += mischen(ABSTAND, t);
    const gold = z.geworfen > 1 && !z.letzteGold && z.goldGeworfen < GOLD && r.chance(GOLD_CHANCE);
    z.letzteGold = gold;
    if (gold) z.goldGeworfen++;
    const x = Math.round(klemm(z.letztesX + r.bereich(-SPRUNG_MAX, SPRUNG_MAX), KUGEL_MIN, KUGEL_MAX));
    z.letztesX = x;
    z.geworfen++;
    z.kugeln.push({ x, y: START_Y, tempo: mischen(FALL, t) * (gold ? GOLD_TEMPO : 1), gold, alter: 0 });
    ev.push({ art: 'neu', x, gold });
  }

  // Kugeln fallen
  const weg: Kugel[] = [];
  for (const k of z.kugeln) {
    k.alter = Math.min(1, k.alter + dt * 5);
    const untenVorher = k.y + KUGEL_R;
    k.y += k.tempo * dt;
    const unten = k.y + KUGEL_R;
    if (untenVorher <= BALKEN_Y && unten > BALKEN_Y) {
      const versatz = k.x - z.balkenX;
      if (Math.abs(versatz) <= BALKEN_B / 2 + KUGEL_R * 0.5) {
        z.gefangen++;
        z.punkte += k.gold ? 2 : 1;
        if (k.gold) z.gold++;
        ev.push({ art: 'fang', x: k.x, gold: k.gold, versatz });
        weg.push(k);
        continue;
      }
    }
    if (unten >= BODEN_Y) {
      z.fehl++;
      ev.push({ art: 'verpasst', x: k.x, gold: k.gold });
      weg.push(k);
    }
  }
  if (weg.length) {
    z.kugeln = z.kugeln.filter((k) => !weg.includes(k));
    z.erledigt += weg.length;
  }
  return ev;
}

/**
 * Sterne-Schwellen (grün +1, gold +2, höchstens 6 goldene je Runde): 15 / 50 / 90.
 * Test mit Leben: träge (0,6 s) 25–47; mittel (0,35 s) 58–78; guter Spieler (0,2 s) 90–129 nach 73–94 s.
 */
export const STERNE: [number, number, number] = [15, 50, 90];
