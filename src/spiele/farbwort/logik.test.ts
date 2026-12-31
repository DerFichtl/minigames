import { describe, expect, it } from 'vitest';
import { DT } from '../../kern/schleife';
import { sterneFuer } from '../../kern/speicher';
import { neuerZufall } from '../../kern/zufall';
import { LebenSim } from '../../../pruefung/leben-sim';
import {
  type Ein,
  type Ereignis,
  FARBEN,
  feldBei,
  feldMitte,
  leer,
  neuerZustand,
  PAUSE,
  schritt,
  STERNE,
  ZEIT_MIN,
  ZEIT_START,
  zeitFuer,
  type Zustand,
} from './logik';

const klick = (f: number): Ein => {
  const m = feldMitte(f);
  return { ...leer(), aktion: true, klick: true, zeiger: { ...m, aktiv: true } };
};
const ziffer = (f: number): Ein => ({ ...leer(), ziffer: f + 1 });

function bisAufgabe(z: Zustand, r = neuerZufall(1)): void {
  for (let i = 0; i < 200 && z.phase !== 'aufgabe'; i++) schritt(z, DT, leer(), r);
}

/**
 * Spieler mit Reaktionszeit (je Aufgabe gestreut × 0,75 … 1,5) und Fehlerquote `falsch` (Anteil falscher Antworten).
 * Spielt mit 3 Leben (falsch oder zu spät = Leben), höchstens 300 s.
 */
export function lauf(seed: number, reaktion: number, o: { wie?: (f: number) => Ein; falsch?: number } = {}) {
  const wie = o.wie ?? klick;
  const r = neuerZufall(seed);
  const rs = neuerZufall(seed + 31);
  const z = neuerZustand();
  const ev: Ereignis[] = [];
  const leben = new LebenSim();
  let t = 0;
  let r0 = reaktion;
  let irrt = false;
  while (!leben.aus && t < 300) {
    const a = z.aufgabe;
    let e = leer();
    if (z.phase === 'aufgabe' && a && a.alter >= r0) e = wie(irrt ? (a.richtig + 1) % 4 : a.richtig);
    const neu = schritt(z, DT, e, r);
    leben.schritt(DT);
    for (const x of neu) {
      if (x.art === 'falsch' || x.art === 'zeit') leben.verlieren();
      if (x.art === 'neu') {
        r0 = reaktion * rs.bereich(0.75, 1.5);
        irrt = rs.chance(o.falsch ?? 0);
      }
    }
    ev.push(...neu);
    t += DT;
  }
  return { z, ev, t };
}

describe('Gleiche Farbe: Felder und Zeit', () => {
  it('Feld unter dem Punkt, Lücken zählen nicht', () => {
    for (let f = 0; f < 4; f++) expect(feldBei(feldMitte(f).x, feldMitte(f).y)).toBe(f);
    expect(feldBei(215, 280)).toBe(-1);
    expect(feldBei(300, 100)).toBe(-1);
  });
  it('Zeit je Aufgabe sinkt bis zum Minimum', () => {
    expect(zeitFuer(1)).toBe(ZEIT_START);
    expect(zeitFuer(20)).toBeLessThan(ZEIT_START);
    expect(zeitFuer(1000)).toBe(ZEIT_MIN);
  });
});

