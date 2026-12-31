/**
 * Fang mich – reine Spielregeln, ohne Zeichnen (testbar mit Vitest).
 * Ein Block prallt durch das Feld. Aktion fängt ihn, wenn das Fadenkreuz auf ihm liegt (Klick: dort, wo geklickt wird).
 * Nach jedem Fang taucht er woanders auf und wird schneller. Jeder Block bleibt nur eine Weile (wird kürzer);
 * entwischt er, kostet das ein Leben. Daneben kostet einen Punkt. Endlos, bis die Leben aufgebraucht sind (Hülle).
 */
import type { Eingabe } from '../../kern/eingabe';
import type { Zufall } from '../../kern/zufall';

/** Spielfeld (Innenkante) */
/** links bleibt Platz für den Zuschauer */
export const FELD = { l: 100, r: 620, o: 60, u: 340 } as const;
export const BLOCK = 40;
/** so lange bleibt ein Block, bevor er entwischt (sinkt je Fang bis zum Minimum) */
export const BLEIBT_START = 4;
export const BLEIBT_MINUS = 0.04;
export const BLEIBT_MIN = 1.5;
export const TEMPO_START = 170;
export const TEMPO_FAKTOR = 1.05;
export const TEMPO_MAX = 460;
/** Fadenkreuz mit Pfeilen/WASD, px/s */
export const KREUZ_TEMPO = 400;
/** so viel Rand um den Block zählt noch als Treffer */
export const TOLERANZ = 6;
/** Auftauchen nach einem Fang (in dieser Zeit nicht fangbar) */
export const ERSCHEINEN = 0.25;
/** Fang innerhalb dieser Zeit nach dem Auftauchen = schnell (+1) */
export const SCHNELL = 0.7;
/** neuer Block taucht mindestens so weit vom Fadenkreuz entfernt auf */
export const ABSTAND_MIN = 140;

export interface Zustand {
  phase: 'spiel';
  /** so lange bleibt der aktuelle Block (ab dem Auftauchen) */
  bleibt: number;
  block: { x: number; y: number; vx: number; vy: number };
  /** Zeit seit dem Auftauchen */
  alter: number;
  tempo: number;
  kreuz: { x: number; y: number };
  letzterZeiger: { x: number; y: number } | null;
  treffer: number;
  schnell: number;
  fehl: number;
  punkte: number;
}

export type Ereignis =
  | { art: 'fang'; x: number; y: number; schnell: boolean; nr: number }
  | { art: 'daneben'; x: number; y: number }
  | { art: 'abprall'; x: number; y: number; wand: 'l' | 'r' | 'o' | 'u' }
  | { art: 'auftauchen'; x: number; y: number }
  | { art: 'entwischt'; x: number; y: number };

/** Teil der Eingabe, den das Spiel braucht */
export type Ein = Pick<Eingabe, 'aktion' | 'klick' | 'zeiger' | 'richtung'>;

export const leer = (): Ein => ({ aktion: false, klick: false, zeiger: { x: 0, y: 0, aktiv: false }, richtung: { x: 0, y: 0 } });

const klemm = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

/** zufällige schräge Richtung (nie fast waagrecht oder senkrecht) */
function richtung(r: Zufall, tempo: number): { vx: number; vy: number } {
  const w = r.bereich(0.35, 1.2) + r.ganz(0, 3) * (Math.PI / 2);
  return { vx: Math.cos(w) * tempo, vy: Math.sin(w) * tempo };
}

function ort(r: Zufall, weg: { x: number; y: number }): { x: number; y: number } {
  const h = BLOCK / 2;
  let p = { x: 320, y: 200 };
  for (let i = 0; i < 20; i++) {
    p = { x: Math.round(r.bereich(FELD.l + h, FELD.r - h)), y: Math.round(r.bereich(FELD.o + h, FELD.u - h)) };
    if (Math.hypot(p.x - weg.x, p.y - weg.y) >= ABSTAND_MIN) break;
  }
  return p;
}

export function neuerZustand(r: Zufall): Zustand {
  const kreuz = { x: 320, y: 200 };
  const p = ort(r, kreuz);
  return {
    phase: 'spiel',
    bleibt: BLEIBT_START,
    block: { ...p, ...richtung(r, TEMPO_START) },
    alter: ERSCHEINEN,
    tempo: TEMPO_START,
    kreuz,
    letzterZeiger: null,
    treffer: 0,
    schnell: 0,
    fehl: 0,
    punkte: 0,
  };
}

export const fangbar = (z: Zustand) => z.alter >= ERSCHEINEN;
export const bleibtFuer = (treffer: number) => Math.max(BLEIBT_MIN, BLEIBT_START - BLEIBT_MINUS * treffer);
/** 0–1: wie lange der Block noch bleibt */
export const restBleiben = (z: Zustand) => Math.max(0, 1 - z.alter / z.bleibt);

