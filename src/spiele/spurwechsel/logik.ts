/**
 * Spurwechsel – reine Spielregeln, ohne Zeichnen (testbar mit Vitest). Altes game9.
 * Ein Wagen fährt (von oben gesehen) nach rechts auf einer Straße mit 3 Spuren. Von rechts kommen Reihen mit Sperren
 * (1 oder 2 Spuren belegt, nie alle). Hoch/Runter wechselt die Spur, mit der Maus klickt man die Spur an.
 * Jede Reihe ohne Unfall = 1 Punkt, jede Münze = 1 Punkt (und zählt für die Währung). Feste Strecke (~30 s), keine Leben.
 */
import type { Zufall } from '../../kern/zufall';

export const REIHEN = 24;
/** Münzen je Runde (zählen auch für die Währung, höchstens 6) */
export const MUENZEN = 6;
export const SPUREN = 3;
export const SPUR_Y = [120, 190, 260] as const;
export const SPUR_H = 70;
export const STRASSE_OBEN = SPUR_Y[0] - SPUR_H / 2;
export const STRASSE_UNTEN = SPUR_Y[2] + SPUR_H / 2;
export const WAGEN_X = 150;
export const WAGEN_B = 50;
export const WAGEN_H = 30;
export const SPERRE_B = 30;
export const SPERRE_H = 50;
export const MUENZE_R = 12;
/** Spurwechsel-Tempo (px/s quer) */
export const QUER = 620;
export const TEMPO_START = 280;
export const TEMPO_ENDE = 400;
export const SCHUTZ = 1;
export const START = 560;
export const ZIEL_ABSTAND = 520;

export type Spur = 0 | 1 | 2;

export interface Reihe {
  x: number;
  belegt: [boolean, boolean, boolean];
  muenze: Spur | null;
  muenzeGeholt: boolean;
  ergebnis: 'frei' | 'unfall' | null;
}

export interface Zustand {
  phase: 'faehrt' | 'ziel';
  strecke: number;
  laenge: number;
  spur: Spur;
  /** tatsächliche Höhe der Wagenmitte (gleitet zur Spur) */
  y: number;
  schutz: number;
  reihen: Reihe[];
  frei: number;
  unfaelle: number;
  muenzen: number;
  punkte: number;
}

export type Ereignis =
  | { art: 'wechsel'; von: Spur; nach: Spur }
  | { art: 'rand'; richtung: -1 | 1 }
  | { art: 'muenze'; x: number; y: number }
  | { art: 'unfall'; x: number; y: number }
  | { art: 'frei'; reihe: number }
  | { art: 'ziel'; punkte: number };

type Quelle = Pick<Zufall, 'bereich' | 'ganz' | 'chance'>;

export function tempoBei(strecke: number, laenge: number): number {
  const t = Math.max(0, Math.min(1, strecke / laenge));
  return TEMPO_START + (TEMPO_ENDE - TEMPO_START) * t;
}

/** 24 Reihen; die ersten drei mit nur einer Sperre; genau 6 Münzen in freien Spuren */
export function neueStrecke(zufall: Quelle): { reihen: Reihe[]; laenge: number } {
  const reihen: Reihe[] = [];
  let x = START;
  const grob = REIHEN * 330 + START;
  // welche Reihen eine Münze bekommen
  const mitMuenze = Array.from({ length: REIHEN }, (_, i) => i < MUENZEN);
  for (let i = mitMuenze.length - 1; i > 0; i--) {
    const j = zufall.ganz(0, i);
    [mitMuenze[i], mitMuenze[j]] = [mitMuenze[j], mitMuenze[i]];
  }
  for (let i = 0; i < REIHEN; i++) {
    const zwei = i >= 3 && zufall.chance(0.5);
    const belegt: [boolean, boolean, boolean] = [false, false, false];
    if (zwei) belegt[zufall.ganz(0, 2)] = true;
    // zweite (bzw. einzige) Sperre in einer anderen Spur
    for (;;) {
      const s = zufall.ganz(0, 2);
      if (!belegt[s]) {
        belegt[s] = true;
        break;
      }
    }
    const frei = ([0, 1, 2] as Spur[]).filter((s) => !belegt[s]);
    const muenze = mitMuenze[i] ? frei[zufall.ganz(0, frei.length - 1)] : null;
    reihen.push({ x, belegt, muenze, muenzeGeholt: false, ergebnis: null });
    x += tempoBei(x, grob) * zufall.bereich(0.9, 1.25);
  }
  return { reihen, laenge: x + ZIEL_ABSTAND };
}

