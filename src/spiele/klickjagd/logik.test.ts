import { describe, expect, it } from 'vitest';
import { DT } from '../../kern/schleife';
import { sterneFuer } from '../../kern/speicher';
import { neuerZufall } from '../../kern/zufall';
import {
  type Ein,
  type Ereignis,
  FALSCH_ZEIT,
  feldBei,
  feldMitte,
  leer,
  LEBEN_MIN,
  LEBEN_START,
  lebenFuer,
  neuerZustand,
  PAUSE,
  schritt,
  STERNE,
  ZIELE,
  type Zustand,
} from './logik';

const klick = (f: number): Ein => {
  const m = feldMitte(f);
  return { ...leer(), aktion: true, klick: true, zeiger: { ...m, aktiv: true } };
};
const ziffer = (f: number): Ein => ({ ...leer(), ziffer: f + 1 });

function bisZiel(z: Zustand, r = neuerZufall(1)): void {
  for (let i = 0; i < 200 && z.phase !== 'ziel'; i++) schritt(z, DT, leer(), r);
}

/** Spieler mit fester Reaktionszeit; `wie` = Klick oder Zifferntaste */
export function lauf(seed: number, reaktion: number, wie: (f: number) => Ein = klick): { z: Zustand; ev: Ereignis[]; t: number } {
  const r = neuerZufall(seed);
  const z = neuerZustand();
  const ev: Ereignis[] = [];
  let t = 0;
  while (z.phase !== 'fertig' && t < 120) {
    const e = z.ziel && z.ziel.alter >= reaktion ? wie(z.ziel.feld) : leer();
    ev.push(...schritt(z, DT, e, r));
    t += DT;
  }
  return { z, ev, t };
}

describe('Klick-Jagd: Felder', () => {
  it('Feld unter dem Punkt, Lücken zählen nicht', () => {
    for (let f = 0; f < 9; f++) expect(feldBei(feldMitte(f).x, feldMitte(f).y)).toBe(f);
    expect(feldBei(270, 100)).toBe(-1); // Lücke zwischen Feld 0 und 1
    expect(feldBei(10, 10)).toBe(-1);
  });
  it('Lebenszeit sinkt je Ziel, nie unter das Minimum', () => {
    expect(lebenFuer(1)).toBe(LEBEN_START);
    expect(lebenFuer(2)).toBeLessThan(LEBEN_START);
    expect(lebenFuer(ZIELE)).toBeGreaterThanOrEqual(LEBEN_MIN);
  });
});

describe('Klick-Jagd: Regeln', () => {
  it('Ziel erscheint nach der Pause', () => {
    const r = neuerZufall(2);
    const z = neuerZustand();
    const ev: Ereignis[] = [];
    let t = 0;
    while (z.phase !== 'ziel') {
      ev.push(...schritt(z, DT, leer(), r));
      t += DT;
    }
    expect(t).toBeCloseTo(PAUSE, 1);
    expect(ev[0]).toMatchObject({ art: 'neu', leben: LEBEN_START });
    expect(z.nr).toBe(1);
  });

  it('schneller Treffer per Klick: +2, Ziel weg', () => {
    const r = neuerZufall(3);
    const z = neuerZustand();
    bisZiel(z, r);
    const ev = schritt(z, DT, klick(z.ziel!.feld), r);
    expect(ev[0]).toMatchObject({ art: 'treffer', schnell: true });
    expect(z.punkte).toBe(2);
    expect(z.ziel).toBeNull();
  });

  it('später Treffer per Zifferntaste: +1', () => {
    const r = neuerZufall(4);
    const z = neuerZustand();
    bisZiel(z, r);
    for (let i = 0; i < 70; i++) schritt(z, DT, leer(), r);
    schritt(z, DT, ziffer(z.ziel!.feld), r);
    expect(z.treffer).toBe(1);
    expect(z.punkte).toBe(1);
  });

  it('Pfeile verschieben den Rahmen, Aktion wählt', () => {
    const r = neuerZufall(5);
    const z = neuerZustand();
    bisZiel(z, r);
    expect(z.auswahl).toBe(4);
    const ziel = z.ziel!.feld;
    const dx = (ziel % 3) - 1;
    const dy = Math.floor(ziel / 3) - 1;
    if (dx || dy) schritt(z, DT, { ...leer(), richtungNeu: { x: dx, y: dy } }, r);
    expect(z.auswahl).toBe(ziel);
    schritt(z, DT, { ...leer(), aktion: true }, r);
    expect(z.treffer).toBe(1);
  });

  it('falsches Feld kostet das Ziel Zeit, Klick in die Lücke nicht', () => {
    const r = neuerZufall(6);
    const z = neuerZustand();
    bisZiel(z, r);
    const falsch = (z.ziel!.feld + 1) % 9;
    const a0 = z.ziel!.alter;
    const ev = schritt(z, DT, klick(falsch), r);
    expect(ev).toEqual([{ art: 'falsch', feld: falsch }]);
    expect(z.ziel!.alter).toBeCloseTo(a0 + FALSCH_ZEIT + DT, 5);
    const a1 = z.ziel!.alter;
    schritt(z, DT, { ...leer(), aktion: true, klick: true, zeiger: { x: 10, y: 10, aktiv: true } }, r);
    expect(z.ziel!.alter).toBeCloseTo(a1 + DT, 5);
  });

  it('abgelaufenes Ziel ist ein Fehler', () => {
    const r = neuerZufall(7);
    const z = neuerZustand();
    bisZiel(z, r);
    const ev: Ereignis[] = [];
    for (let i = 0; i < (LEBEN_START + 0.1) / DT; i++) ev.push(...schritt(z, DT, leer(), r));
    expect(ev.find((e) => e.art === 'weg')).toBeTruthy();
    expect(z.fehl).toBe(1);
    expect(z.punkte).toBe(0);
  });

  it('nie zweimal hintereinander dasselbe Feld', () => {
    const { ev } = lauf(8, 0.3);
    const felder = ev.filter((e) => e.art === 'neu').map((e) => (e as { feld: number }).feld);
    expect(felder).toHaveLength(ZIELE);
    for (let i = 1; i < felder.length; i++) expect(felder[i]).not.toBe(felder[i - 1]);
  });

  it('Runde: 15 Ziele, dann genau ein Ende; Dauer 10–60 s für schnelle und untätige Spieler', () => {
    const schnell = lauf(9, 0.3);
    expect(schnell.ev.filter((e) => e.art === 'ende')).toHaveLength(1);
    expect(schnell.z.treffer).toBe(ZIELE);
    expect(schnell.t).toBeGreaterThan(10);
    const nichts = lauf(9, 99);
    expect(nichts.z.fehl).toBe(ZIELE);
    expect(nichts.t).toBeLessThan(60);
    expect(schritt(nichts.z, DT, klick(0), neuerZufall(1))).toEqual([]);
  });
});

describe('Klick-Jagd: Sterne', () => {
  it('Reaktion 0,45 s = 3 Sterne, 0,7 s = 2, 1 s = 1, nichts = 0 (Klick und Zifferntaste gleich)', () => {
    for (const wie of [klick, ziffer]) {
      expect(sterneFuer(lauf(1, 0.45, wie).z.punkte, STERNE)).toBe(3);
      expect(sterneFuer(lauf(1, 0.7, wie).z.punkte, STERNE)).toBe(2);
      expect(sterneFuer(lauf(1, 1.0, wie).z.punkte, STERNE)).toBe(1);
      expect(sterneFuer(lauf(1, 99, wie).z.punkte, STERNE)).toBe(0);
    }
  });
});
