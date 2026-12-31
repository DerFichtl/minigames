import { describe, expect, it } from 'vitest';
import { DT } from '../../kern/schleife';
import { sterneFuer } from '../../kern/speicher';
import { neuerZufall } from '../../kern/zufall';
import {
  BLOCK,
  DAUER,
  type Ein,
  ERSCHEINEN,
  type Ereignis,
  FELD,
  KREUZ_TEMPO,
  leer,
  neuerZustand,
  schritt,
  STERNE,
  TEMPO_START,
  trifft,
  type Zustand,
} from './logik';

const klick = (x: number, y: number): Ein => ({ ...leer(), aktion: true, klick: true, zeiger: { x, y, aktiv: true } });

/** Tastatur-Spieler: steuert das Fadenkreuz zum Block, drückt nach kurzer Reaktionszeit */
export function tastaturLauf(seed: number, reaktion = 0.15): { z: Zustand; ev: Ereignis[] } {
  const r = neuerZufall(seed);
  const z = neuerZustand(r);
  const ev: Ereignis[] = [];
  let drauf = 0;
  while (z.phase === 'spiel') {
    const e = leer();
    const dx = z.block.x - z.kreuz.x;
    const dy = z.block.y - z.kreuz.y;
    e.richtung = { x: Math.abs(dx) > 8 ? Math.sign(dx) : 0, y: Math.abs(dy) > 8 ? Math.sign(dy) : 0 };
    // Lage im nächsten Schritt (der Block bewegt sich weiter, bevor gefangen wird)
    const nx = z.kreuz.x - z.block.vx * DT;
    const ny = z.kreuz.y - z.block.vy * DT;
    drauf = trifft(z, nx, ny) && trifft(z, z.kreuz.x, z.kreuz.y) && z.alter >= ERSCHEINEN ? drauf + DT : 0;
    if (drauf >= reaktion) e.aktion = true;
    ev.push(...schritt(z, DT, e, r));
  }
  return { z, ev };
}

/** Maus-Spieler: klickt nach einer Reaktionszeit auf den Block */
export function mausLauf(seed: number, reaktion = 0.45): Zustand {
  const r = neuerZufall(seed);
  const z = neuerZustand(r);
  while (z.phase === 'spiel') {
    const e = z.alter >= reaktion ? klick(z.block.x, z.block.y) : leer();
    schritt(z, DT, e, r);
  }
  return z;
}

