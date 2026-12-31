import { describe, expect, it } from 'vitest';
import { DT } from '../../kern/schleife';
import { sterneFuer } from '../../kern/speicher';
import { neuerZufall } from '../../kern/zufall';
import {
  BAHN_Y,
  BAHNEN,
  type Ereignis,
  gewaehlt,
  neueBahn,
  neuerZustand,
  SAUBER_BONUS,
  schritt,
  SPERRE,
  START_X,
  STELLE_B,
  stelleAn,
  STELLEN,
  STELLEN_JE_BAHN,
  STERNE,
  TEMPO,
  VORLAUF_MIN,
  type Zustand,
} from './logik';

const zufall = neuerZufall(11);
const s = (z: Zustand, aktion = false, ziel: number | null = null) => schritt(z, dt(), aktion, ziel, zufall);
const dt = () => DT;

/** bis zur ersten offenen Stelle laufen */
function bisOffen(z: Zustand): void {
  for (let i = 0; i < 600 && gewaehlt(z) < 0; i++) s(z);
}
/** eine ganze Bahn spielen: jede Stelle lösen, sobald sie offen ist */
function bahnLoesen(z: Zustand, ausser = -1): Ereignis[] {
  const ev: Ereignis[] = [];
  const bahn = z.bahn;
  let n = 0;
  for (let i = 0; i < 2000 && z.bahn === bahn && z.phase !== 'ende'; i++) {
    const w = gewaehlt(z);
    const los = w >= 0 && w !== ausser && z.sperre <= 0;
    if (los) n++;
    ev.push(...s(z, los));
  }
  return ev;
}

describe('Lücken stopfen: Regeln', () => {
  it('Bahnen: richtige Anzahl Stellen, beide Arten, genug Abstand und Vorlauf', () => {
    for (let n = 1; n < 40; n++) {
      for (let b = 0; b < BAHNEN; b++) {
        const st = neueBahn(b, neuerZufall(n * 10 + b));
        expect(st).toHaveLength(STELLEN_JE_BAHN[b]);
        expect(new Set(st.map((x) => x.art)).size).toBe(2);
        for (let i = 1; i < st.length; i++) expect(st[i].x - st[i - 1].x).toBeGreaterThanOrEqual(70);
        // Reaktionszeit: Stelle ist mindestens VORLAUF_MIN s vor dem Kopf da (bzw. ab Start)
        for (const x of st) expect((x.x - Math.max(x.sichtbarAb, START_X)) / TEMPO[b]).toBeGreaterThanOrEqual(Math.min(VORLAUF_MIN, (x.x - START_X) / TEMPO[b]) - 1e-9);
      }
    }
    expect(STELLEN).toBe(24);
  });

  it('Stellen tauchen erst kurz vor dem Balken auf', () => {
    const z = neuerZustand(zufall);
    expect(z.stellen.every((x) => x.zustand === 'versteckt')).toBe(true);
    bisOffen(z);
    const i = gewaehlt(z);
    expect(z.kopf).toBeGreaterThanOrEqual(z.stellen[i].sichtbarAb);
    expect(z.kopf).toBeLessThan(z.stellen[i].x);
  });

  it('Aktion löst die vorderste offene Stelle: +1', () => {
    const z = neuerZustand(zufall);
    bisOffen(z);
    const i = gewaehlt(z);
    const ev = s(z, true);
    expect(ev.find((e) => e.art === 'geloest')).toMatchObject({ i });
    expect(z.stellen[i].zustand).toBe('geloest');
    expect(z.punkte).toBe(1);
  });

  it('Druck ins Leere sperrt kurz', () => {
    const z = neuerZustand(zufall);
    for (let i = 0; i < 40; i++) s(z); // Bahn läuft, noch nichts offen
    expect(gewaehlt(z)).toBe(-1);
    const ev = s(z, true);
    expect(ev.some((e) => e.art === 'leer')).toBe(true);
    expect(z.sperre).toBeGreaterThan(SPERRE - 2 * DT);
    bisOffen(z);
    if (z.sperre > 0) {
      s(z, true);
      expect(z.geloest).toBe(0); // gesperrt: Druck zählt nicht
    }
  });

  it('Maus: Klick auf eine Stelle löst genau diese, daneben zählt als leer', () => {
    const z = neuerZustand(zufall);
    bisOffen(z);
    const i = gewaehlt(z);
    const x = z.stellen[i].x + STELLE_B / 2;
    expect(stelleAn(z, x, BAHN_Y - 30)).toBe(i);
    expect(stelleAn(z, x, BAHN_Y + 150)).toBe(-1);
    s(z, true, -1);
    expect(z.geloest).toBe(0);
    for (let k = 0; k < SPERRE / DT + 1; k++) s(z);
    if (z.stellen[i].zustand === 'offen') {
      s(z, true, i);
      expect(z.stellen[i].zustand).toBe('geloest');
    }
  });

  it('offene Stelle erreicht: Bahn kaputt, Rest verloren, weiter zur nächsten Bahn', () => {
    const z = neuerZustand(zufall);
    const ev: Ereignis[] = [];
    for (let i = 0; i < 1200 && z.bahn === 0; i++) ev.push(...s(z));
    expect(ev.some((e) => e.art === 'kaputt')).toBe(true);
    expect(z.fehl).toBe(STELLEN_JE_BAHN[0]);
    expect(z.punkte).toBe(0);
    expect(ev.some((e) => e.art === 'neueBahn')).toBe(true);
    expect(z.bahn).toBe(1);
  });

  it('saubere Bahn: Bonus', () => {
    const z = neuerZustand(zufall);
    const ev = bahnLoesen(z);
    expect(ev.find((e) => e.art === 'bahnFertig')).toEqual({ art: 'bahnFertig', sauber: true });
    expect(z.punkte).toBe(STELLEN_JE_BAHN[0] + SAUBER_BONUS);
  });

  it('jede Bahn ist schneller', () => {
    for (let i = 1; i < TEMPO.length; i++) expect(TEMPO[i]).toBeGreaterThan(TEMPO[i - 1]);
  });

  it('perfekte Runde: 36 Punkte, 20–40 s, danach passiert nichts mehr', () => {
    const z = neuerZustand(zufall);
    const alle: Ereignis[] = [];
    let n = 0;
    while (z.phase !== 'ende' && n++ < 20) alle.push(...bahnLoesen(z));
    expect(alle.filter((e) => e.art === 'ende')).toEqual([{ art: 'ende', punkte: 36 }]);
    expect(sterneFuer(36, STERNE)).toBe(3);
    expect(s(z, true)).toEqual([]);
    // Dauer ohne Eingriff (alle Bahnen laufen bis zum Ende)
    let t = 0;
    const y = neuerZustand(neuerZufall(3));
    let k = 0;
    while (y.phase !== 'ende' && k++ < 6000) {
      const w = gewaehlt(y);
      schritt(y, DT, w >= 0, null, zufall);
      t += DT;
    }
    expect(t).toBeGreaterThan(20);
    expect(t).toBeLessThan(40);
  });
});

describe('Lücken stopfen: Sterne', () => {
  it('Schwellen 14 / 24 / 32', () => {
    expect(STERNE).toEqual([14, 24, 32]);
    expect(sterneFuer(STELLEN, STERNE)).toBe(2);
  });
});
