import { describe, expect, it } from 'vitest';
import { DT } from '../../kern/schleife';
import { sterneFuer } from '../../kern/speicher';
import { neuerZufall } from '../../kern/zufall';
import {
  type Ereignis,
  type Hindernis,
  KAPPEN,
  LAEUFER,
  MUENZEN,
  MUENZ_TAKT,
  TEMPO_MAX,
  tempoBei,
  laeuferWelt,
  MASSE,
  neuerZustand,
  schritt,
  SCHUTZ,
  SPRUNG,
  STERNE,
  type Zustand,
} from './logik';

const zf = neuerZufall(77);

/** Zustand mit genau einem Hindernis kurz vor dem Läufer */
function mitHindernis(art: Hindernis['art'], abstand = 120): Zustand {
  const z = neuerZustand(neuerZufall(1));
  const m = MASSE[art];
  z.hindernisse = [{ art, x: laeuferWelt(z) + LAEUFER / 2 + abstand, b: m.b, h: m.h, ergebnis: null }];
  z.muenzen = [];
  z.naechstesX = 1e9; // keine weitere Strecke erzeugen
  return z;
}
function laufen(z: Zustand, sek: number, druckBei: number | null = null, halten = sek): Ereignis[] {
  const ev: Ereignis[] = [];
  for (let i = 0; i < Math.round(sek / DT); i++) {
    const ab = druckBei === null ? -1 : Math.round(druckBei / DT);
    const druck = i === ab;
    const gehalten = ab >= 0 && i >= ab && (i - ab) * DT < halten;
    ev.push(...schritt(z, DT, druck, gehalten, zf));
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
  it('Strecke: endlos erzeugt, alle Arten, genug Abstand, Tempo steigt bis zur Grenze', () => {
    for (let n = 1; n < 20; n++) {
      const z = neuerZustand(neuerZufall(n));
      for (let i = 0; i < 60 * 60; i++) schritt(z, DT, false, false, zf);
      const h = z.hindernisse;
      for (let i = 1; i < h.length; i++) expect(h[i].x - (h[i - 1].x + h[i - 1].b)).toBeGreaterThan(200);
      expect(h[h.length - 1].x).toBeGreaterThan(z.strecke + 400);
      expect(h.length).toBeLessThan(60);
    }
    const z = neuerZustand(neuerZufall(3));
    for (let i = 0; i < 60 * 30; i++) schritt(z, DT, false, false, zf);
    expect(z.erzeugt).toBeGreaterThan(25);
    expect(tempoBei(0)).toBeLessThan(tempoBei(5000));
    expect(tempoBei(1e7)).toBe(TEMPO_MAX);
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
        schritt(z, DT, i === 0, i * DT < halten, zf);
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
    schritt(z, DT, true, true, zf);
    let spruenge = 0;
    for (let i = 0; i < 20; i++) if (schritt(z, DT, true, true, zf).some((e) => e.art === 'sprung')) spruenge++;
    expect(spruenge).toBe(0);
    // bis kurz vor die Landung fliegen, dann drücken
    while (!(z.vy < 0 && z.y < 15)) schritt(z, DT, false, false, zf);
    const ev = [...schritt(z, DT, true, true, zf), ...laufen(z, 0.2)];
    const landung = ev.findIndex((e) => e.art === 'landung');
    expect(landung).toBeGreaterThanOrEqual(0);
    // gepufferter Sprung direkt bei der Landung ausgelöst
    expect(ev.slice(landung).some((e) => e.art === 'sprung')).toBe(true);
  });

  it('nach einem Treffer: geschützt, aber das nächste Hindernis zählt nicht als Punkt', () => {
    const z = mitHindernis('klein');
    z.hindernisse.push({ art: 'klein', x: z.hindernisse[0].x + 60, b: 30, h: 30, ergebnis: null });
    laufen(z, 1.5);
    expect(z.fehl).toBe(1);
    expect(z.punkte).toBe(0);
    expect(SCHUTZ).toBeGreaterThanOrEqual(1);
  });

  it('endlos: ohne Springen kommen Treffer und Stürze, die Strecke läuft weiter', () => {
    const z = neuerZustand(neuerZufall(5));
    const ev: Ereignis[] = [];
    for (let i = 0; i < 60 * 40; i++) ev.push(...schritt(z, DT, false, false, zf));
    expect(ev.filter((e) => e.art === 'treffer' || e.art === 'sturz').length).toBeGreaterThan(5);
    expect(z.zeit).toBeCloseTo(40, 0);
  });
});

describe('Springen: Münzen', () => {
  it('höchstens 6 Münzen, auf Bodenhöhe mitten in den Lücken zwischen Hindernissen', () => {
    for (let n = 1; n < 20; n++) {
      const z = neuerZustand(neuerZufall(n));
      for (let i = 0; i < 60 * 90; i++) schritt(z, DT, false, false, zf);
      expect(z.gelegt).toBe(MUENZEN);
    }
    const z = neuerZustand(neuerZufall(4));
    for (let i = 0; i < 6 * MUENZ_TAKT; i++) {
      // genug Strecke erzeugen
      schritt(z, DT, false, false, zf);
    }
    for (const m of z.muenzen) {
      const links = z.hindernisse.filter((h) => h.x + h.b <= m.x).pop()!;
      const rechts = z.hindernisse.find((h) => h.x >= m.x)!;
      expect(m.x - (links.x + links.b)).toBeGreaterThan(80);
      expect(rechts.x - m.x).toBeGreaterThan(80);
    }
  });
  it('am Boden laufend holt man die Münze, im großen Sprung darüber nicht', () => {
    const boden = mitHindernis('klein', 3000);
    boden.muenzen = [{ x: laeuferWelt(boden) + 100, geholt: false }];
    expect(laufen(boden, 1).filter((e) => e.art === 'muenze')).toHaveLength(1);
    const luft = mitHindernis('klein', 3000);
    luft.muenzen = [{ x: laeuferWelt(luft) + 100, geholt: false }];
    expect(laufen(luft, 1, 0.12).some((e) => e.art === 'muenze')).toBe(false);
  });
});

describe('Springen: Sterne', () => {
  it('Schwellen steigen', () => {
    expect(STERNE[1]).toBeGreaterThan(STERNE[0]);
    expect(STERNE[2]).toBeGreaterThan(STERNE[1]);
    expect(sterneFuer(STERNE[2], STERNE)).toBe(3);
  });
});