describe('Gleiche Farbe: Regeln', () => {
  it('jede Aufgabe: unten alle vier Farben, genau eine passt; Reihenfolge wechselt, Platz der Lösung auch', () => {
    const r = neuerZufall(2);
    const z = neuerZustand();
    let vorher: string[] = [];
    let vorherRichtig = -1;
    const formen = new Set<string>();
    for (let i = 0; i < 60 / DT; i++) {
      const ev = schritt(z, DT, leer(), r);
      if (ev.some((e) => e.art === 'neu')) {
        const a = z.aufgabe!;
        expect([...a.farben].sort()).toEqual([...FARBEN].sort());
        expect(a.farben[a.richtig]).toBe(a.farbe);
        expect(a.farben.join()).not.toBe(vorher.join());
        expect(a.richtig).not.toBe(vorherRichtig);
        formen.add(a.form);
        vorher = a.farben;
        vorherRichtig = a.richtig;
      }
    }
    expect(formen.size).toBeGreaterThan(1);
  });

  it('Aufgabe kommt nach der Pause', () => {
    const r = neuerZufall(3);
    const z = neuerZustand();
    let t = 0;
    while (z.phase !== 'aufgabe') {
      schritt(z, DT, leer(), r);
      t += DT;
    }
    expect(t).toBeCloseTo(PAUSE, 1);
    expect(z.nr).toBe(1);
  });

  it('schnell richtig per Klick: +2', () => {
    const r = neuerZufall(4);
    const z = neuerZustand();
    bisAufgabe(z, r);
    const ev = schritt(z, DT, klick(z.aufgabe!.richtig), r);
    expect(ev[0]).toMatchObject({ art: 'richtig', schnell: true });
    expect(z.punkte).toBe(2);
    expect(z.phase).toBe('zeigen');
  });

  it('langsam richtig per Zifferntaste: +1', () => {
    const r = neuerZufall(5);
    const z = neuerZustand();
    bisAufgabe(z, r);
    for (let i = 0; i < 60; i++) schritt(z, DT, leer(), r);
    schritt(z, DT, ziffer(z.aufgabe!.richtig), r);
    expect(z.punkte).toBe(1);
  });

  it('Pfeile verschieben die Auswahl, Aktion wählt', () => {
    const r = neuerZufall(6);
    const z = neuerZustand();
    bisAufgabe(z, r);
    const ziel = z.aufgabe!.richtig;
    for (let i = 0; i < ziel; i++) schritt(z, DT, { ...leer(), richtungNeu: { x: 1, y: 0 } }, r);
    expect(z.auswahl).toBe(ziel);
    schritt(z, DT, { ...leer(), aktion: true }, r);
    expect(z.richtigAnz).toBe(1);
  });

  it('falsche Farbe und abgelaufene Zeit sind Fehler', () => {
    const r = neuerZufall(7);
    const z = neuerZustand();
    bisAufgabe(z, r);
    const ev = schritt(z, DT, klick((z.aufgabe!.richtig + 1) % 4), r);
    expect(ev[0]).toMatchObject({ art: 'falsch' });
    expect(z.fehl).toBe(1);
    bisAufgabe(z, r);
    const alle: Ereignis[] = [];
    for (let i = 0; i < (ZEIT_START + 0.1) / DT; i++) alle.push(...schritt(z, DT, leer(), r));
    expect(alle.some((e) => e.art === 'zeit')).toBe(true);
    expect(z.fehl).toBe(2);
    expect(z.punkte).toBe(0);
  });

  it('endlos: falsch oder zu spät kostet ein Leben; nichts tun endet nach 5–15 s, ein guter Spieler spielt lange', () => {
    const nichts = lauf(8, 99);
    expect(nichts.t).toBeGreaterThan(5);
    expect(nichts.t).toBeLessThan(15);
    const gut = lauf(8, 0.5);
    expect(gut.t).toBeGreaterThan(60);
  });
});

describe('Gleiche Farbe: Sterne', () => {
  it('1 Stern leicht, 3 Sterne für gute Spieler nach etwa 60–90 s, nichts = 0 (Klick und Ziffer gleich)', () => {
    for (const wie of [klick, ziffer])
      for (const s of [1, 2, 3, 4, 5]) {
        expect(sterneFuer(lauf(s, 0.9, { wie, falsch: 0.1 }).z.punkte, STERNE)).toBeGreaterThanOrEqual(1);
        const gut = lauf(s, 0.5, { wie, falsch: 0.02 });
        expect(sterneFuer(gut.z.punkte, STERNE)).toBe(3);
        expect(gut.t).toBeGreaterThan(55);
        expect(sterneFuer(lauf(s, 99, { wie }).z.punkte, STERNE)).toBe(0);
      }
  });
});
