import { describe, expect, it } from 'vitest';
import { DT } from '../../kern/schleife';
import { sterneFuer } from '../../kern/speicher';
import { neuerZufall } from '../../kern/zufall';
import {
  type Ereignis,
  type Hindernis,
  HINDERNISSE,
  KAPPEN,
  LAEUFER,
  MUENZEN,
  laeuferWelt,
  MASSE,
  neueStrecke,
  neuerZustand,
  schritt,
  SCHUTZ,
  SPRUNG,
  STERNE,
  type Zustand,
} from './logik';

/** Zustand mit genau einem Hindernis kurz vor dem Läufer */
function mitHindernis(art: Hindernis['art'], abstand = 120): Zustand {
  const z = neuerZustand(neuerZufall(1));
  const m = MASSE[art];
  z.hindernisse = [{ art, x: laeuferWelt(z) + LAEUFER / 2 + abstand, b: m.b, h: m.h, ergebnis: null, muenze: null }];
  return z;
}
function laufen(z: Zustand, sek: number, druckBei: number | null = null, halten = sek): Ereignis[] {
  const ev: Ereignis[] = [];
  for (let i = 0; i < Math.round(sek / DT); i++) {
    const ab = druckBei === null ? -1 : Math.round(druckBei / DT);
    const druck = i === ab;
    const gehalten = ab >= 0 && i >= ab && (i - ab) * DT < halten;
    ev.push(...schritt(z, DT, druck, gehalten));
  }
  return ev;
}
/** Absprung, damit die Bogenmitte über der Hindernismitte liegt */
function absprungFuer(z: Zustand): number {
  const h = z.hindernisse[0];
  const abstand = h.x - (laeuferWelt(z) + LAEUFER / 2);
  const v = 250;
  return Math.max(0, (abstand - (0.66 * v - h.b - LAEUFER) / 2) / v);
}

