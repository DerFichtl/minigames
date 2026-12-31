/**
 * Schloss – reine Spielregeln, ohne Zeichnen (testbar mit Vitest).
 * Im Schloss stecken 3–4 Stifte, unten der Schlüssel mit Zähnen. Jeder Stift muss genau auf seinem Zahn sitzen.
 * Hoch/Runter verstellt den gewählten Stift um eine von 4 Stufen (rundherum), Links/Rechts wählt; Klick auf einen Stift
 * stellt ihn eine Stufe höher. Passt alles, dreht der Schlüssel, das Schloss springt auf, das nächste kommt.
 * Schloss offen +1, ohne Fehlgriff +1. Endlos: jedes Schloss hat eine eigene Zeit (wird kürzer); läuft sie ab,
 * kostet das ein Leben (die Hülle zählt) und das nächste Schloss kommt.
 */
import type { Eingabe } from '../../kern/eingabe';
import type { Zufall } from '../../kern/zufall';

/** Zeit je Schloss: sinkt bis zum Minimum; Schlösser mit vier Stiften bekommen etwas mehr */
export const ZEIT_START = 5.5;
export const ZEIT_MINUS = 0.12;
export const ZEIT_MIN = 1.6;
export const ZEIT_VIER = 0.5;
export const STUFEN = 4;
/** Höhe einer Stufe in px */
export const STUFE_H = 25;
/** Schacht: Oberkante und Unterkante (Schlüssel-Grundlinie) */
export const SCHACHT_O = 100;
export const SCHACHT_U = 250;
export const SCHACHT_B = 40;
/** Öffnen (Schlüssel dreht, Bügel springt) – in dieser Zeit keine Eingabe */
export const OEFFNEN = 0.6;
/** ab diesem Schloss vier Stifte */
export const VIER_AB = 4;

export interface Zustand {
  phase: 'stellen' | 'oeffnen' | 'zu';
  /** Zeit für das aktuelle Schloss */
  limit: number;
  zeit: number;
  phaseZeit: number;
  /** Nummer des aktuellen Schlosses (ab 1) */
  nr: number;
  zaehne: number[];
  stifte: number[];
  auswahl: number;
  fehlgriffe: number;
  offen: number;
  sauber: number;
  punkte: number;
  letzterZeiger: { x: number; y: number } | null;
}

export type Ereignis =
  | { art: 'neu'; nr: number; anzahl: number }
  | { art: 'stellen'; stift: number; stufe: number; passt: boolean; fehlgriff: boolean }
  | { art: 'wahl'; stift: number }
  | { art: 'offen'; nr: number; sauber: boolean }
  | { art: 'abgelaufen'; nr: number };

export type Ein = Pick<Eingabe, 'aktion' | 'klick' | 'zeiger' | 'richtungNeu'>;
export const leer = (): Ein => ({ aktion: false, klick: false, zeiger: { x: 0, y: 0, aktiv: false }, richtungNeu: { x: 0, y: 0 } });

/** Mitte des Schachts i bei n Stiften */
export function schachtX(i: number, n: number): number {
  return 320 + (i - (n - 1) / 2) * 60;
}

/** Stift unter einem Punkt oder -1 */
export function stiftBei(z: Zustand, x: number, y: number): number {
  if (y < SCHACHT_O - 20 || y > SCHACHT_U + 30) return -1;
  const n = z.stifte.length;
  for (let i = 0; i < n; i++) if (Math.abs(x - schachtX(i, n)) <= SCHACHT_B / 2 + 6) return i;
  return -1;
}

export const zeitFuer = (nr: number): number =>
  Math.max(ZEIT_MIN, ZEIT_START - ZEIT_MINUS * (nr - 1)) + (nr >= VIER_AB ? ZEIT_VIER : 0);
/** 0–1: wie viel Zeit für das aktuelle Schloss noch bleibt */
export const restZeit = (z: Zustand): number => (z.phase === 'stellen' ? Math.max(0, 1 - z.phaseZeit / z.limit) : 0);

/** Oberkante des Zahns bzw. Unterkante des Stifts für eine Stufe (1–4) */
export const stufeY = (s: number) => SCHACHT_U - s * STUFE_H;

const passt = (z: Zustand, i: number) => z.stifte[i] === z.zaehne[i];
export const allesPasst = (z: Zustand) => z.stifte.every((_, i) => passt(z, i));

