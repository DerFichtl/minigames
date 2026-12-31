import { describe, expect, it } from 'vitest';
import { DT } from '../../kern/schleife';
import { sterneFuer } from '../../kern/speicher';
import { neuerZufall } from '../../kern/zufall';
import { ENDE_PAUSE, Leben } from '../../kern/leben';
import {
  WARTEN_MAX,
  type Ereignis,
  feldAn,
  FELDER,
  GUT,
  istFehler,
  NACHLAUF,
  START_SPERRE,
  naechsterPfeil,
  neuerZustand,
  punkteFuer,
  type Richtung,
  RICHTUNGEN,
  richtungAus,
  SCHNELL,
  schritt,
  STERNE,
  ZEIT_MAX,
  ZEIT_MIN,
  zeitFuer,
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
  it('Pfeile: alle vier Richtungen kommen vor, nie dreimal gleich hintereinander', () => {
    const r = neuerZufall(3);
    const f: Richtung[] = [];
    for (let i = 0; i < 400; i++) f.push(naechsterPfeil(f, r));
    for (const x of RICHTUNGEN) expect(f.filter((y) => y === x).length).toBeGreaterThan(60);
    expect(f.some((x, i) => i >= 2 && x === f[i - 1] && x === f[i - 2])).toBe(false);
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
    expect(t).toBeLessThanOrEqual(START_SPERRE + WARTEN_MAX + DT);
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

  it('Fehlstart: Drücken vor dem Pfeil kostet diesen Pfeil; in der ersten Sekunde zählt Drücken nicht', () => {
    const z = neuerZustand(zufall);
    for (let i = 0; i < Math.round((START_SPERRE - 0.1) / DT); i++) s(z, 1);
    expect(z.phase).toBe('warten');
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

  it('endlos: nach jedem Pfeil kommt der nächste, die Zeit sinkt bis zum Minimum', () => {
    const z = neuerZustand(zufall);
    for (let i = 0; i < 30; i++) antworten(z, 0.3);
    expect(z.ergebnisse).toHaveLength(30);
    expect(z.phase).toBe('warten');
    expect(zeitFuer(0)).toBe(ZEIT_MAX);
    expect(zeitFuer(20)).toBeLessThan(ZEIT_MAX);
    expect(zeitFuer(1000)).toBe(ZEIT_MIN);
    expect(istFehler('falsch') && istFehler('zeit') && istFehler('fehlstart') && !istFehler('langsam')).toBe(true);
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

  it('untätig: drei Mal zu spät, die Leben sind nach 5–20 s weg', () => {
    const { t, fertig } = lauf(1, 99);
    expect(fertig).toBe(true);
    expect(t).toBeGreaterThan(5);
    expect(t).toBeLessThan(20);
  });
});

/** Spieler mit fester Reaktionszeit und 3 Leben wie in der Hülle */
function lauf(seed: number, reaktion: number, grenze = 200): { z: Zustand; t: number; fertig: boolean } {
  const r = neuerZufall(seed);
  const z = neuerZustand(r);
  const leben = new Leben();
  let t = 0;
  let endeIn = -1;
  while (t < grenze) {
    const wahl = endeIn < 0 && z.phase === 'zeigt' && z.phaseZeit >= reaktion - DT / 2 ? z.folge[z.nr] : null;
    for (const e of schritt(z, DT, wahl, r)) if (e.art === 'ergebnis' && istFehler(e.ergebnis.art)) leben.verlieren();
    leben.schritt(DT);
    t += DT;
    if (leben.leer && endeIn < 0) endeIn = ENDE_PAUSE;
    if (endeIn >= 0 && (endeIn -= DT) <= 0) return { z, t, fertig: true };
  }
  return { z, t, fertig: false };
}

describe('Schnelltaste: Sterne', () => {
  it('Schwellen 15 / 50 / 90: schneller Spieler hat 3 Sterne nach 60–90 s, solider 2, langsamer 1', () => {
    expect(STERNE).toEqual([15, 50, 90]);
    // 0,4 s: immer 3 Punkte; 3 Sterne erreicht er zwischen 60 und 90 s
    const schnell = lauf(2, 0.4, 90);
    expect(sterneFuer(schnell.z.punkte, STERNE)).toBe(3);
    expect(sterneFuer(lauf(2, 0.4, 60).z.punkte, STERNE)).toBeLessThan(3);
    // 0,6 s: 2 Punkte, scheitert, sobald die Zeit unter 0,6 s fällt
    const solide = lauf(2, 0.6);
    expect(solide.fertig).toBe(true);
    expect(sterneFuer(solide.z.punkte, STERNE)).toBe(2);
    // 1,0 s: 1 Punkt, scheitert früh
    const langsam = lauf(2, 1.0);
    expect(langsam.fertig).toBe(true);
    expect(sterneFuer(langsam.z.punkte, STERNE)).toBe(1);
  });
});