describe('Springen: Regeln', () => {
  it('Strecke: 24 Hindernisse, alle Arten, genug Abstand, etwa 30 s', () => {
    for (let n = 1; n < 40; n++) {
      const { hindernisse, laenge } = neueStrecke(neuerZufall(n));
      expect(hindernisse).toHaveLength(HINDERNISSE);
      for (let i = 1; i < hindernisse.length; i++) {
        const luecke = hindernisse[i].x - (hindernisse[i - 1].x + hindernisse[i - 1].b);
        expect(luecke).toBeGreaterThan(200);
      }
      expect(laenge / 295).toBeGreaterThan(25);
      expect(laenge / 295).toBeLessThan(40);
    }
    const arten = new Set(neueStrecke(neuerZufall(3)).hindernisse.map((h) => h.art));
    expect(arten.size).toBeGreaterThanOrEqual(4);
  });

  it('ohne Springen: Block trifft, kostet den Punkt, danach kurz geschützt', () => {
    const z = mitHindernis('klein');
    const ev = laufen(z, 1);
    expect(ev.filter((e) => e.art === 'treffer')).toHaveLength(1);
    expect(z.fehl).toBe(1);
    expect(z.punkte).toBe(0);
    expect(z.hindernisse[0].ergebnis).toBe('getroffen');
  });

  it('Sprung über einen Block gibt 1 Punkt', () => {
    for (const art of ['klein', 'hoch', 'lang'] as const) {
      const z = mitHindernis(art);
      const ev = laufen(z, 1.5, absprungFuer(z));
      expect(ev.some((e) => e.art === 'sprung'), art).toBe(true);
      expect(ev.some((e) => e.art === 'frei'), art).toBe(true);
      expect(z.punkte, art).toBe(1);
    }
  });

  it('ohne Springen: ins Loch fallen, danach wieder oben und geschützt', () => {
    const z = mitHindernis('loch');
    const ev = laufen(z, 2);
    expect(ev.some((e) => e.art === 'sturz')).toBe(true);
    expect(ev.some((e) => e.art === 'zurueck')).toBe(true);
    expect(z.fehl).toBe(1);
    expect(z.punkte).toBe(0);
    expect(z.y).toBe(0);
  });

  it('Sprung über ein großes Loch gibt 1 Punkt', () => {
    const z = mitHindernis('grossesLoch');
    laufen(z, 1.5, absprungFuer(z));
    expect(z.punkte).toBe(1);
    expect(z.fehl).toBe(0);
  });

  it('kurz tippen = kleiner Sprung, halten = großer', () => {
    const hoehe = (halten: number) => {
      const z = mitHindernis('klein', 2000);
      let max = 0;
      for (let i = 0; i < 60; i++) {
        schritt(z, DT, i === 0, i * DT < halten);
        max = Math.max(max, z.y);
      }
      return max;
    };
    const klein = hoehe(DT);
    const gross = hoehe(1);
    expect(gross).toBeGreaterThan(100);
    expect(klein).toBeLessThan(40);
    expect(gross).toBeLessThanOrEqual((SPRUNG * SPRUNG) / 4000);
    expect(KAPPEN).toBeLessThan(SPRUNG);
  });

  it('kein Doppelsprung in der Luft, aber Druck kurz vor der Landung wird gemerkt', () => {
    const z = mitHindernis('klein', 3000);
    schritt(z, DT, true, true);
    let spruenge = 0;
    for (let i = 0; i < 20; i++) if (schritt(z, DT, true, true).some((e) => e.art === 'sprung')) spruenge++;
    expect(spruenge).toBe(0);
    // bis kurz vor die Landung fliegen, dann drücken
    while (!(z.vy < 0 && z.y < 15)) schritt(z, DT, false, false);
    const ev = [...schritt(z, DT, true, true), ...laufen(z, 0.2)];
    const landung = ev.findIndex((e) => e.art === 'landung');
    expect(landung).toBeGreaterThanOrEqual(0);
    // gepufferter Sprung direkt bei der Landung ausgelöst
    expect(ev.slice(landung).some((e) => e.art === 'sprung')).toBe(true);
  });

  it('nach einem Treffer: geschützt, aber das nächste Hindernis zählt nicht als Punkt', () => {
    const z = mitHindernis('klein');
    z.hindernisse.push({ art: 'klein', x: z.hindernisse[0].x + 60, b: 30, h: 30, ergebnis: null, muenze: null });
    laufen(z, 1.5);
    expect(z.fehl).toBe(1);
    expect(z.punkte).toBe(0);
    expect(SCHUTZ).toBeGreaterThan(1);
  });

  it('Runde endet im Ziel nach etwa 30 s, danach passiert nichts mehr', () => {
    const z = neuerZustand(neuerZufall(5));
    const ev: Ereignis[] = [];
    let t = 0;
    while (z.phase !== 'ziel' && t < 80) {
      ev.push(...schritt(z, DT, false, false));
      t += DT;
    }
    expect(ev.filter((e) => e.art === 'ziel')).toEqual([{ art: 'ziel', punkte: z.punkte }]);
    expect(t).toBeGreaterThan(25);
    expect(t).toBeLessThan(40);
    expect(z.frei + z.hindernisse.filter((h) => h.ergebnis === 'getroffen').length).toBe(HINDERNISSE);
    expect(schritt(z, DT, true, true)).toEqual([]);
  });
});

describe('Springen: Münzen', () => {
  it('6 Münzen je Strecke, nie über den ersten drei Hindernissen', () => {
    for (let n = 1; n < 40; n++) {
      const { hindernisse } = neueStrecke(neuerZufall(n));
      expect(hindernisse.filter((h) => h.muenze === 'da')).toHaveLength(MUENZEN);
      expect(hindernisse.slice(0, 3).some((h) => h.muenze)).toBe(false);
    }
  });
  it('großer Sprung holt die Münze, kleiner nicht; Punkte bleiben gleich', () => {
    const gross = mitHindernis('klein');
    gross.hindernisse[0].muenze = 'da';
    const ev = laufen(gross, 1.5, absprungFuer(gross));
    expect(ev.filter((e) => e.art === 'muenze')).toHaveLength(1);
    expect(gross.hindernisse[0].muenze).toBe('geholt');
    expect(gross.punkte).toBe(1);
    const klein = mitHindernis('klein');
    klein.hindernisse[0].muenze = 'da';
    const ev2 = laufen(klein, 1.5, absprungFuer(klein) + 0.05, 0.05);
    expect(ev2.some((e) => e.art === 'muenze')).toBe(false);
    expect(klein.hindernisse[0].muenze).toBe('da');
  });
});

describe('Springen: Sterne', () => {
  it('Schwellen 12 / 19 / 23', () => {
    expect(STERNE).toEqual([12, 19, 23]);
    expect(sterneFuer(HINDERNISSE, STERNE)).toBe(3);
    expect(sterneFuer(HINDERNISSE - 1, STERNE)).toBe(3);
    expect(sterneFuer(HINDERNISSE - 2, STERNE)).toBe(2);
  });
});
