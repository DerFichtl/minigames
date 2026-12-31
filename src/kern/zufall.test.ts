import { describe, expect, it } from 'vitest';
import { neuerZufall, startwertAus } from './zufall';

describe('Zufall mit Startwert', () => {
  it('gleicher Startwert = gleiche Folge', () => {
    const a = neuerZufall(42);
    const b = neuerZufall(42);
    expect(Array.from({ length: 50 }, () => a.zahl())).toEqual(Array.from({ length: 50 }, () => b.zahl()));
  });
  it('anderer Startwert = andere Folge', () => {
    expect(neuerZufall(1).zahl()).not.toBe(neuerZufall(2).zahl());
  });
  it('Werte im Bereich und etwa gleich verteilt', () => {
    const z = neuerZufall(7);
    const faecher = [0, 0, 0, 0, 0];
    for (let i = 0; i < 10000; i++) {
      const v = z.zahl();
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
      faecher[Math.floor(v * 5)]++;
    }
    for (const f of faecher) expect(f).toBeGreaterThan(1800);
  });
  it('ganz, bereich, chance, wahl', () => {
    const z = neuerZufall(3);
    const g = new Set(Array.from({ length: 500 }, () => z.ganz(1, 3)));
    expect([...g].sort()).toEqual([1, 2, 3]);
    for (let i = 0; i < 100; i++) {
      const b = z.bereich(10, 20);
      expect(b >= 10 && b < 20).toBe(true);
    }
    expect(z.chance(0)).toBe(false);
    expect(z.chance(1)).toBe(true);
    expect(['a', 'b']).toContain(z.wahl(['a', 'b']));
  });
  it('Startwert aus Text', () => {
    expect(startwertAus('17', 5)).toBe(17);
    expect(startwertAus(null, 5)).toBe(5);
    expect(startwertAus('abc', 5)).toBe(startwertAus('abc', 9));
  });
});
