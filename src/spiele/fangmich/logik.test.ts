import { describe, expect, it } from 'vitest';
import { DT } from '../../kern/schleife';
import { sterneFuer } from '../../kern/speicher';
import { neuerZufall } from '../../kern/zufall';
import { LebenSim } from '../../../pruefung/leben-sim';
import {
  BLEIBT_MIN,
  BLEIBT_START,
  BLOCK,
  bleibtFuer,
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

/** höchstens so lange spielen die Test-Spieler (s) */
const GRENZE = 300;

/** Tastatur-Spieler: steuert das Fadenkreuz zum Block, drückt nach kurzer Reaktionszeit; spielt, bis die Leben weg sind */
export function tastaturLauf(seed: number, reaktion = 0.15): { z: Zustand; ev: Ereignis[]; t: number } {
  const r = neuerZufall(seed);
  const z = neuerZustand(r);
  const ev: Ereignis[] = [];
  const leben = new LebenSim();
  let drauf = 0;
  let t = 0;
  while (!leben.aus && t < GRENZE) {
    const e = leer();
    const dx = z.block.x - z.kreuz.x;
    const dy = z.block.y - z.kreuz.y;
    e.richtung = { x: Math.abs(dx) > 8 ? Math.sign(dx) : 0, y: Math.abs(dy) > 8 ? Math.sign(dy) : 0 };
    // Lage im nächsten Schritt (der Block bewegt sich weiter, bevor gefangen wird)
    const nx = z.kreuz.x - z.block.vx * DT;
    const ny = z.kreuz.y - z.block.vy * DT;
    drauf = trifft(z, nx, ny) && trifft(z, z.kreuz.x, z.kreuz.y) && z.alter >= ERSCHEINEN ? drauf + DT : 0;
    if (drauf >= reaktion) e.aktion = true;
    const neu = schritt(z, DT, e, r);
    leben.schritt(DT);
    for (const x of neu) if (x.art === 'entwischt') leben.verlieren();
    ev.push(...neu);
    t += DT;
  }
  return { z, ev, t };
}

/**
 * Maus-Spieler: klickt nach einer Reaktionszeit auf den Block. Je schneller der Block, desto eher daneben:
 * Fehlklick-Chance = (Tempo − 150) / `sicher` (höchstens 0,7); nach einem Fehlklick nochmal nach der Reaktionszeit.
 */
export function mausLauf(seed: number, reaktion = 0.45, sicher = 800): { z: Zustand; t: number } {
  const r = neuerZufall(seed);
  const rp = neuerZufall(seed + 500);
  const z = neuerZustand(r);
  const leben = new LebenSim();
  let t = 0;
  let warten = reaktion;
  while (!leben.aus && t < GRENZE) {
    let e = leer();
    if (z.alter >= ERSCHEINEN) warten -= DT;
    if (warten <= 0) {
      warten = reaktion;
      const fehl = rp.chance(Math.min(0.7, Math.max(0, (z.tempo - 150) / sicher)));
      e = fehl ? klick(z.block.x > 360 ? FELD.l + 10 : FELD.r - 10, 70) : klick(z.block.x + z.block.vx * DT, z.block.y + z.block.vy * DT);
    }
    const neu = schritt(z, DT, e, r);
    leben.schritt(DT);
    for (const x of neu) {
      if (x.art === 'entwischt') leben.verlieren();
      if (x.art === 'auftauchen') warten = reaktion;
    }
    t += DT;
  }
  return { z, t };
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

  it('Block entwischt nach seiner Zeit, der nächste taucht auf; die Zeit wird je Fang kürzer', () => {
    const r = neuerZufall(9);
    const z = neuerZustand(r);
    const ev: Ereignis[] = [];
    let t = 0;
    while (!ev.some((e) => e.art === 'entwischt')) {
      ev.push(...schritt(z, DT, leer(), r));
      t += DT;
    }
    expect(t).toBeCloseTo(BLEIBT_START - ERSCHEINEN, 1);
    expect(ev[ev.length - 1].art).toBe('auftauchen');
    expect(z.alter).toBe(0);
    expect(bleibtFuer(0)).toBe(BLEIBT_START);
    expect(bleibtFuer(10)).toBeLessThan(BLEIBT_START);
    expect(bleibtFuer(1000)).toBe(BLEIBT_MIN);
  });

  it('nichts tun: alle Leben in 5–15 s weg; daneben klicken kostet kein Leben', () => {
    const nichts = mausLauf(1, 99);
    expect(nichts.t).toBeGreaterThan(5);
    expect(nichts.t).toBeLessThan(15);
    const ev = tastaturLauf(1).ev;
    expect(ev.filter((e) => e.art === 'daneben')).toHaveLength(0);
  });

  it('Tastatur allein reicht für viele Fänge', () => {
    const { z } = tastaturLauf(1);
    expect(z.treffer).toBeGreaterThan(30);
    expect(z.fehl).toBe(0);
  });
});

describe('Fang mich: Sterne', () => {
  it('Schwellen steigen', () => {
    expect(STERNE[0]).toBeLessThan(STERNE[1]);
    expect(STERNE[1]).toBeLessThan(STERNE[2]);
  });
  it('1 Stern leicht, 3 Sterne für gute Spieler nach etwa 60–90 s', () => {
    const seeds = [1, 2, 3, 4, 5, 6];
    for (const s of seeds) {
      // gemächlich (0,8 s Reaktion, unsicher): mindestens 1 Stern
      const leicht = mausLauf(s, 0.8, 500);
      expect(sterneFuer(leicht.z.punkte, STERNE)).toBeGreaterThanOrEqual(1);
      // guter Spieler (0,45 s, sicher): 3 Sterne, aber erst nach etwa einer Minute
      const gut = mausLauf(s, 0.45, 900);
      expect(sterneFuer(gut.z.punkte, STERNE)).toBe(3);
      expect(gut.t).toBeGreaterThan(55);
    }
    expect(sterneFuer(mausLauf(1, 99).z.punkte, STERNE)).toBe(0);
  });
});
