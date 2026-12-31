import { STANDARD_AUSSEHEN } from './figur';
import { describe, expect, it } from 'vitest';
import {
  freischaltbar,
  freischalten,
  laden,
  levelAus,
  levelFortschritt,
  levelSchwelle,
  neuerStand,
  rundeAbrechnen,
  SCHLUESSEL,
  speichern,
  sterneFuer,
  umbauen,
} from './speicher';

const S: [number, number, number] = [5, 10, 14];

function ablage(start: Record<string, string> = {}) {
  const m = new Map(Object.entries(start));
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), m };
}

describe('Speicherstand', () => {
  it('neuer Stand wie im Konzept', () => {
    expect(neuerStand()).toEqual({
      version: 3,
      muenzen: 0,
      xp: 0,
      frei: ['stapeln', 'stopp'],
      spiele: {},
      einstellungen: { ton: true },
      map: { ort: null },
      figur: { angezogen: STANDARD_AUSSEHEN, gekauft: [] },
    });
  });
  it('Version 2 → 3: Schrank kommt dazu; Aussehen wird lesbar gemacht, Gekauftes gefiltert', () => {
    const v2 = umbauen({ version: 2, muenzen: 3, map: { ort: 'stopp' } });
    expect(v2).toMatchObject({ version: 3, muenzen: 3, map: { ort: 'stopp' }, figur: { angezogen: STANDARD_AUSSEHEN, gekauft: [] } });
    const v3 = umbauen({ version: 3, figur: { angezogen: { koerper: 'violett', augeFarbe: 'violett', kopf: 'kappe' }, gekauft: ['kopf:kappe', 5, 'kopf:kappe'] } });
    expect(v3.figur.angezogen).toMatchObject({ koerper: 'violett', kopf: 'kappe' });
    expect(v3.figur.angezogen.augeFarbe).not.toBe('violett');
    expect(v3.figur.gekauft).toEqual(['kopf:kappe']);
  });
  it('speichern und laden unter minigames.v1', () => {
    const a = ablage();
    const s = rundeAbrechnen(neuerStand(), 'stapeln', 11, S).stand;
    speichern(a, s);
    expect(a.m.has(SCHLUESSEL)).toBe(true);
    expect(laden(a)).toEqual(s);
  });
  it('kaputte Daten ergeben einen neuen Stand', () => {
    expect(laden(ablage({ [SCHLUESSEL]: '{kaputt' }))).toEqual(neuerStand());
    expect(umbauen(null)).toEqual(neuerStand());
    expect(umbauen('text')).toEqual(neuerStand());
  });
  it('Umbau repariert falsche Werte und behält gültige', () => {
    const s = umbauen({
      version: 1,
      muenzen: -3,
      xp: 41.7,
      frei: ['schloss', 7],
      spiele: { stapeln: { best: 12, sterne: 9, runden: 'x' }, kaputt: 5 },
      einstellungen: { ton: false },
    });
    expect(s.muenzen).toBe(0);
    expect(s.xp).toBe(41);
    expect(s.frei).toEqual(['stapeln', 'stopp', 'schloss']);
    expect(s.spiele).toEqual({ stapeln: { best: 12, sterne: 3, runden: 0 } });
    expect(s.einstellungen.ton).toBe(false);
  });
  it('Stand ohne Versionsnummer wird übernommen, Stand aus der Zukunft nicht', () => {
    expect(umbauen({ muenzen: 4 }).muenzen).toBe(4);
    expect(umbauen({ version: 4, muenzen: 4 })).toEqual(neuerStand());
  });
  it('Version 1 → 2: Stand bleibt, Map-Ort kommt dazu; Version 2 behält den Ort', () => {
    const v1 = umbauen({ version: 1, muenzen: 7, xp: 40, frei: ['stapeln', 'stopp', 'merken'], spiele: {}, einstellungen: { ton: true } });
    expect(v1).toMatchObject({ version: 3, muenzen: 7, xp: 40, map: { ort: null }, figur: { gekauft: [] } });
    expect(v1.frei).toContain('merken');
    expect(umbauen({ version: 2, map: { ort: 'stopp' } }).map.ort).toBe('stopp');
    expect(umbauen({ version: 2, map: { ort: 5 } }).map.ort).toBeNull();
  });
  it('ohne Ablage (gesperrt) geht nichts kaputt', () => {
    expect(laden(null)).toEqual(neuerStand());
    expect(() => speichern(null, neuerStand())).not.toThrow();
    const voll = { getItem: () => null, setItem: () => { throw new Error('voll'); } };
    expect(() => speichern(voll, neuerStand())).not.toThrow();
  });
});

