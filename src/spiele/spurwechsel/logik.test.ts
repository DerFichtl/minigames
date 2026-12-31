import { describe, expect, it } from 'vitest';
import { DT } from '../../kern/schleife';
import { sterneFuer } from '../../kern/speicher';
import { neuerZufall } from '../../kern/zufall';
import {
  type Ereignis,
  MUENZEN,
  neueStrecke,
  neuerZustand,
  REIHEN,
  type Reihe,
  schritt,
  type Spur,
  spurAn,
  SPUR_Y,
  STERNE,
  WAGEN_B,
  wagenWelt,
  type Zustand,
} from './logik';

/** Zustand mit genau einer Reihe kurz vor dem Wagen */
function mitReihe(belegt: [boolean, boolean, boolean], muenze: Spur | null = null, abstand = 200): Zustand {
  const z = neuerZustand(neuerZufall(1));
  const r: Reihe = { x: wagenWelt(z) + WAGEN_B / 2 + abstand, belegt, muenze, muenzeGeholt: false, ergebnis: null };
  z.reihen = [r];
  return z;
}
function fahren(z: Zustand, sek: number, eingaben: Record<number, { r?: number; ziel?: Spur }> = {}): Ereignis[] {
  const ev: Ereignis[] = [];
  for (let i = 0; i < Math.round(sek / DT); i++) ev.push(...schritt(z, DT, eingaben[i]?.r ?? 0, eingaben[i]?.ziel ?? null));
  return ev;
}

describe('Spurwechsel: Regeln', () => {
  it('Strecke: 24 Reihen, nie alle Spuren belegt, genau 12 Münzen in freien Spuren, etwa 30 s', () => {
    for (let n = 1; n < 60; n++) {
      const { reihen, laenge } = neueStrecke(neuerZufall(n));
      expect(reihen).toHaveLength(REIHEN);
      for (const r of reihen) {
        const belegt = r.belegt.filter(Boolean).length;
        expect(belegt).toBeGreaterThanOrEqual(1);
        expect(belegt).toBeLessThanOrEqual(2);
        if (r.muenze !== null) expect(r.belegt[r.muenze]).toBe(false);
      }
      expect(reihen.slice(0, 3).every((r) => r.belegt.filter(Boolean).length === 1)).toBe(true);
      expect(reihen.filter((r) => r.muenze !== null)).toHaveLength(MUENZEN);
      for (let i = 1; i < reihen.length; i++) expect(reihen[i].x - reihen[i - 1].x).toBeGreaterThan(240);
      expect(laenge / 340).toBeGreaterThan(22);
      expect(laenge / 340).toBeLessThan(40);
    }
  });

  it('Hoch/Runter wechselt die Spur, am Rand geht es nicht weiter', () => {
    const z = mitReihe([false, false, false], null, 5000);
    expect(z.spur).toBe(1);
    const ev = fahren(z, 0.5, { 0: { r: -1 }, 20: { r: -1 } });
    expect(z.spur).toBe(0);
    expect(z.y).toBe(SPUR_Y[0]);
    expect(ev.filter((e) => e.art === 'wechsel')).toHaveLength(1);
    expect(ev.filter((e) => e.art === 'rand')).toHaveLength(1);
    fahren(z, 0.5, { 0: { r: 1 }, 1: { r: 1 } });
    expect(z.spur).toBe(2);
  });

  it('Klick auf eine Spur: Wagen fährt direkt dorthin (auch über zwei Spuren)', () => {
    expect(spurAn(100)).toBe(0);
    expect(spurAn(190)).toBe(1);
    expect(spurAn(300)).toBe(2);
    const z = mitReihe([false, false, false], null, 5000);
    fahren(z, 0.1, { 0: { ziel: 0 } });
    expect(z.spur).toBe(0);
    fahren(z, 0.4, { 0: { ziel: 2 } });
    expect(z.spur).toBe(2);
    expect(z.y).toBe(SPUR_Y[2]);
  });

  it('Sperre in der eigenen Spur: Unfall, kein Punkt, danach kurz geschützt', () => {
    const z = mitReihe([false, true, false]);
    const ev = fahren(z, 1.5);
    expect(ev.filter((e) => e.art === 'unfall')).toHaveLength(1);
    expect(z.unfaelle).toBe(1);
    expect(z.punkte).toBe(0);
    expect(z.reihen[0].ergebnis).toBe('unfall');
  });

  it('ausweichen: Reihe frei = 1 Punkt, Münze = 1 Punkt', () => {
    const z = mitReihe([false, true, true], 0);
    const ev = fahren(z, 1.5, { 10: { r: -1 } });
    expect(ev.some((e) => e.art === 'muenze')).toBe(true);
    expect(ev.some((e) => e.art === 'frei')).toBe(true);
    expect(z.punkte).toBe(2);
  });

  it('zu spät gewechselt: auch halb in der Spur kracht es', () => {
    const z = mitReihe([false, true, false], null, 60);
    // Wechsel erst, wenn die Sperre schon fast am Wagen ist
    fahren(z, 1, { 11: { r: 1 } });
    expect(z.unfaelle).toBe(1);
  });

  it('Runde endet im Ziel nach etwa 30 s, danach passiert nichts mehr', () => {
    const z = neuerZustand(neuerZufall(9));
    const ev: Ereignis[] = [];
    let t = 0;
    while (z.phase !== 'ziel' && t < 80) {
      ev.push(...schritt(z, DT, 0, null));
      t += DT;
    }
    expect(ev.filter((e) => e.art === 'ziel')).toEqual([{ art: 'ziel', punkte: z.punkte }]);
    expect(t).toBeGreaterThan(24);
    expect(t).toBeLessThan(40);
    expect(z.reihen.every((r) => r.ergebnis !== null)).toBe(true);
    expect(schritt(z, DT, 1, 0)).toEqual([]);
  });
});

describe('Spurwechsel: Sterne', () => {
  it('Schwellen 14 / 24 / 32, höchstens 36', () => {
    expect(STERNE).toEqual([14, 24, 32]);
    expect(sterneFuer(REIHEN, STERNE)).toBe(2);
    expect(sterneFuer(REIHEN + MUENZEN, STERNE)).toBe(3);
  });
});