export function neuerZustand(zufall: Quelle): Zustand {
  const { reihen, laenge } = neueStrecke(zufall);
  return {
    phase: 'faehrt',
    strecke: 0,
    laenge,
    spur: 1,
    y: SPUR_Y[1],
    schutz: 0,
    reihen,
    frei: 0,
    unfaelle: 0,
    muenzen: 0,
    punkte: 0,
  };
}

export const wagenWelt = (z: Zustand) => z.strecke + WAGEN_X;

/** Spur aus einer Höhe auf der Bühne (Maus), außerhalb der Straße die nächste */
export function spurAn(y: number): Spur {
  if (y < SPUR_Y[0] + SPUR_H / 2) return 0;
  if (y < SPUR_Y[1] + SPUR_H / 2) return 1;
  return 2;
}

/**
 * Ein fester Schritt. `richtung` = -1 (hoch), 1 (runter) oder 0; `ziel` = angeklickte Spur oder null.
 */
export function schritt(z: Zustand, dt: number, richtung: number, ziel: Spur | null): Ereignis[] {
  const ev: Ereignis[] = [];
  if (z.phase === 'ziel') return ev;
  z.strecke += tempoBei(z.strecke, z.laenge) * dt;
  z.schutz = Math.max(0, z.schutz - dt);

  // Spur wählen
  let neu: number = z.spur;
  if (ziel !== null) neu = ziel;
  else if (richtung !== 0) neu = z.spur + Math.sign(richtung);
  if (neu < 0 || neu > 2) ev.push({ art: 'rand', richtung: neu < 0 ? -1 : 1 });
  else if (neu !== z.spur) {
    ev.push({ art: 'wechsel', von: z.spur, nach: neu as Spur });
    z.spur = neu as Spur;
  }
  // zur Spur gleiten
  const zielY = SPUR_Y[z.spur];
  const d = zielY - z.y;
  z.y += Math.sign(d) * Math.min(Math.abs(d), QUER * dt);

  // Zusammenstöße und Münzen
  const wl = wagenWelt(z) - WAGEN_B / 2 + 4;
  const wr = wagenWelt(z) + WAGEN_B / 2 - 4;
  const wo = z.y - WAGEN_H / 2 + 3;
  const wu = z.y + WAGEN_H / 2 - 3;
  z.reihen.forEach((r) => {
    if (r.x > wr + 40 || r.x + SPERRE_B < wl - 40) return;
    if (r.muenze !== null && !r.muenzeGeholt) {
      const mx = r.x + SPERRE_B / 2;
      const my = SPUR_Y[r.muenze];
      if (mx + MUENZE_R > wl && mx - MUENZE_R < wr && my + MUENZE_R > wo && my - MUENZE_R < wu) {
        r.muenzeGeholt = true;
        z.muenzen++;
        z.punkte++;
        ev.push({ art: 'muenze', x: mx - z.strecke, y: my });
      }
    }
    if (r.ergebnis) return;
    for (let s = 0; s < SPUREN; s++) {
      if (!r.belegt[s]) continue;
      const so = SPUR_Y[s] - SPERRE_H / 2;
      const su = SPUR_Y[s] + SPERRE_H / 2;
      if (r.x < wr && r.x + SPERRE_B > wl && so < wu && su > wo) {
        r.ergebnis = 'unfall';
        if (z.schutz > 0) return; // geschützt: kein neuer Unfall, aber auch kein Punkt
        z.unfaelle++;
        z.schutz = SCHUTZ;
        ev.push({ art: 'unfall', x: r.x - z.strecke, y: SPUR_Y[s] });
        return;
      }
    }
  });

  // Reihen hinter dem Wagen: ohne Unfall = 1 Punkt
  z.reihen.forEach((r, i) => {
    if (!r.ergebnis && r.x + SPERRE_B < wl - 4) {
      r.ergebnis = 'frei';
      z.frei++;
      z.punkte++;
      ev.push({ art: 'frei', reihe: i });
    }
  });

  if (wagenWelt(z) >= z.laenge - ZIEL_ABSTAND / 2) {
    z.phase = 'ziel';
    ev.push({ art: 'ziel', punkte: z.punkte });
  }
  return ev;
}

/**
 * Sterne-Schwellen: Reihe ohne Unfall +1 (24), Münze +1 (6), höchstens 30.
 * 12 = die Hälfte, 21 = wenige Unfälle, 27 = fast alles.
 */
export const STERNE: [number, number, number] = [12, 21, 27];