describe('Belohnung (Konzept 8)', () => {
  it('Sterne aus Schwellen', () => {
    expect([0, 4, 5, 9, 10, 13, 14, 20].map((p) => sterneFuer(p, S))).toEqual([0, 0, 1, 1, 2, 2, 3, 3]);
  });
  it('Münzen = Sterne, XP = 5 + 5 × Sterne', () => {
    const a = rundeAbrechnen(neuerStand(), 'stapeln', 10, S);
    expect(a.sterne).toBe(2);
    expect(a.muenzen).toBe(2);
    expect(a.xp).toBe(15);
    expect(a.stand.muenzen).toBe(2);
    expect(a.stand.xp).toBe(15);
    expect(rundeAbrechnen(neuerStand(), 'stapeln', 0, S)).toMatchObject({ sterne: 0, muenzen: 0, xp: 5 });
  });
  it('erstes Mal 3 Sterne: +5 Münzen, danach nicht mehr', () => {
    const a = rundeAbrechnen(neuerStand(), 'stapeln', 15, S);
    expect(a.muenzen).toBe(8);
    const b = rundeAbrechnen(a.stand, 'stapeln', 16, S);
    expect(b.muenzen).toBe(3);
  });
  it('Bestwert, Sterne und Runden je Spiel', () => {
    const a = rundeAbrechnen(neuerStand(), 'stapeln', 12, S);
    const b = rundeAbrechnen(a.stand, 'stapeln', 7, S);
    expect(b.stand.spiele.stapeln).toEqual({ best: 12, sterne: 2, runden: 2 });
    expect(b.neuerBest).toBe(false);
    // allererste Runde ist kein „neuer Bestwert“ (es gab noch keinen)
    expect(a.neuerBest).toBe(false);
    expect(rundeAbrechnen(b.stand, 'stapeln', 13, S).neuerBest).toBe(true);
  });
  it('eingesammelte Münzen kommen zu den Sterne-Münzen dazu', () => {
    const a = rundeAbrechnen(neuerStand(), 'stapeln', 12, S, 4);
    expect(a).toMatchObject({ sterne: 2, sternMuenzen: 2, gesammelt: 4, muenzen: 6 });
    expect(a.stand.muenzen).toBe(6);
    const b = rundeAbrechnen(a.stand, 'stapeln', 15, S, 2);
    expect(b).toMatchObject({ sternMuenzen: 8, gesammelt: 2, muenzen: 10 });
    expect(b.stand.muenzen).toBe(16);
    // ohne Angabe wie bisher
    expect(rundeAbrechnen(neuerStand(), 'stapeln', 12, S)).toMatchObject({ gesammelt: 0, muenzen: 2 });
    expect(rundeAbrechnen(neuerStand(), 'stapeln', 12, S, -3).gesammelt).toBe(0);
  });
  it('alter Stand bleibt unverändert', () => {
    const alt = neuerStand();
    rundeAbrechnen(alt, 'stapeln', 15, S);
    expect(alt).toEqual(neuerStand());
  });
});

describe('Level', () => {
  it('Schwellen 0, 30, 80, 150, 250, 400, 600, dann je Stufe 50 mehr Abstand', () => {
    expect([1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(levelSchwelle)).toEqual([0, 30, 80, 150, 250, 400, 600, 850, 1150, 1500]);
  });
  it('Abstände wachsen immer', () => {
    for (let l = 2; l < 40; l++) {
      expect(levelSchwelle(l + 1) - levelSchwelle(l)).toBeGreaterThan(levelSchwelle(l) - levelSchwelle(l - 1));
    }
  });
  it('Level aus XP', () => {
    expect([0, 29, 30, 79, 80, 599, 600, 850].map(levelAus)).toEqual([1, 1, 2, 2, 3, 6, 7, 8]);
  });
  it('Fortschritt im Level', () => {
    expect(levelFortschritt(0)).toBe(0);
    expect(levelFortschritt(15)).toBeCloseTo(0.5);
    expect(levelFortschritt(30)).toBe(0);
  });
  it('Levelaufstieg wird gemeldet', () => {
    const s = { ...neuerStand(), xp: 25 };
    const a = rundeAbrechnen(s, 'stapeln', 0, S);
    expect([a.levelVorher, a.levelNachher]).toEqual([1, 2]);
  });
});

describe('Freischalten', () => {
  const p = { id: 'schloss', preis: 10, minLevel: 3 };
  it('offen, Level zu niedrig, zu wenig Münzen, ja', () => {
    expect(freischaltbar(neuerStand(), { id: 'stapeln', preis: 0, minLevel: 1 })).toBe('offen');
    expect(freischaltbar({ ...neuerStand(), muenzen: 99 }, p)).toBe('levelZuNiedrig');
    expect(freischaltbar({ ...neuerStand(), xp: 80, muenzen: 9 }, p)).toBe('zuWenigMuenzen');
    expect(freischaltbar({ ...neuerStand(), xp: 80, muenzen: 10 }, p)).toBe('ja');
  });
  it('zieht Münzen ab und schaltet frei', () => {
    const s = freischalten({ ...neuerStand(), xp: 80, muenzen: 12 }, p)!;
    expect(s.muenzen).toBe(2);
    expect(s.frei).toContain('schloss');
    expect(freischalten(s, p)).toBeNull();
    expect(freischalten(neuerStand(), p)).toBeNull();
  });
});
