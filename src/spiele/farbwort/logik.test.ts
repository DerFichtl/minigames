import { describe, expect, it } from 'vitest';
import { DT } from '../../kern/schleife';
import { sterneFuer } from '../../kern/speicher';
import { neuerZufall } from '../../kern/zufall';
import {
  AUFGABEN,
  type Ein,
  type Ereignis,
  feldBei,
  feldMitte,
  leer,
  neueAufgabe,
  neuerZustand,
  PAUSE,
  regelPlan,
  schritt,
  STERNE,
  WECHSEL_EXTRA,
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

/** Spieler mit fester Reaktionszeit; `falleJede` = jede n-te Aufgabe tappt er in die Falle */
export function lauf(
  seed: number,
  reaktion: number,
  o: { wie?: (f: number) => Ein; falleJede?: number } = {},
): { z: Zustand; ev: Ereignis[]; t: number } {
  const wie = o.wie ?? klick;
  const r = neuerZufall(seed);
  const z = neuerZustand(r);
  const ev: Ereignis[] = [];
  let t = 0;
  while (z.phase !== 'fertig' && t < 120) {
    const a = z.aufgabe;
    let e = leer();
    if (z.phase === 'aufgabe' && a && a.alter >= reaktion) {
      const falle = o.falleJede && z.nr % o.falleJede === 0;
      e = wie(falle ? a.falle : a.richtig);
    }
    ev.push(...schritt(z, DT, e, r));
    t += DT;
  }
  return { z, ev, t };
}

describe('Farbwort: Aufgaben', () => {
  it('genau eine Antwort mit gleicher Farbe, genau eine mit gleicher Form, keine doppelt', () => {
    const r = neuerZufall(3);
    for (let n = 0; n < 300; n++) {
      const regel = n % 2 ? 'farbe' : 'form';
      const a = neueAufgabe(1, regel, false, r);
      const farbe = a.antworten.filter((x) => x.farbe === a.ziel.farbe);
      const form = a.antworten.filter((x) => x.form === a.ziel.form);
      expect(farbe).toHaveLength(1);
      expect(form).toHaveLength(1);
      expect(farbe[0]).not.toBe(form[0]);
      const k = new Set(a.antworten.map((x) => `${x.form}-${x.farbe}`));
      expect(k.size).toBe(4);
      const richtig = a.antworten[a.richtig];
      const falle = a.antworten[a.falle];
      if (regel === 'farbe') {
        expect(richtig.farbe).toBe(a.ziel.farbe);
        expect(falle.form).toBe(a.ziel.form);
      } else {
        expect(richtig.form).toBe(a.ziel.form);
        expect(falle.farbe).toBe(a.ziel.farbe);
      }
    }
  });

  it('Regel-Plan: Blöcke von 2–4, beide Regeln kommen vor', () => {
    for (let s = 1; s < 50; s++) {
      const p = regelPlan(neuerZufall(s));
      expect(p).toHaveLength(AUFGABEN);
      expect(p.filter((x) => x === 'farbe').length).toBeGreaterThanOrEqual(4);
      expect(p.filter((x) => x === 'form').length).toBeGreaterThanOrEqual(4);
      let lauf = 1;
      for (let i = 1; i < p.length; i++) {
        if (p[i] === p[i - 1]) lauf++;
        else {
          expect(lauf).toBeGreaterThanOrEqual(2);
          lauf = 1;
        }
        expect(lauf).toBeLessThanOrEqual(4);
      }
    }
  });

  it('richtige Antwort verteilt sich auf alle vier Felder', () => {
    const r = neuerZufall(4);
    const n = [0, 0, 0, 0];
    for (let i = 0; i < 400; i++) n[neueAufgabe(1, 'farbe', false, r).richtig]++;
    for (const x of n) expect(x).toBeGreaterThan(60);
  });

  it('Felder unter dem Punkt, Lücken zählen nicht', () => {
    for (let f = 0; f < 4; f++) expect(feldBei(feldMitte(f).x, feldMitte(f).y)).toBe(f);
    expect(feldBei(feldMitte(0).x + 50, feldMitte(0).y)).toBe(-1);
    expect(feldBei(320, 110)).toBe(-1);
  });
});

describe('Farbwort: Regeln', () => {
  it('Aufgabe erscheint nach der Pause; nach Regelwechsel gibt es mehr Zeit', () => {
    const r = neuerZufall(2);
    const z = neuerZustand(r);
    const ev: Ereignis[] = [];
    let t = 0;
    while (z.phase !== 'aufgabe') {
      ev.push(...schritt(z, DT, leer(), r));
      t += DT;
    }
    expect(t).toBeCloseTo(PAUSE, 1);
    expect(ev[0]).toMatchObject({ art: 'neu', wechsel: false, zeit: zeitFuer(1) });
    const { ev: alle } = lauf(2, 0.5);
    const neu = alle.filter((e) => e.art === 'neu') as Extract<Ereignis, { art: 'neu' }>[];
    const w = neu.findIndex((e) => e.wechsel);
    expect(w).toBeGreaterThan(0);
    expect(neu[w].zeit).toBeCloseTo(zeitFuer(w + 1) + WECHSEL_EXTRA, 5);
    expect(neu[w].regel).not.toBe(neu[w - 1].regel);
  });

  it('schnell richtig per Klick: +2; langsam per Ziffer: +1', () => {
    const r = neuerZufall(3);
    const z = neuerZustand(r);
    bisAufgabe(z, r);
    expect(schritt(z, DT, klick(z.aufgabe!.richtig), r)[0]).toMatchObject({ art: 'richtig', schnell: true });
    expect(z.punkte).toBe(2);
    bisAufgabe(z, r);
    for (let i = 0; i < 70; i++) schritt(z, DT, leer(), r);
    schritt(z, DT, ziffer(z.aufgabe!.richtig), r);
    expect(z.punkte).toBe(3);
  });

  it('Pfeile verschieben die Auswahl, Aktion wählt', () => {
    const r = neuerZufall(5);
    const z = neuerZustand(r);
    bisAufgabe(z, r);
    const ziel = z.aufgabe!.richtig;
    for (let i = 0; i < ziel; i++) schritt(z, DT, { ...leer(), richtungNeu: { x: 1, y: 0 } }, r);
    expect(z.auswahl).toBe(ziel);
    schritt(z, DT, { ...leer(), aktion: true }, r);
    expect(z.richtigAnz).toBe(1);
  });

  it('Falle und abgelaufene Zeit: 0 Punkte, als Fehler gezählt', () => {
    const r = neuerZufall(6);
    const z = neuerZustand(r);
    bisAufgabe(z, r);
    const ev = schritt(z, DT, klick(z.aufgabe!.falle), r);
    expect(ev[0]).toMatchObject({ art: 'falsch', falle: true });
    bisAufgabe(z, r);
    const ev2: Ereignis[] = [];
    for (let i = 0; i < 200 && z.phase === 'aufgabe'; i++) ev2.push(...schritt(z, DT, leer(), r));
    expect(ev2.find((e) => e.art === 'zeit')).toBeTruthy();
    expect(z.fehl).toBe(2);
    expect(z.punkte).toBe(0);
  });

  it('Klick daneben zählt nicht', () => {
    const r = neuerZufall(7);
    const z = neuerZustand(r);
    bisAufgabe(z, r);
    schritt(z, DT, { ...leer(), aktion: true, klick: true, zeiger: { x: 320, y: 110, aktiv: true } }, r);
    expect(z.phase).toBe('aufgabe');
    expect(z.fehl).toBe(0);
  });

  it('Runde: 16 Aufgaben, genau ein Ende, 10–60 s für schnelle und untätige Spieler', () => {
    const schnell = lauf(9, 0.4);
    expect(schnell.ev.filter((e) => e.art === 'ende')).toHaveLength(1);
    expect(schnell.z.richtigAnz).toBe(AUFGABEN);
    expect(schnell.t).toBeGreaterThan(10);
    const nichts = lauf(9, 99);
    expect(nichts.z.fehl).toBe(AUFGABEN);
    expect(nichts.t).toBeLessThan(60);
    expect(schritt(nichts.z, DT, klick(0), neuerZufall(1))).toEqual([]);
  });
});

describe('Farbwort: Sterne', () => {
  it('0,8 s = 3 Sterne, Falle jede 4. = 2, 1,3 s = 1, nichts = 0 (Klick und Ziffer gleich)', () => {
    for (const wie of [klick, ziffer]) {
      expect(sterneFuer(lauf(1, 0.8, { wie }).z.punkte, STERNE)).toBe(3);
      expect(sterneFuer(lauf(1, 0.8, { wie, falleJede: 4 }).z.punkte, STERNE)).toBe(2);
      expect(sterneFuer(lauf(1, 1.3, { wie }).z.punkte, STERNE)).toBe(1);
      expect(sterneFuer(lauf(1, 99, { wie }).z.punkte, STERNE)).toBe(0);
    }
  });
});
