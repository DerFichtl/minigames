import { describe, expect, it } from 'vitest';
import { DT } from '../../kern/schleife';
import { sterneFuer } from '../../kern/speicher';
import { neuerZufall } from '../../kern/zufall';
import {
  aussehenFuer,
  type Ereignis,
  FELD,
  formAn,
  GROESSE,
  type Merkmal,
  neuerZustand,
  plan,
  punkteFuer,
  rahmenBewegen,
  RASTER,
  RUNDEN,
  schritt,
  STERNE,
  ZEIT,
} from './logik';

const zufall = neuerZufall(21);
type Z = ReturnType<typeof neuerZustand>;
const s = (z: Z, wahl: number | null = null, richtung = { x: 0, y: 0 }) => schritt(z, DT, richtung, wahl, zufall);
function bisSuchen(z: Z): void {
  for (let i = 0; i < 300 && z.phase !== 'suchen'; i++) s(z);
}
function warten(z: Z, sek: number): Ereignis[] {
  const ev: Ereignis[] = [];
  for (let i = 0; i < Math.round(sek / DT); i++) ev.push(...s(z));
  return ev;
}

describe('Das Andere: Regeln', () => {
  it('Plan: alle drei Merkmale wechseln sich ab, Unterschied wird feiner', () => {
    for (let n = 1; n < 30; n++) {
      const p = plan(neuerZufall(n));
      expect(p).toHaveLength(RUNDEN);
      for (let g = 0; g < 3; g++) expect(new Set(p.slice(g * 3, g * 3 + 3).map((x) => x.merkmal)).size).toBe(3);
      for (let i = 1; i < p.length; i++) expect(p[i].stufe).toBeGreaterThanOrEqual(p[i - 1].stufe);
      expect(p[0].stufe).toBe(0);
      expect(p[9].stufe).toBe(3);
    }
  });

  it('Abweichung unterscheidet sich genau im Merkmal der Runde', () => {
    for (let n = 1; n < 60; n++) {
      for (const m of ['farbe', 'form', 'drehung'] as Merkmal[]) {
        for (let st = 0; st < 4; st++) {
          const { normal, abweichung } = aussehenFuer(m, st, neuerZufall(n));
          const anders = (Object.keys(normal) as (keyof typeof normal)[]).filter((k) => normal[k] !== abweichung[k]);
          if (m === 'farbe') expect(anders.every((k) => k === 'farbe' || k === 'deckkraft')).toBe(true);
          if (m === 'form') expect(anders).toEqual(['form']);
          if (m === 'drehung') {
            expect(anders).toEqual(['drehung']);
            expect(['tropfen', 'dreieck']).toContain(normal.form);
          }
          expect(anders.length).toBeGreaterThan(0);
        }
      }
    }
  });

  it('jede Runde mehr (oder gleich viele) Formen, alle im Feld, keine Überlappung', () => {
    for (let i = 1; i < RASTER.length; i++) expect(RASTER[i][0] * RASTER[i][1]).toBeGreaterThanOrEqual(RASTER[i - 1][0] * RASTER[i - 1][1]);
    const z = neuerZustand(neuerZufall(4));
    for (let r = 0; r < RUNDEN; r++) {
      for (const o of z.orte) {
        expect(o.x - GROESSE).toBeGreaterThanOrEqual(FELD.x - 4);
        expect(o.x + GROESSE).toBeLessThanOrEqual(FELD.x + FELD.b + 4);
        expect(o.y - GROESSE).toBeGreaterThanOrEqual(FELD.y - 4);
        expect(o.y + GROESSE).toBeLessThanOrEqual(FELD.y + FELD.h + 4);
      }
      for (let a = 0; a < z.orte.length; a++)
        for (let b = a + 1; b < z.orte.length; b++)
          expect(Math.hypot(z.orte[a].x - z.orte[b].x, z.orte[a].y - z.orte[b].y)).toBeGreaterThan(2 * GROESSE + 8);
      bisSuchen(z);
      s(z, z.anders);
      warten(z, 1.2);
    }
  });

  it('richtig gewählt: Punkte nach Zeit, falsch: Fehlgriff kostet 1 und sperrt kurz', () => {
    expect(punkteFuer(1, 0)).toBe(3);
    expect(punkteFuer(2, 0)).toBe(2);
    expect(punkteFuer(4, 0)).toBe(1);
    expect(punkteFuer(1, 1)).toBe(2);
    expect(punkteFuer(4, 3)).toBe(1);
    const z = neuerZustand(zufall);
    bisSuchen(z);
    const falsch = (z.anders + 1) % z.orte.length;
    expect(s(z, falsch).some((e) => e.art === 'falsch')).toBe(true);
    expect(s(z, z.anders).some((e) => e.art === 'gefunden')).toBe(false); // gesperrt
    warten(z, 0.5);
    const ev = s(z, z.anders);
    expect(ev.find((e) => e.art === 'gefunden')).toMatchObject({ punkte: 2 });
  });

  it('Zeit abgelaufen: verpasst, 0 Punkte, nächste Runde', () => {
    const z = neuerZustand(zufall);
    bisSuchen(z);
    const ev = warten(z, ZEIT + 1.5);
    expect(ev.some((e) => e.art === 'verpasst')).toBe(true);
    expect(ev.some((e) => e.art === 'neu')).toBe(true);
    expect(z.ergebnisse).toEqual([{ punkte: 0, zeit: null }]);
  });

  it('Maus: Form unter dem Zeiger; Tastatur: Rahmen läuft im Raster und am Rand herum', () => {
    const z = neuerZustand(zufall);
    const o = z.orte[2];
    expect(formAn(z, o.x + 5, o.y - 5)).toBe(2);
    expect(formAn(z, 5, 5)).toBe(-1);
    z.rahmen = 0;
    rahmenBewegen(z, -1, 0);
    expect(z.rahmen).toBe(z.spalten - 1);
    rahmenBewegen(z, 0, 1);
    expect(z.rahmen).toBe(2 * z.spalten - 1);
    rahmenBewegen(z, 1, 0);
    expect(z.rahmen).toBe(z.spalten);
  });

  it('10 Runden, Ende mit Punkten, danach passiert nichts mehr; Dauer 10–60 s', () => {
    const z = neuerZustand(zufall);
    const alle: Ereignis[] = [];
    for (let r = 0; r < RUNDEN; r++) {
      bisSuchen(z);
      alle.push(...warten(z, 0.5), ...s(z, z.anders), ...warten(z, 1.2));
    }
    expect(alle.filter((e) => e.art === 'ende')).toEqual([{ art: 'ende', punkte: 30 }]);
    expect(s(z, 0)).toEqual([]);
    // längste Runde: immer verpasst
    const y = neuerZustand(neuerZufall(2));
    let t = 0;
    while (y.phase !== 'ende' && t < 100) {
      schritt(y, DT, { x: 0, y: 0 }, null, zufall);
      t += DT;
    }
    expect(t).toBeLessThan(60);
    expect(t).toBeGreaterThan(10);
  });
});

describe('Das Andere: Sterne', () => {
  it('Schwellen 12 / 20 / 26', () => {
    expect(STERNE).toEqual([12, 20, 26]);
    expect(sterneFuer(30, STERNE)).toBe(3);
    expect(sterneFuer(10, STERNE)).toBe(0);
  });
});
