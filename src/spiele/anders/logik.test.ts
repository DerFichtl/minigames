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
  punkteFuer,
  rahmenBewegen,
  RASTER,
  rasterFuer,
  stufeFuer,
  zeitFuer,
  ZEIT_MIN,
  schritt,
  STERNE,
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
  it('schneller schwerer: ab Runde 3 mindestens 12 Formen, Zeit 3 s sinkt bis 1,6 s, feinste Stufe ab Runde 7', () => {
    expect(rasterFuer(2)[0] * rasterFuer(2)[1]).toBeGreaterThanOrEqual(12);
    expect(rasterFuer(100)).toEqual(RASTER[RASTER.length - 1]);
    expect(zeitFuer(0)).toBe(3);
    expect(zeitFuer(5)).toBeLessThan(zeitFuer(0));
    expect(zeitFuer(100)).toBe(ZEIT_MIN);
    expect(stufeFuer(0)).toBe(0);
    expect(stufeFuer(5)).toBe(1);
    expect(stufeFuer(6)).toBe(2);
    expect(stufeFuer(100)).toBe(2);
  });

  it('Merkmale wechseln sich ab: in jeder Dreiergruppe alle drei', () => {
    const z = neuerZustand(neuerZufall(8));
    const m: string[] = [];
    for (let r = 0; r < 9; r++) {
      m.push(z.merkmal);
      bisSuchen(z);
      s(z, z.anders);
      warten(z, 1.2);
    }
    for (let g = 0; g < 3; g++) expect(new Set(m.slice(g * 3, g * 3 + 3)).size).toBe(3);
  });

  it('Abweichung unterscheidet sich genau im Merkmal der Runde', () => {
    for (let n = 1; n < 60; n++) {
      for (const m of ['farbe', 'form', 'drehung'] as Merkmal[]) {
        for (let st = 0; st < 3; st++) {
          const { normal, abweichung } = aussehenFuer(m, st, neuerZufall(n));
          const anders = (Object.keys(normal) as (keyof typeof normal)[]).filter((k) => normal[k] !== abweichung[k]);
          if (m === 'farbe') expect(anders).toEqual(['farbe']);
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
    for (let r = 0; r < 10; r++) {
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
    expect(punkteFuer(0.3, 0)).toBe(3);
    expect(punkteFuer(0.6, 0)).toBe(2);
    expect(punkteFuer(0.9, 0)).toBe(1);
    expect(punkteFuer(0.3, 1)).toBe(2);
    expect(punkteFuer(0.9, 3)).toBe(1);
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
    const ev = warten(z, z.zeit + 1.5);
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

  it('endlos: Runde folgt auf Runde, auch nach Fehlern', () => {
    const z = neuerZustand(zufall);
    for (let r = 0; r < 15; r++) {
      bisSuchen(z);
      if (r % 4 === 0) warten(z, z.zeit + 1.2);
      else {
        s(z, z.anders);
        warten(z, 1.2);
      }
    }
    expect(z.runde).toBe(15);
    expect(z.ergebnisse).toHaveLength(15);
  });
});

describe('Das Andere: Sterne', () => {
  it('Schwellen steigen', () => {
    expect(STERNE[1]).toBeGreaterThan(STERNE[0]);
    expect(STERNE[2]).toBeGreaterThan(STERNE[1]);
    expect(sterneFuer(STERNE[2], STERNE)).toBe(3);
  });
});
