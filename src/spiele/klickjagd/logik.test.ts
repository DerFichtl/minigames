import { describe, expect, it } from 'vitest';
import { DT } from '../../kern/schleife';
import { sterneFuer } from '../../kern/speicher';
import { neuerZufall } from '../../kern/zufall';
import { LebenSim } from '../../../pruefung/leben-sim';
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

/**
 * Spieler mit Reaktionszeit (je Ziel gestreut: × 0,75 … 1,5); `wie` = Klick oder Zifferntaste.
 * Spielt mit 3 Leben (abgelaufen = Leben), höchstens 300 s.
 */
export function lauf(seed: number, reaktion: number, wie: (f: number) => Ein = klick): { z: Zustand; ev: Ereignis[]; t: number } {
  const r = neuerZufall(seed);
  const rs = neuerZufall(seed + 77);
  const z = neuerZustand();
  const ev: Ereignis[] = [];
  const leben = new LebenSim();
  let t = 0;
  let r0 = reaktion;
  while (!leben.aus && t < 300) {
    const e = z.ziel && z.ziel.alter >= r0 ? wie(z.ziel.feld) : leer();
    const neu = schritt(z, DT, e, r);
    leben.schritt(DT);
    for (const x of neu) {
      if (x.art === 'weg') leben.verlieren();
      if (x.art === 'neu') r0 = reaktion * rs.bereich(0.75, 1.5);
    }
    ev.push(...neu);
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
    expect(lebenFuer(1000)).toBe(LEBEN_MIN);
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
    expect(felder.length).toBeGreaterThan(20);
    for (let i = 1; i < felder.length; i++) expect(felder[i]).not.toBe(felder[i - 1]);
  });

  it('endlos: abgelaufen kostet ein Leben; nichts tun endet nach 5–15 s, ein schneller Spieler spielt lange', () => {
    const nichts = lauf(9, 99);
    expect(nichts.t).toBeGreaterThan(5);
    expect(nichts.t).toBeLessThan(15);
    expect(nichts.z.fehl).toBe(3);
    const schnell = lauf(9, 0.3);
    expect(schnell.t).toBeGreaterThan(60);
  });
});

describe('Klick-Jagd: Sterne', () => {
  it('1 Stern leicht, 3 Sterne für gute Spieler nach etwa 60–90 s, nichts = 0 (Klick und Zifferntaste gleich)', () => {
    for (const wie of [klick, ziffer])
      for (const s of [1, 2, 3, 4, 5]) {
        expect(sterneFuer(lauf(s, 0.8, wie).z.punkte, STERNE)).toBeGreaterThanOrEqual(1);
        const gut = lauf(s, 0.42, wie);
        expect(sterneFuer(gut.z.punkte, STERNE)).toBe(3);
        expect(gut.t).toBeGreaterThan(55);
        expect(sterneFuer(lauf(s, 99, wie).z.punkte, STERNE)).toBe(0);
      }
  });
});
