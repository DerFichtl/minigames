import { describe, expect, it } from 'vitest';
import { DT } from '../../kern/schleife';
import { sterneFuer } from '../../kern/speicher';
import { neuerZufall } from '../../kern/zufall';
import {
  BAHN_Y,
  type Ereignis,
  gewaehlt,
  luecken,
  neueBahn,
  neuerZustand,
  SAUBER_BONUS,
  schritt,
  SPERRE,
  START_X,
  STELLE_B,
  stelleAn,
  STERNE,
  tempo,
  TEMPO_MAX,
  vorlauf,
  VORLAUF_MIN,
  type Zustand,
} from './logik';

const zufall = neuerZufall(11);
const s = (z: Zustand, aktion = false, ziel: number | null = null) => schritt(z, DT, aktion, ziel, zufall);

function bisOffen(z: Zustand): void {
  for (let i = 0; i < 600 && gewaehlt(z) < 0; i++) s(z);
}
/** eine ganze Bahn spielen: jede Lücke schließen, sobald sie offen ist */
function bahnLoesen(z: Zustand): Ereignis[] {
  const ev: Ereignis[] = [];
  const bahn = z.bahn;
  for (let i = 0; i < 3000 && z.bahn === bahn; i++) {
    const w = gewaehlt(z);
    ev.push(...s(z, w >= 0 && z.sperre <= 0));
  }
  return ev;
}

describe('Lücken stopfen: Regeln', () => {
  it('nur Lücken, Anzahl wächst langsam, genug Abstand und Vorwarnzeit', () => {
    expect(luecken(0)).toBe(2);
    expect(luecken(100)).toBe(5);
    for (let n = 1; n < 30; n++) {
      for (let b = 0; b < 14; b++) {
        const st = neueBahn(b, neuerZufall(n * 100 + b));
        expect(st).toHaveLength(luecken(b));
        for (let i = 1; i < st.length; i++) expect(st[i].x - st[i - 1].x).toBeGreaterThanOrEqual(60);
        for (const x of st) {
          const zeit = (x.x - Math.max(x.sichtbarAb, START_X)) / tempo(b);
          expect(zeit).toBeGreaterThanOrEqual(Math.min(VORLAUF_MIN * 0.85, (x.x - START_X - 10) / tempo(b)) - 1e-9);
        }
      }
    }
  });

  it('leichter Start: langsam und lange Vorwarnzeit, wird schneller bis zur Grenze', () => {
    expect(tempo(0)).toBeLessThanOrEqual(110);
    expect(vorlauf(0)).toBeGreaterThanOrEqual(1.4);
    expect(tempo(5)).toBeGreaterThan(tempo(0));
    expect(vorlauf(5)).toBeLessThan(vorlauf(0));
    expect(tempo(1000)).toBe(TEMPO_MAX);
    expect(vorlauf(1000)).toBe(VORLAUF_MIN);
  });

  it('Lücken tauchen erst kurz vor dem Balken auf', () => {
    const z = neuerZustand(zufall);
    expect(z.stellen.every((x) => x.zustand === 'versteckt')).toBe(true);
    bisOffen(z);
    const i = gewaehlt(z);
    expect(z.kopf).toBeGreaterThanOrEqual(z.stellen[i].sichtbarAb);
    expect(z.kopf).toBeLessThan(z.stellen[i].x);
  });

  it('Aktion schließt die vorderste offene Lücke: +1', () => {
    const z = neuerZustand(zufall);
    bisOffen(z);
    const i = gewaehlt(z);
    expect(s(z, true).find((e) => e.art === 'geloest')).toMatchObject({ i });
    expect(z.stellen[i].zustand).toBe('geloest');
    expect(z.punkte).toBe(1);
  });

  it('Druck ins Leere sperrt kurz', () => {
    const z = neuerZustand(zufall);
    for (let i = 0; i < 40; i++) s(z);
    expect(gewaehlt(z)).toBe(-1);
    expect(s(z, true).some((e) => e.art === 'leer')).toBe(true);
    expect(z.sperre).toBeGreaterThan(SPERRE - 2 * DT);
  });

  it('Maus: Klick auf eine Lücke schließt genau diese, daneben zählt als leer', () => {
    const z = neuerZustand(zufall);
    bisOffen(z);
    const i = gewaehlt(z);
    const x = z.stellen[i].x + STELLE_B / 2;
    expect(stelleAn(z, x, BAHN_Y - 30)).toBe(i);
    expect(stelleAn(z, x, BAHN_Y + 150)).toBe(-1);
    s(z, true, i);
    expect(z.stellen[i].zustand).toBe('geloest');
  });

  it('offene Lücke erreicht: Ereignis „kaputt“ (Leben), die Bahn läuft weiter bis zum Ende', () => {
    const z = neuerZustand(zufall);
    const ev: Ereignis[] = [];
    for (let i = 0; i < 3000 && z.bahn === 0; i++) ev.push(...s(z));
    expect(ev.filter((e) => e.art === 'kaputt')).toHaveLength(luecken(0));
    expect(ev.some((e) => e.art === 'bahnFertig')).toBe(true);
    expect(z.fehl).toBe(luecken(0));
    expect(z.bahn).toBe(1);
  });

  it('saubere Bahn: Bonus; endlos weiter', () => {
    const z = neuerZustand(zufall);
    const ev = bahnLoesen(z);
    expect(ev.find((e) => e.art === 'bahnFertig')).toEqual({ art: 'bahnFertig', sauber: true });
    expect(z.punkte).toBe(luecken(0) + SAUBER_BONUS);
    for (let b = 1; b < 12; b++) bahnLoesen(z);
    expect(z.bahn).toBe(12);
    expect(z.fehl).toBe(0);
  });
});

describe('Lücken stopfen: Sterne', () => {
  it('Schwellen steigen', () => {
    expect(STERNE[1]).toBeGreaterThan(STERNE[0]);
    expect(STERNE[2]).toBeGreaterThan(STERNE[1]);
    expect(sterneFuer(STERNE[2], STERNE)).toBe(3);
  });
});
