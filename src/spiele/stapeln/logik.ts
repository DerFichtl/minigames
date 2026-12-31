/**
 * Stapeln – reine Spielregeln, ohne Zeichnen (testbar mit Vitest).
 * Ein Wagen fährt unten hin und her, oben hängt ein Block. Aktion lässt ihn fallen.
 * Landet er auf dem Wagen oder dem Stapel, fährt er mit; sonst zerplatzt er.
 */

export const BLOECKE = 10;
/** perfekte Landungen bringen je eine Münze, höchstens so viele je Runde */
export const MUENZEN = 6;
export const BLOCK_B = 40;
export const BLOCK_H = 20;
export const WAGEN_B = 120;
/** Oberkante des Wagens */
export const WAGEN_Y = 280;
export const BODEN_Y = 320;
/** Wagenmitte bewegt sich zwischen diesen Grenzen */
export const WAGEN_MIN = 90;
export const WAGEN_MAX = 550;
/** Ort des hängenden Blocks (Mitte x, Oberkante y) */
export const HAKEN_X = 320;
export const HAKEN_Y = 40;
export const SCHWERKRAFT = 1600;
export const TEMPO_START = 150;
export const TEMPO_PLUS = 14;
/** Abstand von der Mitte der Auflage, der noch „perfekt“ zählt */
export const PERFEKT = 6;
/** nach so langer Wartezeit fällt der Block von selbst (Runde bleibt unter 60 s) */
export const WARTEN_MAX = 4.5;
export const ERSCHEINEN = 0.35;
export const NACH_WURF = 0.35;

export interface Block {
  /** Mitte relativ zur Wagenmitte */
  dx: number;
  /** Oberkante */
  y: number;
  perfekt: boolean;
}

export type Phase = 'erscheint' | 'haengt' | 'faellt' | 'wartet' | 'fertig';

export interface Zustand {
  phase: Phase;
  phaseZeit: number;
  wagenX: number;
  richtung: 1 | -1;
  tempo: number;
  /** fallender Block: Mitte x, Oberkante y */
  fall: { x: number; y: number; vy: number } | null;
  stapel: Block[];
  geworfen: number;
  gelandet: number;
  perfekt: number;
  fehl: number;
  punkte: number;
}

export type Ereignis =
  | { art: 'abwurf'; selbst: boolean }
  | { art: 'landung'; x: number; y: number; perfekt: boolean; auf: 'wagen' | 'block'; abstand: number }
  | { art: 'fehlwurf'; x: number; y: number; grund: 'boden' | 'kante' | 'seite' }
  | { art: 'neu' }
  | { art: 'ende'; punkte: number };

export function neuerZustand(startX = 200, richtung: 1 | -1 = 1): Zustand {
  return {
    phase: 'erscheint',
    phaseZeit: 0,
    wagenX: Math.max(WAGEN_MIN, Math.min(WAGEN_MAX, startX)),
    richtung,
    tempo: TEMPO_START,
    fall: null,
    stapel: [],
    geworfen: 0,
    gelandet: 0,
    perfekt: 0,
    fehl: 0,
    punkte: 0,
  };
}

/** Oberkante des hängenden Blocks (mit Einflug-Animation beim Erscheinen) */
export function haengendY(z: Zustand): number {
  if (z.phase === 'erscheint') {
    const t = Math.min(1, z.phaseZeit / ERSCHEINEN);
    return HAKEN_Y - 60 * Math.pow(1 - t, 3);
  }
  return HAKEN_Y;
}

/** Wie lange der Block noch hängt, bevor er von selbst fällt (0–1, 1 = voll) */
export function restWarten(z: Zustand): number {
  return z.phase === 'haengt' ? Math.max(0, 1 - z.phaseZeit / WARTEN_MAX) : 1;
}

interface Flaeche {
  y: number;
  x: number;
  b: number;
  auf: 'wagen' | 'block';
}

function flaechen(z: Zustand): Flaeche[] {
  const f: Flaeche[] = [{ y: WAGEN_Y, x: z.wagenX, b: WAGEN_B, auf: 'wagen' }];
  for (const s of z.stapel) f.push({ y: s.y, x: z.wagenX + s.dx, b: BLOCK_B, auf: 'block' });
  return f;
}

function wechsel(z: Zustand, p: Phase): void {
  z.phase = p;
  z.phaseZeit = 0;
}

function aufgeloest(z: Zustand, ev: Ereignis[]): void {
  z.fall = null;
  z.geworfen++;
  if (z.geworfen >= BLOECKE) {
    wechsel(z, 'fertig');
    ev.push({ art: 'ende', punkte: z.punkte });
  } else {
    wechsel(z, 'wartet');
  }
}