describe('Fang mich: Regeln', () => {
  it('Klick auf den Block fängt ihn: +2 (schnell), Block taucht woanders auf und wird schneller', () => {
    const r = neuerZufall(3);
    const z = neuerZustand(r);
    const { x, y } = z.block;
    const ev = schritt(z, DT, klick(x + z.block.vx * DT, y + z.block.vy * DT), r);
    expect(ev.find((e) => e.art === 'fang')).toMatchObject({ schnell: true, nr: 1 });
    expect(z.punkte).toBe(2);
    expect(z.tempo).toBeGreaterThan(TEMPO_START);
    expect(Math.hypot(z.block.vx, z.block.vy)).toBeCloseTo(z.tempo, 5);
    expect(Math.hypot(z.block.x - z.kreuz.x, z.block.y - z.kreuz.y)).toBeGreaterThanOrEqual(100);
    expect(z.alter).toBe(0);
  });

  it('langsamer Fang zählt nur 1', () => {
    const r = neuerZufall(4);
    const z = neuerZustand(r);
    for (let i = 0; i < 100; i++) schritt(z, DT, leer(), r);
    schritt(z, DT, klick(z.block.x + z.block.vx * DT, z.block.y + z.block.vy * DT), r);
    expect(z.treffer).toBe(1);
    expect(z.punkte).toBe(1);
  });

  it('gleich nach dem Auftauchen nicht fangbar', () => {
    const r = neuerZufall(5);
    const z = neuerZustand(r);
    schritt(z, DT, klick(z.block.x, z.block.y), r);
    const ev = schritt(z, DT, klick(z.block.x, z.block.y), r);
    expect(ev).toEqual([]);
    expect(z.treffer).toBe(1);
    expect(z.fehl).toBe(0);
  });

  it('daneben kostet einen Punkt (nie unter 0), die Zeit läuft normal', () => {
    const r = neuerZufall(6);
    const z = neuerZustand(r);
    const weg = () => klick(z.block.x > 320 ? 40 : 600, z.block.y > 200 ? 70 : 330);
    let ev = schritt(z, DT, weg(), r);
    expect(ev.some((e) => e.art === 'daneben')).toBe(true);
    expect(z.punkte).toBe(0);
    expect(z.rest).toBeCloseTo(DAUER - DT, 5);
    schritt(z, DT, klick(z.block.x + z.block.vx * DT, z.block.y + z.block.vy * DT), r);
    expect(z.punkte).toBe(2);
    for (let i = 0; i < 20; i++) schritt(z, DT, { ...weg(), aktion: false }, r);
    ev = schritt(z, DT, weg(), r);
    expect(ev.some((e) => e.art === 'daneben')).toBe(true);
    expect(z.punkte).toBe(1);
    expect(z.fehl).toBe(2);
  });

  it('Block bleibt im Feld und prallt ab', () => {
    const r = neuerZufall(7);
    const z = neuerZustand(r);
    let prall = 0;
    for (let i = 0; i < 600; i++) {
      prall += schritt(z, DT, leer(), r).filter((e) => e.art === 'abprall').length;
      expect(z.block.x).toBeGreaterThanOrEqual(FELD.l + BLOCK / 2);
      expect(z.block.x).toBeLessThanOrEqual(FELD.r - BLOCK / 2);
      expect(z.block.y).toBeGreaterThanOrEqual(FELD.o + BLOCK / 2);
      expect(z.block.y).toBeLessThanOrEqual(FELD.u - BLOCK / 2);
    }
    expect(prall).toBeGreaterThan(3);
  });

  it('Fadenkreuz: Pfeile schieben, Maus setzt, bleibt im Feld', () => {
    const r = neuerZufall(8);
    const z = neuerZustand(r);
    const e = leer();
    e.richtung = { x: 1, y: 0 };
    for (let i = 0; i < 30; i++) schritt(z, DT, e, r);
    expect(z.kreuz.x).toBeCloseTo(320 + KREUZ_TEMPO * 0.5, 0);
    for (let i = 0; i < 120; i++) schritt(z, DT, e, r);
    expect(z.kreuz.x).toBe(FELD.r);
    schritt(z, DT, { ...leer(), zeiger: { x: 100, y: 100, aktiv: true } }, r);
    expect(z.kreuz).toEqual({ x: 100, y: 100 });
    // ruhender Zeiger überschreibt die Pfeile nicht
    e.zeiger = { x: 100, y: 100, aktiv: true };
    schritt(z, DT, e, r);
    expect(z.kreuz.x).toBeGreaterThan(100);
  });

  it('Runde endet nach 20 s genau einmal, danach passiert nichts', () => {
    const r = neuerZufall(9);
    const z = neuerZustand(r);
    const ende: Ereignis[] = [];
    let t = 0;
    while (z.phase === 'spiel') {
      ende.push(...schritt(z, DT, leer(), r).filter((e) => e.art === 'ende'));
      t += DT;
    }
    expect(t).toBeCloseTo(DAUER, 1);
    expect(ende).toEqual([{ art: 'ende', punkte: 0 }]);
    expect(schritt(z, DT, klick(z.block.x, z.block.y), r)).toEqual([]);
  });

  it('Tastatur allein reicht für Fänge', () => {
    const { z, ev } = tastaturLauf(1);
    expect(z.treffer).toBeGreaterThan(5);
    expect(z.fehl).toBe(0);
    expect(ev.filter((e) => e.art === 'ende')).toHaveLength(1);
  });
});

describe('Fang mich: Sterne', () => {
  it('Schwellen steigen', () => {
    expect(STERNE[0]).toBeLessThan(STERNE[1]);
    expect(STERNE[1]).toBeLessThan(STERNE[2]);
  });
  it('3 Sterne sind mit Tastatur allein erreichbar, langsame Spieler bekommen 1–2, Nichtstun 0', () => {
    const seeds = [1, 2, 3, 4, 5, 6, 7, 8];
    const tast = seeds.map((s) => tastaturLauf(s).z.punkte);
    const tastLangsam = seeds.map((s) => tastaturLauf(s, 0.6).z.punkte);
    const mausLangsam = seeds.map((s) => mausLauf(s, 1.2).punkte);
    for (const p of tast) expect(sterneFuer(p, STERNE)).toBe(3);
    for (const p of [...tastLangsam, ...mausLangsam]) {
      expect(sterneFuer(p, STERNE)).toBeGreaterThanOrEqual(1);
      expect(sterneFuer(p, STERNE)).toBeLessThanOrEqual(2);
    }
    expect(sterneFuer(mausLauf(1, 99).punkte, STERNE)).toBe(0);
  });
});
