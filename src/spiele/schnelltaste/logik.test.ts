import { describe, expect, it } from 'vitest';
import { DT } from '../../kern/schleife';
import { sterneFuer } from '../../kern/speicher';
import { neuerZufall } from '../../kern/zufall';
import {
  ERGEBNIS_DAUER,
  type Ereignis,
  feldAn,
  FELDER,
  GUT,
  NACHLAUF,
  neueFolge,
  neuerZustand,
  PFEILE,
  punkteFuer,
  type Richtung,
  RICHTUNGEN,
  richtungAus,
  SCHNELL,
  schritt,
  STERNE,
  WARTEN_MAX,
  ZEIT_MAX,
  type Zustand,
} from './logik';

const zufall = neuerZufall(7);
const s = (z: Zustand, wahl: Richtung | null = null) => schritt(z, DT, wahl, zufall);

function bisPfeil(z: Zustand): void {
  for (let i = 0; i < 400 && z.phase !== 'zeigt'; i++) s(z);
}
/** wartet auf den Pfeil, drückt nach `zeit` Sekunden (richtig oder falsch) */
function antworten(z: Zustand, zeit: number, richtig = true): Ereignis[] {
  bisPfeil(z);
  for (let i = 0; i < Math.round(zeit / DT) - 1; i++) s(z);
  const r = z.folge[z.nr];
  const ev = s(z, richtig ? r : (((r + 1) % 4) as Richtung));
  for (let i = 0; i < 200 && z.phase === 'ergebnis'; i++) ev.push(...s(z));
  return ev;
}
const ergebnis = (ev: Ereignis[]) => ev.find((e) => e.art === 'ergebnis') as Extract<Ereignis, { art: 'ergebnis' }>;

describe('Schnelltaste: Regeln', () => {
  it('Folge: 10 Pfeile, jede Richtung mindestens zweimal, nie dreimal gleich hintereinander', () => {
    for (let n = 1; n < 200; n++) {
      const f = neueFolge(neuerZufall(n));
      expect(f).toHaveLength(PFEILE);
      for (const r of RICHTUNGEN) expect(f.filter((x) => x === r).length).toBeGreaterThanOrEqual(2);
      expect(f.some((r, i) => i >= 2 && r === f[i - 1] && r === f[i - 2])).toBe(false);
    }
  });

  it('Pfeil erscheint erst nach der Wartezeit', () => {
    const z = neuerZustand(zufall);
    expect(z.phase).toBe('warten');
    let ev: Ereignis[] = [];
    let t = 0;
    while (!ev.some((e) => e.art === 'pfeil') && t < 3) {
      ev = s(z);
      t += DT;
    }
    expect(t).toBeGreaterThanOrEqual(z.wartezeit - DT);
    expect(t).toBeLessThanOrEqual(WARTEN_MAX + DT);
  });

  it('Punkte nach Reaktionszeit: 3 / 2 / 1', () => {
    expect(punkteFuer(0.2)).toEqual({ art: 'schnell', punkte: 3 });
    expect(punkteFuer(SCHNELL)).toEqual({ art: 'schnell', punkte: 3 });
    expect(punkteFuer(SCHNELL + 0.01)).toEqual({ art: 'gut', punkte: 2 });
    expect(punkteFuer(GUT + 0.01)).toEqual({ art: 'langsam', punkte: 1 });
    const z = neuerZustand(zufall);
    const e = ergebnis(antworten(z, 0.3)).ergebnis;
    expect(e.art).toBe('schnell');
    expect(e.zeit).toBeCloseTo(0.3, 2);
    expect(z.punkte).toBe(3);
    expect(ergebnis(antworten(z, 0.6)).ergebnis.art).toBe('gut');
    expect(ergebnis(antworten(z, 1.2)).ergebnis.art).toBe('langsam');
    expect(z.punkte).toBe(6);
  });

  it('falsche Richtung: 0 Punkte', () => {
    const z = neuerZustand(zufall);
    expect(ergebnis(antworten(z, 0.3, false)).ergebnis).toMatchObject({ art: 'falsch', punkte: 0 });
    expect(z.punkte).toBe(0);
  });

  it('Fehlstart: Drücken vor dem Pfeil kostet diesen Pfeil', () => {
    const z = neuerZustand(zufall);
    for (let i = 0; i < Math.round((NACHLAUF + 0.05) / DT); i++) s(z);
    const ev = s(z, 0);
    expect(ergebnis(ev).ergebnis).toMatchObject({ art: 'fehlstart', punkte: 0 });
    expect(z.phase).toBe('ergebnis');
  });

  it(`zu langsam: nach ${ZEIT_MAX} s ist der Pfeil weg`, () => {
    const z = neuerZustand(zufall);
    bisPfeil(z);
    let ev: Ereignis[] = [];
    for (let i = 0; i < (ZEIT_MAX + 0.1) / DT && !ev.length; i++) ev = s(z).filter((e) => e.art === 'ergebnis');
    expect(ergebnis(ev).ergebnis).toMatchObject({ art: 'zeit', punkte: 0 });
  });

  it('Rundenende nach 10 Pfeilen, danach passiert nichts mehr', () => {
    const z = neuerZustand(zufall);
    const alle: Ereignis[] = [];
    for (let i = 0; i < PFEILE; i++) alle.push(...antworten(z, 0.2 + i * 0.1, i !== 3));
    const ende = alle.filter((e) => e.art === 'ende');
    expect(ende).toEqual([{ art: 'ende', punkte: z.punkte }]);
    expect(z.ergebnisse).toHaveLength(PFEILE);
    expect(z.phase).toBe('fertig');
    expect(s(z, 0)).toEqual([]);
  });

  it('Eingaben: Taste und Feld', () => {
    expect(richtungAus({ x: 0, y: -1 })).toBe(0);
    expect(richtungAus({ x: 1, y: 0 })).toBe(1);
    expect(richtungAus({ x: 0, y: 1 })).toBe(2);
    expect(richtungAus({ x: -1, y: 0 })).toBe(3);
    expect(richtungAus({ x: 1, y: 1 })).toBeNull();
    expect(richtungAus({ x: 0, y: 0 })).toBeNull();
    for (const r of RICHTUNGEN) {
      const f = FELDER[r];
      expect(feldAn(f.x + f.b / 2, f.y + f.h / 2)).toBe(r);
    }
    expect(feldAn(320, 190)).toBeNull();
  });

  it('Runde dauert 10–60 s', () => {
    const z = neuerZustand(zufall);
    let t = 0;
    // langsamster Fall: immer Zeit ablaufen lassen
    while (z.phase !== 'fertig' && t < 120) {
      s(z);
      t += DT;
    }
    expect(t).toBeLessThan(10 * (WARTEN_MAX + ZEIT_MAX + ERGEBNIS_DAUER) + 1);
    expect(t).toBeLessThan(60);
  });
});

describe('Schnelltaste: Sterne', () => {
  it('Schwellen 10 / 18 / 25', () => {
    expect(STERNE).toEqual([10, 18, 25]);
    expect(sterneFuer(PFEILE, STERNE)).toBe(1); // alles richtig, aber langsam
    expect(sterneFuer(30, STERNE)).toBe(3);
  });
});
