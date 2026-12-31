import { describe, expect, it } from 'vitest';
import { attrappe } from '../../pruefung/lauf';
import { SPIELE } from '../spiele';
import { DT } from './schleife';
import { JUBEL_PAUSE, Zuschauer, ZUSCHAUER_STANDARD } from './zuschauer';

describe('Zuschauer', () => {
  it('Standard links unten, Ort einstellbar', () => {
    expect(new Zuschauer()).toMatchObject(ZUSCHAUER_STANDARD);
    expect(new Zuschauer({ x: 590 })).toMatchObject({ x: 590, y: ZUSCHAUER_STANDARD.y });
  });
  it('jubelt höchstens alle 2 s, ärgert sich bei Fehlern (Ärger geht vor)', () => {
    const z = new Zuschauer();
    z.jubeln();
    expect(z.bew.stimmung()).toBe('freut');
    for (let i = 0; i < 1 / DT; i++) {
      z.jubeln();
      z.schritt(DT);
    }
    expect(z.jubelAnzahl).toBe(1);
    for (let i = 0; i < JUBEL_PAUSE / DT; i++) z.schritt(DT);
    z.jubeln();
    expect(z.jubelAnzahl).toBe(2);
    z.aergern();
    expect(z.bew.stimmung()).toBe('aergert');
    expect(() => z.zeichnen(attrappe())).not.toThrow();
  });
  it('genau die Spiele ohne eigene Figur haben einen Zuschauer, alle im Bild und unten', () => {
    const mit = SPIELE.filter((s) => s.zuschauer).map((s) => s.id).sort();
    expect(mit).toEqual(['anders', 'fangmich', 'farbwort', 'klickjagd', 'luecken', 'merken', 'schloss', 'schnelltaste', 'stapeln', 'stopp']);
    for (const s of SPIELE.filter((x) => x.zuschauer)) {
      const z = new Zuschauer(s.zuschauer);
      expect(z.x - 20).toBeGreaterThanOrEqual(0);
      expect(z.x + 20).toBeLessThanOrEqual(640);
      expect(z.y).toBeGreaterThanOrEqual(300);
      expect(z.y + 6).toBeLessThanOrEqual(360);
    }
  });
});
