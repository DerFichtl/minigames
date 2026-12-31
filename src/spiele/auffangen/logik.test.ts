import { describe, expect, it } from 'vitest';
import { DT } from '../../kern/schleife';
import { sterneFuer } from '../../kern/speicher';
import { neuerZufall } from '../../kern/zufall';
import {
  BALKEN_B,
  BALKEN_MAX,
  BALKEN_MIN,
  BALKEN_Y,
  type Ereignis,
  GOLD,
  KUGELN,
  leer,
  neuerZustand,
  schritt,
  SPRUNG_MAX,
  STERNE,
  TEMPO_TASTE,
  type Zustand,
} from './logik';

/** Tastatur-Spieler: fährt zur untersten Kugel; `traege` = so viele Sekunden Verzögerung beim Hinsehen */
export function lauf(seed: number, traege = 0, maus = false): { z: Zustand; ev: Ereignis[]; t: number } {
  const r = neuerZufall(seed);
  const z = neuerZustand();
  const ev: Ereignis[] = [];
  let t = 0;
  while (z.phase === 'spiel' && t < 120) {
    const e = leer();
    const ziel = [...z.kugeln].filter((k) => k.y > 50 + traege * k.tempo).sort((a, b) => b.y - a.y)[0];
    if (ziel) {
      if (maus) e.zeiger = { x: ziel.x, y: 200, aktiv: true };
      else if (Math.abs(ziel.x - z.balkenX) > 8) e.richtung = { x: Math.sign(ziel.x - z.balkenX), y: 0 };
    }
    ev.push(...schritt(z, DT, e, r));
    t += DT;
  }
  return { z, ev, t };
}

describe('Auffangen: Regeln', () => {
  it('Pfeile schieben den Balken, er bleibt im Feld', () => {
    const r = neuerZufall(1);
    const z = neuerZustand();
    for (let i = 0; i < 30; i++) schritt(z, DT, { ...leer(), richtung: { x: 1, y: 0 } }, r);
    expect(z.balkenX).toBeCloseTo(320 + TEMPO_TASTE * 0.5, 0);
    for (let i = 0; i < 120; i++) schritt(z, DT, { ...leer(), richtung: { x: 1, y: 0 } }, r);
    expect(z.balkenX).toBe(BALKEN_MAX);
    for (let i = 0; i < 300; i++) schritt(z, DT, { ...leer(), richtung: { x: -1, y: 0 } }, r);
    expect(z.balkenX).toBe(BALKEN_MIN);
  });
  it('Maus: Balken folgt dem Zeiger schnell, ruhender Zeiger stört die Pfeile nicht', () => {
    const r = neuerZufall(2);
    const z = neuerZustand();
    const m = { ...leer(), zeiger: { x: 150, y: 200, aktiv: true } };
    for (let i = 0; i < 20; i++) schritt(z, DT, m, r);
    expect(z.balkenX).toBe(150);
    for (let i = 0; i < 10; i++) schritt(z, DT, { ...m, richtung: { x: 1, y: 0 } }, r);
    expect(z.balkenX).toBeGreaterThan(150);
    const x = z.balkenX;
    schritt(z, DT, m, r);
    expect(z.balkenX).toBe(x);
  });
  it('Kugel auf dem Balken: gefangen (+1 grün, +2 gold); daneben: verpasst', () => {
    const r = neuerZufall(3);
    const z = neuerZustand();
    z.bisWurf = 99;
    z.kugeln = [
      { x: 320, y: BALKEN_Y - 30, tempo: 200, gold: false, alter: 1 },
      { x: 300, y: BALKEN_Y - 60, tempo: 200, gold: true, alter: 1 },
      { x: 320 + BALKEN_B, y: BALKEN_Y - 30, tempo: 200, gold: false, alter: 1 },
    ];
    const ev: Ereignis[] = [];
    for (let i = 0; i < 40; i++) ev.push(...schritt(z, DT, leer(), r));
    expect(ev.filter((e) => e.art === 'fang')).toHaveLength(2);
    expect(ev.filter((e) => e.art === 'verpasst')).toHaveLength(1);
    expect(z.punkte).toBe(3);
    expect(z.erledigt).toBe(3);
  });
  it('20 Kugeln, nie weiter als erreichbar auseinander, dann genau ein Ende', () => {
    const { z, ev, t } = lauf(4, 99);
    const neu = ev.filter((e) => e.art === 'neu') as { x: number }[];
    expect(neu).toHaveLength(KUGELN);
    for (let i = 1; i < neu.length; i++) expect(Math.abs(neu[i].x - neu[i - 1].x)).toBeLessThanOrEqual(SPRUNG_MAX);
    expect(ev.filter((e) => e.art === 'ende')).toHaveLength(1);
    expect(z.fehl + z.gefangen).toBe(KUGELN);
    expect(t).toBeGreaterThan(10);
    expect(t).toBeLessThan(60);
    expect(schritt(z, DT, leer(), neuerZufall(1))).toEqual([]);
  });
  it('genau 5 goldene Kugeln, nie die ersten zwei, und sie fallen schneller', () => {
    const r = neuerZufall(5);
    const z = neuerZustand();
    const alle: { gold: boolean; tempo: number; nr: number }[] = [];
    while (z.phase === 'spiel') {
      const n = z.geworfen;
      schritt(z, DT, leer(), r);
      if (z.geworfen > n) alle.push({ ...z.kugeln[z.kugeln.length - 1], nr: n });
    }
    const gold = alle.filter((k) => k.gold);
    expect(gold).toHaveLength(GOLD);
    expect(alle[0].gold || alle[1].gold).toBe(false);
    const g = gold[0];
    const vorher = alle[g.nr - 1];
    expect(g.tempo).toBeGreaterThan(vorher.tempo * 1.2);
  });
});

describe('Auffangen: Sterne', () => {
  it('Tastatur fehlerfrei = 3 Sterne, Maus auch; träge 1–2; nichts tun 0', () => {
    for (const s of [1, 2, 3, 4, 5, 6]) {
      const gut = lauf(s);
      expect(gut.z.fehl).toBe(0);
      expect(gut.z.punkte).toBe(25);
      expect(sterneFuer(gut.z.punkte, STERNE)).toBe(3);
      expect(sterneFuer(lauf(s, 0, true).z.punkte, STERNE)).toBe(3);
      const traege = sterneFuer(lauf(s, 0.9).z.punkte, STERNE);
      expect(traege).toBeGreaterThanOrEqual(1);
      expect(traege).toBeLessThanOrEqual(2);
      expect(sterneFuer(lauf(s, 99).z.punkte, STERNE)).toBe(0);
    }
  });
});
