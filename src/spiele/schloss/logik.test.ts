import { describe, expect, it } from 'vitest';
import { DT } from '../../kern/schleife';
import { sterneFuer } from '../../kern/speicher';
import { neuerZufall } from '../../kern/zufall';
import {
  allesPasst,
  DAUER,
  type Ein,
  type Ereignis,
  leer,
  neuerZustand,
  OEFFNEN,
  schachtX,
  schritt,
  STERNE,
  STUFEN,
  SCHACHT_U,
  VIER_AB,
  type Zustand,
} from './logik';

const taste = (x: number, y: number): Ein => ({ ...leer(), richtungNeu: { x, y } });
const klick = (z: Zustand, i: number): Ein => ({ ...leer(), aktion: true, klick: true, zeiger: { x: schachtX(i, z.stifte.length), y: 180, aktiv: true } });

/** Tastatur-Spieler: drückt alle `takt` s die beste Taste (kürzester Weg) */
export function tastaturLauf(seed: number, takt: number): { z: Zustand; ev: Ereignis[]; t: number } {
  const r = neuerZufall(seed);
  const z = neuerZustand(r);
  const ev: Ereignis[] = [];
  let t = 0;
  let warten = takt;
  while (z.phase !== 'fertig') {
    let e = leer();
    warten -= DT;
    if (warten <= 0 && z.phase === 'stellen') {
      warten = takt;
      const i = z.auswahl;
      if (z.stifte[i] === z.zaehne[i]) e = taste(1, 0);
      else {
        const hoch = (z.zaehne[i] - z.stifte[i] + STUFEN) % STUFEN;
        e = taste(0, hoch <= STUFEN / 2 ? -1 : 1);
      }
    }
    ev.push(...schritt(z, DT, e, r));
    t += DT;
  }
  return { z, ev, t };
}

/** Maus-Spieler: klickt alle `takt` s auf einen Stift, der noch nicht passt */
export function mausLauf(seed: number, takt: number): Zustand {
  const r = neuerZufall(seed);
  const z = neuerZustand(r);
  let warten = takt;
  while (z.phase !== 'fertig') {
    let e = leer();
    warten -= DT;
    if (warten <= 0 && z.phase === 'stellen') {
      warten = takt;
      const i = z.stifte.findIndex((s, k) => s !== z.zaehne[k]);
      if (i >= 0) e = klick(z, i);
    }
    schritt(z, DT, e, r);
  }
  return z;
}

describe('Schloss: Regeln', () => {
  it('neues Schloss: 3 Stifte, keiner passt am Anfang, Stufen 1–4', () => {
    const z = neuerZustand(neuerZufall(1));
    expect(z.stifte).toHaveLength(3);
    z.stifte.forEach((s, i) => {
      expect(s).not.toBe(z.zaehne[i]);
      expect(s).toBeGreaterThanOrEqual(1);
      expect(s).toBeLessThanOrEqual(STUFEN);
    });
  });
  it('Hoch/Runter verstellt den gewählten Stift rundherum, Links/Rechts wählt', () => {
    const r = neuerZufall(2);
    const z = neuerZustand(r);
    z.stifte[0] = 4;
    z.zaehne[0] = 1;
    schritt(z, DT, taste(0, -1), r);
    expect(z.stifte[0]).toBe(1); // 4 → 1 (rundherum)
    expect(z.auswahl).toBe(1); // passt → weiter zum nächsten offenen
    schritt(z, DT, taste(-1, 0), r);
    expect(z.auswahl).toBe(0);
    schritt(z, DT, taste(-1, 0), r);
    expect(z.auswahl).toBe(2);
  });
  it('Stift verstellen, der schon passt, ist ein Fehlgriff: Schloss gibt dann nur +1', () => {
    const r = neuerZufall(3);
    const z = neuerZustand(r);
    z.stifte = [...z.zaehne];
    z.stifte[2] = (z.zaehne[2] % STUFEN) + 1;
    const ev = schritt(z, DT, klick(z, 0), r);
    expect(ev[0]).toMatchObject({ art: 'stellen', stift: 0, fehlgriff: true });
    // Stift 0 zurück (3 Klicks rundherum), Stift 2 richtig
    for (let k = 0; k < STUFEN - 1; k++) schritt(z, DT, klick(z, 0), r);
    for (let k = 0; k < STUFEN - 1 && !allesPasst(z); k++) schritt(z, DT, klick(z, 2), r);
    expect(z.offen).toBe(1);
    expect(z.punkte).toBe(1);
    expect(z.sauber).toBe(0);
  });
  it('alles passt ohne Fehlgriff: +2, Öffnen, dann nächstes Schloss', () => {
    const r = neuerZufall(4);
    const z = neuerZustand(r);
    const ev: Ereignis[] = [];
    for (let i = 0; i < 3; i++) while (z.stifte[i] !== z.zaehne[i] && z.phase === 'stellen') ev.push(...schritt(z, DT, klick(z, i), r));
    expect(ev[ev.length - 1]).toEqual({ art: 'offen', nr: 1, sauber: true });
    expect(z.punkte).toBe(2);
    expect(z.phase).toBe('oeffnen');
    // während des Öffnens keine Eingabe
    schritt(z, DT, klick(z, 0), r);
    for (let i = 0; i < OEFFNEN / DT; i++) ev.push(...schritt(z, DT, leer(), r));
    expect(ev.find((e) => e.art === 'neu')).toMatchObject({ nr: 2, anzahl: 3 });
    expect(z.phase).toBe('stellen');
  });
  it(`ab Schloss ${VIER_AB} vier Stifte; Runde endet nach 30 s genau einmal`, () => {
    const { z, ev, t } = tastaturLauf(5, 0.15);
    expect(ev.find((e) => e.art === 'neu' && e.nr === VIER_AB)).toMatchObject({ anzahl: 4 });
    expect(t).toBeCloseTo(DAUER, 1);
    expect(ev.filter((e) => e.art === 'ende')).toHaveLength(1);
    expect(schritt(z, DT, taste(0, -1), neuerZufall(1))).toEqual([]);
  });
  it('Schacht-Mitten liegen im Feld, Zähne über der Grundlinie', () => {
    expect(schachtX(0, 4)).toBeGreaterThan(200);
    expect(schachtX(3, 4)).toBeLessThan(440);
    expect(SCHACHT_U).toBeLessThan(300);
  });
});

describe('Schloss: Sterne', () => {
  it('flink (0,2 s je Taste) = 3 Sterne, gemächlich (0,4 s) = 2, langsam (0,8 s) = 1, nichts = 0; Maus ähnlich', () => {
    for (const s of [1, 2, 3, 4, 5]) {
      expect(sterneFuer(tastaturLauf(s, 0.2).z.punkte, STERNE)).toBe(3);
      expect(sterneFuer(tastaturLauf(s, 0.4).z.punkte, STERNE)).toBe(2);
      expect(sterneFuer(tastaturLauf(s, 0.8).z.punkte, STERNE)).toBe(1);
      expect(sterneFuer(tastaturLauf(s, 99).z.punkte, STERNE)).toBe(0);
      expect(sterneFuer(mausLauf(s, 0.2).punkte, STERNE)).toBeGreaterThanOrEqual(2);
    }
  });
});
