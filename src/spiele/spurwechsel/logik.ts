/**
 * Spurwechsel – reine Spielregeln, ohne Zeichnen (testbar mit Vitest). Altes game9.
 * Ein Wagen fährt (von oben gesehen) endlos nach rechts auf einer Straße mit 3 Spuren. Von rechts kommen Reihen mit Sperren
 * (1 oder 2 Spuren belegt, nie alle), immer schneller und dichter. Hoch/Runter wechselt die Spur, mit der Maus klickt man sie an.
 * Jede Reihe ohne Unfall = 1 Punkt, jede Münze = 1 Punkt (und zählt für die Währung). Ein Unfall kostet ein Leben (zählt die Hülle).
 * Münzen liegen in der einzigen freien Spur einer Reihe mit zwei Sperren: dort, wo man sowieso hinfährt.
 */
import type { Zufall } from '../../kern/zufall';

/** Münzen je Runde (zählen auch für die Währung), höchstens */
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
/** Tempo steigt mit der Strecke bis TEMPO_MAX; Zeit zwischen zwei Reihen sinkt bis ABSTAND_MIN */
export const TEMPO_START = 280;
export const TEMPO_PLUS = 0.008;
export const TEMPO_MAX = 580;
export const ABSTAND_START = 1.1;
export const ABSTAND_MIN = 0.6;
/** ab dieser Strecke kommen manchmal zwei Reihen kurz hintereinander, höchstens mit dieser Wahrscheinlichkeit */
export const KURZ_AB = 6000;
export const KURZ_MAX = 0.35;
export const SCHUTZ = 1;
export const START = 820;
export const VORAUS = 900;

export type Spur = 0 | 1 | 2;

export interface Reihe {
  x: number;
  belegt: [boolean, boolean, boolean];
  muenze: Spur | null;
  muenzeGeholt: boolean;
  ergebnis: 'frei' | 'unfall' | null;
}

export interface Zustand {
  strecke: number;
  spur: Spur;
  /** tatsächliche Höhe der Wagenmitte (gleitet zur Spur) */
  y: number;
  schutz: number;
  reihen: Reihe[];
  /** Erzeuger: x der nächsten Reihe, Anzahl erzeugt, Münzen gelegt */
  naechstesX: number;
  erzeugt: number;
  gelegt: number;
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
  | { art: 'frei'; reihe: number };

type Quelle = Pick<Zufall, 'bereich' | 'ganz' | 'chance'>;

export function tempoBei(strecke: number): number {
  return Math.min(TEMPO_MAX, TEMPO_START + TEMPO_PLUS * strecke);
}

/** Zeit (s) zwischen zwei Reihen an dieser Stelle */
export function abstandBei(strecke: number): number {
  return Math.max(ABSTAND_MIN, ABSTAND_START - strecke * 0.000014);
}

/** Reihen bis `bis` erzeugen: die ersten drei mit nur einer Sperre, danach öfter zwei; Münze in jeder zweiten Zweier-Reihe */
export function streckeErzeugen(z: Zustand, bis: number, zufall: Quelle): void {
  while (z.naechstesX < bis) {
    const i = z.erzeugt;
    const x = z.naechstesX;
    const zwei = i >= 3 && zufall.chance(Math.min(0.7, 0.4 + x * 0.00001));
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
    let muenze: Spur | null = null;
    if (zwei && z.gelegt < MUENZEN && zufall.chance(0.5)) {
      muenze = frei[0];
      z.gelegt++;
    }
    z.reihen.push({ x, belegt, muenze, muenzeGeholt: false, ergebnis: null });
    // später kommen manchmal zwei Reihen kurz hintereinander (schnell zweimal wechseln)
    const kurz = x > KURZ_AB && zufall.chance(Math.min(KURZ_MAX, (x - KURZ_AB) * 0.00001));
    z.naechstesX = x + tempoBei(x) * abstandBei(x) * (kurz ? 0.55 : zufall.bereich(0.85, 1.12));
    z.erzeugt++;
  }
}

export function neuerZustand(zufall: Quelle): Zustand {
  const z: Zustand = {
    strecke: 0,
    spur: 1,
    y: SPUR_Y[1],
    schutz: 0,
    reihen: [],
    naechstesX: START,
    erzeugt: 0,
    gelegt: 0,
    frei: 0,
    unfaelle: 0,
    muenzen: 0,
    punkte: 0,
  };
  streckeErzeugen(z, VORAUS, zufall);
  return z;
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
export function schritt(z: Zustand, dt: number, richtung: number, ziel: Spur | null, zufall: Quelle): Ereignis[] {
  const ev: Ereignis[] = [];
  z.strecke += tempoBei(z.strecke) * dt;
  streckeErzeugen(z, z.strecke + VORAUS, zufall);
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
  z.reihen.forEach((r) => {
    if (!r.ergebnis && r.x + SPERRE_B < wl - 4) {
      r.ergebnis = 'frei';
      z.frei++;
      z.punkte++;
      ev.push({ art: 'frei', reihe: z.frei });
    }
  });
  // weit hinten Liegendes vergessen
  if (z.reihen.length > 30) z.reihen = z.reihen.filter((r) => r.x > z.strecke - 200 || !r.ergebnis);
  return ev;
}

/**
 * Sterne-Schwellen (endlos, T-104): 1 Stern leicht, 3 Sterne für einen guten Spieler nach etwa 60–90 s.
 * Reihe +1, Münze +1. Demo: ~33 nach 30 s, ~69 nach 60 s, ~115 nach 90 s.
 */
export const STERNE: [number, number, number] = [20, 60, 110];