export function trifft(z: Zustand, x: number, y: number): boolean {
  const h = BLOCK / 2 + TOLERANZ;
  return Math.abs(x - z.block.x) <= h && Math.abs(y - z.block.y) <= h;
}

/** Ein fester Schritt. Gibt die Ereignisse zurück (für Effekte und Ton). */
export function schritt(z: Zustand, dt: number, e: Ein, r: Zufall): Ereignis[] {
  const ev: Ereignis[] = [];

  // Fadenkreuz: Maus setzt es direkt, Pfeile/WASD schieben es
  if (e.zeiger.aktiv) {
    const lz = z.letzterZeiger;
    if (!lz || lz.x !== e.zeiger.x || lz.y !== e.zeiger.y || e.klick) {
      z.kreuz = { x: klemm(e.zeiger.x, FELD.l, FELD.r), y: klemm(e.zeiger.y, FELD.o, FELD.u) };
      z.letzterZeiger = { x: e.zeiger.x, y: e.zeiger.y };
    }
  }
  const { x: rx, y: ry } = e.richtung;
  if (rx || ry) {
    const n = Math.hypot(rx, ry);
    z.kreuz.x = klemm(z.kreuz.x + (rx / n) * KREUZ_TEMPO * dt, FELD.l, FELD.r);
    z.kreuz.y = klemm(z.kreuz.y + (ry / n) * KREUZ_TEMPO * dt, FELD.o, FELD.u);
  }

  // Block bewegt sich und prallt an den Wänden ab
  const b = z.block;
  const h = BLOCK / 2;
  z.alter += dt;
  b.x += b.vx * dt;
  b.y += b.vy * dt;
  if (b.x < FELD.l + h) {
    b.x = 2 * (FELD.l + h) - b.x;
    b.vx = Math.abs(b.vx);
    ev.push({ art: 'abprall', x: FELD.l, y: b.y, wand: 'l' });
  } else if (b.x > FELD.r - h) {
    b.x = 2 * (FELD.r - h) - b.x;
    b.vx = -Math.abs(b.vx);
    ev.push({ art: 'abprall', x: FELD.r, y: b.y, wand: 'r' });
  }
  if (b.y < FELD.o + h) {
    b.y = 2 * (FELD.o + h) - b.y;
    b.vy = Math.abs(b.vy);
    ev.push({ art: 'abprall', x: b.x, y: FELD.o, wand: 'o' });
  } else if (b.y > FELD.u - h) {
    b.y = 2 * (FELD.u - h) - b.y;
    b.vy = -Math.abs(b.vy);
    ev.push({ art: 'abprall', x: b.x, y: FELD.u, wand: 'u' });
  }

  // Fangen
  if (e.aktion) {
    const { x, y } = z.kreuz;
    if (fangbar(z) && trifft(z, x, y)) {
      const schnell = z.alter - ERSCHEINEN <= SCHNELL;
      z.treffer++;
      z.punkte += schnell ? 2 : 1;
      if (schnell) z.schnell++;
      ev.push({ art: 'fang', x: b.x, y: b.y, schnell, nr: z.treffer });
      z.tempo = Math.min(TEMPO_MAX, z.tempo * TEMPO_FAKTOR);
      const p = ort(r, z.kreuz);
      Object.assign(b, p, richtung(r, z.tempo));
      z.alter = 0;
      z.bleibt = bleibtFuer(z.treffer);
      ev.push({ art: 'auftauchen', x: p.x, y: p.y });
    } else if (z.alter >= ERSCHEINEN) {
      z.fehl++;
      z.punkte = Math.max(0, z.punkte - 1);
      ev.push({ art: 'daneben', x, y });
    }
  }

  // nicht gefangen: Block entwischt (Leben), ein neuer taucht auf
  if (z.alter >= z.bleibt) {
    ev.push({ art: 'entwischt', x: b.x, y: b.y });
    const p = ort(r, z.kreuz);
    Object.assign(b, p, richtung(r, z.tempo));
    z.alter = 0;
    z.bleibt = bleibtFuer(z.treffer);
    ev.push({ art: 'auftauchen', x: p.x, y: p.y });
  }
  return ev;
}

/**
 * Sterne-Schwellen (1 Punkt je Fang, +1 wenn schnell, daneben −1): 2 / 30 / 75.
 * Test mit Leben: gemächlicher Spieler (0,8 s, unsicher) 2–15 Punkte = 1 Stern; guter Spieler (0,45 s, sicher) 79–181 Punkte nach 60–118 s.
 */
export const STERNE: [number, number, number] = [2, 30, 75];