function neuesSchloss(z: Zustand, r: Zufall, ev: Ereignis[]): void {
  z.nr++;
  const n = z.nr >= VIER_AB ? 4 : 3;
  z.zaehne = Array.from({ length: n }, () => r.ganz(1, STUFEN));
  z.stifte = z.zaehne.map((t) => ((t - 1 + r.ganz(1, STUFEN - 1)) % STUFEN) + 1);
  z.auswahl = 0;
  z.fehlgriffe = 0;
  z.phase = 'stellen';
  z.phaseZeit = 0;
  z.limit = zeitFuer(z.nr);
  ev.push({ art: 'neu', nr: z.nr, anzahl: n });
}

export function neuerZustand(r: Zufall): Zustand {
  const z: Zustand = {
    phase: 'stellen',
    limit: ZEIT_START,
    zeit: 0,
    phaseZeit: 0,
    nr: 0,
    zaehne: [],
    stifte: [],
    auswahl: 0,
    fehlgriffe: 0,
    offen: 0,
    sauber: 0,
    punkte: 0,
    letzterZeiger: null,
  };
  neuesSchloss(z, r, []);
  return z;
}

/** nächster Stift, der noch nicht passt (ab i, rundherum), sonst i */
function naechsterOffener(z: Zustand, i: number): number {
  const n = z.stifte.length;
  for (let k = 1; k <= n; k++) if (!passt(z, (i + k) % n)) return (i + k) % n;
  return i;
}

export function schritt(z: Zustand, dt: number, e: Ein, r: Zufall): Ereignis[] {
  const ev: Ereignis[] = [];
  z.zeit += dt;
  z.phaseZeit += dt;

  if (z.phase === 'oeffnen' || z.phase === 'zu') {
    if (z.phaseZeit >= OEFFNEN) neuesSchloss(z, r, ev);
  } else if (z.phaseZeit >= z.limit) {
    // Zeit abgelaufen: Schloss bleibt zu, kostet ein Leben
    z.phase = 'zu';
    z.phaseZeit = 0;
    ev.push({ art: 'abgelaufen', nr: z.nr });
  } else {
    const n = z.stifte.length;
    // Maus über einem Stift wählt ihn
    if (e.zeiger.aktiv) {
      const lz = z.letzterZeiger;
      if (!lz || lz.x !== e.zeiger.x || lz.y !== e.zeiger.y) {
        const s = stiftBei(z, e.zeiger.x, e.zeiger.y);
        if (s >= 0 && s !== z.auswahl) {
          z.auswahl = s;
          ev.push({ art: 'wahl', stift: s });
        }
        z.letzterZeiger = { x: e.zeiger.x, y: e.zeiger.y };
      }
    }
    if (e.richtungNeu.x) {
      z.auswahl = (z.auswahl + e.richtungNeu.x + n) % n;
      ev.push({ art: 'wahl', stift: z.auswahl });
    }
    // verstellen: Hoch/Runter am gewählten Stift, Klick = eine Stufe höher am angeklickten Stift
    let stift = -1;
    let d = 0;
    if (e.richtungNeu.y) {
      stift = z.auswahl;
      d = -e.richtungNeu.y; // hoch = Stift höher
    } else if (e.aktion && e.klick) {
      stift = stiftBei(z, e.zeiger.x, e.zeiger.y);
      d = 1;
    } else if (e.aktion) {
      stift = z.auswahl;
      d = 1;
    }
    if (stift >= 0) {
      const fehlgriff = passt(z, stift);
      if (fehlgriff) z.fehlgriffe++;
      z.stifte[stift] = ((z.stifte[stift] - 1 + d + STUFEN) % STUFEN) + 1;
      z.auswahl = stift;
      const p = passt(z, stift);
      ev.push({ art: 'stellen', stift, stufe: z.stifte[stift], passt: p, fehlgriff });
      if (allesPasst(z)) {
        const sauber = z.fehlgriffe === 0;
        z.offen++;
        z.punkte += sauber ? 2 : 1;
        if (sauber) z.sauber++;
        z.phase = 'oeffnen';
        z.phaseZeit = 0;
        ev.push({ art: 'offen', nr: z.nr, sauber });
      } else if (p) z.auswahl = naechsterOffener(z, stift);
    }
  }

  return ev;
}

/**
 * Sterne-Schwellen (offen +1, ohne Fehlgriff +1): 10 / 50 / 80.
 * Test mit Leben (Takt gestreut): 0,6 s je Taste 42–52; 0,4 s 58–74; 0,3 s erreicht 80 nach etwa 80–90 s (hält 125–196 s).
 */
export const STERNE: [number, number, number] = [10, 50, 80];
