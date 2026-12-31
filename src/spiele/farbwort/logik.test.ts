import { describe, expect, it } from 'vitest';
import { DT } from '../../kern/schleife';
import { sterneFuer } from '../../kern/speicher';
import { neuerZufall } from '../../kern/zufall';
import {
  AUFGABEN,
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

/** Spieler mit fester Reaktionszeit; `falschJede` = jede n-te Aufgabe wählt er falsch */
export function lauf(seed: number, reaktion: number, o: { wie?: (f: number) => Ein; falschJede?: number } = {}) {
  const wie = o.wie ?? klick;
  const r = neuerZufall(seed);
  const z = neuerZustand();
  const ev: Ereignis[] = [];
  let t = 0;
  while (z.phase !== 'fertig' && t < 120) {
    const a = z.aufgabe;
    let e = leer();
    if (z.phase === 'aufgabe' && a && a.alter >= reaktion) {
      const falsch = o.falschJede && z.nr % o.falschJede === 0;
      e = wie(falsch ? (a.richtig + 1) % 4 : a.richtig);
    }
    ev.push(...schritt(z, DT, e, r));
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
    expect(zeitFuer(AUFGABEN)).toBeLessThan(ZEIT_START);
    expect(zeitFuer(AUFGABEN)).toBeGreaterThanOrEqual(ZEIT_MIN);
  });
});

describe('Gleiche Farbe: Regeln', () => {
  it('jede Aufgabe: unten alle vier Farben, genau eine passt; Reihenfolge wechselt, Platz der Lösung auch', () => {
    const r = neuerZufall(2);
    const z = neuerZustand();
    let vorher: string[] = [];
    let vorherRichtig = -1;
    const formen = new Set<string>();
    while (z.phase !== 'fertig') {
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

  it('16 Aufgaben, dann genau ein Ende; Dauer 10–60 s', () => {
    const gut = lauf(8, 0.6);
    expect(gut.ev.filter((e) => e.art === 'ende')).toHaveLength(1);
    expect(gut.z.richtigAnz).toBe(AUFGABEN);
    expect(gut.t).toBeGreaterThan(10);
    const nichts = lauf(8, 99);
    expect(nichts.z.fehl).toBe(AUFGABEN);
    expect(nichts.t).toBeLessThan(60);
    expect(schritt(nichts.z, DT, klick(0), neuerZufall(1))).toEqual([]);
  });
});

describe('Gleiche Farbe: Sterne', () => {
  it('0,6 s = 3 Sterne, 0,9 s = 1, schnell mit jeder 4. falsch = 2, nichts = 0 (Klick und Ziffer gleich)', () => {
    for (const wie of [klick, ziffer]) {
      expect(sterneFuer(lauf(1, 0.6, { wie }).z.punkte, STERNE)).toBe(3);
      expect(sterneFuer(lauf(1, 0.9, { wie }).z.punkte, STERNE)).toBe(1);
      expect(sterneFuer(lauf(1, 0.6, { wie, falschJede: 4 }).z.punkte, STERNE)).toBe(2);
      expect(sterneFuer(lauf(1, 99, { wie }).z.punkte, STERNE)).toBe(0);
    }
  });
});
