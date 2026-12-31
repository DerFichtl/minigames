/**
 * Map – Regeln ohne Zeichnen (testbar mit Vitest): Orte auf einem Weg, Figur läuft dazwischen,
 * Aktion am Ort öffnet das Spiel oder schaltet es frei.
 */
import type { Eingabe } from '../kern/eingabe';
import { freischaltbar, type Freischaltbar, type Preis, type Stand } from '../kern/speicher';
import { SCHRANK } from '../schrank/symbol';
import { PLAETZE, PREISE, SCHRANK_PREIS } from './orte';

export interface Ort {
  id: string;
  x: number;
  y: number;
  preis: Preis;
  /** Weglänge vom ersten Ort bis hier */
  s: number;
}

/** Laufgeschwindigkeit der Figur (px/s) */
export const TEMPO = 320;
/** Klick so nah an einem Ort zählt als Klick auf den Ort */
export const ORT_R = 30;

/** Orte für die vorhandenen Spiele, in der Reihenfolge aus orte.ts */
export function orteFuer(ids: string[], preise: Preis[] = PREISE): Ort[] {
  const da = new Set(ids);
  const orte: Ort[] = [];
  let s = 0;
  for (const p of preise) {
    if (!da.has(p.id)) continue;
    const platz = PLAETZE[orte.length];
    if (!platz) break;
    const vor = orte[orte.length - 1];
    if (vor) s += Math.hypot(platz.x - vor.x, platz.y - vor.y);
    orte.push({ id: p.id, x: platz.x, y: platz.y, preis: p, s });
  }
  // Schrank immer am Ende des Weges (wenn ein Platz frei ist)
  const platz = PLAETZE[orte.length];
  if (platz && orte.length) {
    const vor = orte[orte.length - 1];
    s += Math.hypot(platz.x - vor.x, platz.y - vor.y);
    orte.push({ id: SCHRANK, x: platz.x, y: platz.y, preis: SCHRANK_PREIS, s });
  }
  return orte;
}

/** Punkt auf dem Weg bei Weglänge s */
export function punktBei(orte: Ort[], s: number): { x: number; y: number } {
  if (orte.length === 0) return { x: 320, y: 180 };
  if (s <= 0) return { x: orte[0].x, y: orte[0].y };
  for (let i = 1; i < orte.length; i++) {
    const a = orte[i - 1];
    const b = orte[i];
    if (s <= b.s) {
      const t = (s - a.s) / (b.s - a.s || 1);
      return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
    }
  }
  const l = orte[orte.length - 1];
  return { x: l.x, y: l.y };
}

export interface Zustand {
  orte: Ort[];
  /** Figur: Weglänge */
  s: number;
  /** Ziel-Ort (Index) oder -1 */
  ziel: number;
  /** Ort unter dem Zeiger (-1 = keiner) */
  zeigerOrt: number;
}

export type Ereignis =
  | { art: 'oeffnen'; id: string; ort: number }
  | { art: 'freischalten'; id: string; ort: number }
  | { art: 'gesperrt'; id: string; ort: number; grund: Exclude<Freischaltbar, 'offen' | 'ja'> }
  | { art: 'angekommen'; id: string; ort: number }
  | { art: 'los'; ort: number };

export type Ein = Pick<Eingabe, 'aktion' | 'klick' | 'zeiger' | 'richtung' | 'richtungNeu'>;

export const leer = (): Ein => ({
  aktion: false,
  klick: false,
  zeiger: { x: 0, y: 0, aktiv: false },
  richtung: { x: 0, y: 0 },
  richtungNeu: { x: 0, y: 0 },
});

export function neuerZustand(orte: Ort[], startId: string | null): Zustand {
  const i = Math.max(0, orte.findIndex((o) => o.id === startId));
  return { orte, s: orte[i]?.s ?? 0, ziel: -1, zeigerOrt: -1 };
}

/** Index des Ortes, an dem die Figur gerade steht, sonst -1 */
export function ortHier(z: Zustand): number {
  if (z.ziel >= 0) return -1;
  return z.orte.findIndex((o) => Math.abs(o.s - z.s) < 0.5);
}

/** Ort (Index) unter einem Punkt, sonst -1 */
export function ortBei(orte: Ort[], x: number, y: number): number {
  let best = -1;
  let d = ORT_R;
  orte.forEach((o, i) => {
    const e = Math.hypot(o.x - x, o.y - y);
    if (e <= d) {
      d = e;
      best = i;
    }
  });
  return best;
}

/** Nachbar-Ort in Pfeilrichtung (über den Weg), sonst -1 */
export function nachbarInRichtung(orte: Ort[], i: number, rx: number, ry: number): number {
  if (!rx && !ry) return -1;
  const l = Math.hypot(rx, ry);
  let best = -1;
  let bestWert = 0.35;
  for (const j of [i - 1, i + 1]) {
    const o = orte[j];
    if (!o) continue;
    const dx = o.x - orte[i].x;
    const dy = o.y - orte[i].y;
    const wert = (dx * rx + dy * ry) / (Math.hypot(dx, dy) * l || 1);
    if (wert > bestWert) {
      bestWert = wert;
      best = j;
    }
  }
  return best;
}

/** Was passiert bei Aktion an einem Ort */
export function aktionAm(stand: Stand, o: Ort, i: number, alleFrei = false): Ereignis {
  if (alleFrei || o.id === SCHRANK) return { art: 'oeffnen', id: o.id, ort: i };
  const f = freischaltbar(stand, o.preis);
  if (f === 'offen') return { art: 'oeffnen', id: o.id, ort: i };
  if (f === 'ja') return { art: 'freischalten', id: o.id, ort: i };
  return { art: 'gesperrt', id: o.id, ort: i, grund: f };
}

/** Ein fester Schritt. Ändert den Stand nicht (das macht der Aufrufer bei „freischalten“). */
export function schritt(z: Zustand, dt: number, e: Ein, stand: Stand, alleFrei = false): Ereignis[] {
  const ev: Ereignis[] = [];
  const orte = z.orte;
  if (!orte.length) return ev;

  // Zeiger: Ort darunter merken (zum Hervorheben)
  if (e.zeiger.aktiv) z.zeigerOrt = ortBei(orte, e.zeiger.x, e.zeiger.y);

  const hier = ortHier(z);
  if (e.aktion) {
    if (e.klick) {
      const k = ortBei(orte, e.zeiger.x, e.zeiger.y);
      if (k >= 0 && k === hier) ev.push(aktionAm(stand, orte[k], k, alleFrei));
      else if (k >= 0) {
        z.ziel = k;
        ev.push({ art: 'los', ort: k });
      }
    } else if (hier >= 0) ev.push(aktionAm(stand, orte[hier], hier, alleFrei));
  }

  // Pfeile: von einem Ort zum Nachbarn; gehalten = weiterlaufen
  if (z.ziel < 0 && hier >= 0 && !ev.length) {
    const r = e.richtungNeu.x || e.richtungNeu.y ? e.richtungNeu : e.richtung;
    const n = nachbarInRichtung(orte, hier, r.x, r.y);
    if (n >= 0) {
      z.ziel = n;
      ev.push({ art: 'los', ort: n });
    }
  }

  if (z.ziel >= 0) {
    const ziel = orte[z.ziel].s;
    const d = ziel - z.s;
    const weg = TEMPO * dt;
    if (Math.abs(d) <= weg) {
      z.s = ziel;
      const i = z.ziel;
      z.ziel = -1;
      ev.push({ art: 'angekommen', id: orte[i].id, ort: i });
    } else z.s += Math.sign(d) * weg;
  }
  return ev;
}