/** Ein fester Schritt. `aktion` = in diesem Schritt gedrückt. Gibt die Ereignisse zurück (für Effekte und Ton). */
export function schritt(z: Zustand, dt: number, aktion: boolean): Ereignis[] {
  const ev: Ereignis[] = [];
  if (z.phase === 'fertig') return ev;
  z.phaseZeit += dt;

  // Wagen fährt hin und her
  z.wagenX += z.richtung * z.tempo * dt;
  if (z.wagenX > WAGEN_MAX) {
    z.wagenX = WAGEN_MAX - (z.wagenX - WAGEN_MAX);
    z.richtung = -1;
  } else if (z.wagenX < WAGEN_MIN) {
    z.wagenX = WAGEN_MIN + (WAGEN_MIN - z.wagenX);
    z.richtung = 1;
  }

  switch (z.phase) {
    case 'erscheint':
      if (z.phaseZeit >= ERSCHEINEN) wechsel(z, 'haengt');
      break;
    case 'haengt': {
      const selbst = z.phaseZeit >= WARTEN_MAX;
      if (aktion || selbst) {
        z.fall = { x: HAKEN_X, y: HAKEN_Y, vy: 0 };
        z.tempo = TEMPO_START + TEMPO_PLUS * (z.geworfen + 1);
        wechsel(z, 'faellt');
        ev.push({ art: 'abwurf', selbst: !aktion });
      }
      break;
    }
    case 'faellt': {
      const f = z.fall!;
      const untenVorher = f.y + BLOCK_H;
      f.vy += SCHWERKRAFT * dt;
      f.y += f.vy * dt;
      const unten = f.y + BLOCK_H;
      // gegen die Seite eines Stapel-Blocks gestoßen?
      for (const s of z.stapel) {
        const sx = z.wagenX + s.dx;
        if (Math.abs(sx - f.x) < BLOCK_B - 0.01 && s.y < unten - 0.01 && s.y + BLOCK_H > f.y + 0.01 && s.y < untenVorher - 0.01) {
          z.fehl++;
          ev.push({ art: 'fehlwurf', x: f.x, y: f.y + BLOCK_H / 2, grund: 'seite' });
          aufgeloest(z, ev);
          return ev;
        }
      }
      // höchste getroffene Fläche
      let treffer: Flaeche | null = null;
      for (const fl of flaechen(z)) {
        if (fl.y >= untenVorher - 0.01 && fl.y <= unten && Math.abs(fl.x - f.x) < (BLOCK_B + fl.b) / 2) {
          if (!treffer || fl.y < treffer.y) treffer = fl;
        }
      }
      if (treffer) {
        const abstand = Math.abs(f.x - treffer.x);
        if (abstand <= treffer.b / 2) {
          const perfekt = abstand <= PERFEKT;
          z.stapel.push({ dx: f.x - z.wagenX, y: treffer.y - BLOCK_H, perfekt });
          z.gelandet++;
          z.punkte += 1;
          if (perfekt) {
            z.perfekt++;
            z.punkte += 1;
          }
          ev.push({ art: 'landung', x: f.x, y: treffer.y, perfekt, auf: treffer.auf, abstand: f.x - treffer.x });
        } else {
          z.fehl++;
          ev.push({ art: 'fehlwurf', x: f.x, y: treffer.y, grund: 'kante' });
        }
        aufgeloest(z, ev);
      } else if (unten >= BODEN_Y) {
        z.fehl++;
        ev.push({ art: 'fehlwurf', x: f.x, y: BODEN_Y, grund: 'boden' });
        aufgeloest(z, ev);
      }
      break;
    }
    case 'wartet':
      if (z.phaseZeit >= NACH_WURF) {
        wechsel(z, 'erscheint');
        ev.push({ art: 'neu' });
      }
      break;
  }
  return ev;
}

/** Was passiert, wenn jetzt gedrückt wird? (für den Demo-Spieler) */
export function vorhersage(z: Zustand, dt: number): Ereignis | null {
  if (z.phase !== 'haengt') return null;
  const kopie: Zustand = structuredClone(z);
  let ev = schritt(kopie, dt, true);
  for (let i = 0; i < 240; i++) {
    const r = ev.find((e) => e.art === 'landung' || e.art === 'fehlwurf');
    if (r) return r;
    ev = schritt(kopie, dt, false);
  }
  return null;
}

/** Sterne-Schwellen: 5 / 10 / 14 Punkte (1 Punkt je Landung, +1 bei „perfekt“, höchstens 20). */
export const STERNE: [number, number, number] = [5, 10, 14];
