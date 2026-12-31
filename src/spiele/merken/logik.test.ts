import { describe, expect, it } from 'vitest';
import { DT } from '../../kern/schleife';
import { sterneFuer } from '../../kern/speicher';
import { neuerZufall } from '../../kern/zufall';
import { ENDE_PAUSE, Leben } from '../../kern/leben';
import {
  type Ein,
  type Ereignis,
  feldBei,
  feldMitte,
  leer,
  neueFolge,
  neuerZustand,
  schritt,
  takt,
  STERNE,
  WARTE_MAX,
  type Zustand,
} from './logik';

const klick = (f: number): Ein => {
  const m = feldMitte(f);
  return { ...leer(), aktion: true, klick: true, zeiger: { ...m, aktiv: true } };
};
const ziffer = (f: number): Ein => ({ ...leer(), ziffer: f + 1 });

function bisEingabe(z: Zustand, r = neuerZufall(1)): Ereignis[] {
  const ev: Ereignis[] = [];
  for (let i = 0; i < 1000 && z.phase !== 'eingabe'; i++) ev.push(...schritt(z, DT, leer(), r));
  return ev;
}

/**
 * Spieler mit fester Reaktionszeit, der die Folge kennt, mit 3 Leben wie in der Hülle (Ende 0,8 s nach dem letzten).
 * `fehlerBei(nr)` = bei dieser Folge einmal falsch tippen. `bisLaenge` = ab dieser Länge tippt er falsch.
 */
export function lauf(
  seed: number,
  reaktion: number,
  o: { wie?: (f: number) => Ein; bisLaenge?: number; fehlerBei?: number[]; grenze?: number } = {},
): { z: Zustand; ev: Ereignis[]; t: number; leben: Leben; fertig: boolean } {
  const wie = o.wie ?? klick;
  const r = neuerZufall(seed);
  const z = neuerZustand();
  const leben = new Leben();
  const ev: Ereignis[] = [];
  const schonFalsch = new Set<number>();
  let t = 0;
  let endeIn = -1;
  while (t < (o.grenze ?? 300)) {
    let e = leer();
    if (endeIn < 0 && z.phase === 'eingabe' && z.phaseZeit >= reaktion) {
      const richtig = z.folge[z.pos];
      const vergisst = o.bisLaenge !== undefined && z.folge.length >= o.bisLaenge;
      const einmal = o.fehlerBei?.includes(z.nr) && !schonFalsch.has(z.nr);
      if (einmal) schonFalsch.add(z.nr);
      e = wie(vergisst || einmal ? (richtig + 1) % 9 : richtig);
    }
    const neu = schritt(z, DT, e, r);
    for (const x of neu) if (x.art === 'falsch') leben.verlieren();
    ev.push(...neu);
    leben.schritt(DT);
    t += DT;
    if (leben.leer && endeIn < 0) endeIn = ENDE_PAUSE;
    if (endeIn >= 0 && (endeIn -= DT) <= 0) return { z, ev, t, leben, fertig: true };
  }
  return { z, ev, t, leben, fertig: false };
}

describe('Merken: Felder und Folgen', () => {
  it('Feld unter dem Punkt, Lücken zählen nicht', () => {
    for (let f = 0; f < 9; f++) expect(feldBei(feldMitte(f).x, feldMitte(f).y)).toBe(f);
    expect(feldBei(270, 100)).toBe(-1);
  });
  it('Folge: richtige Länge, alle 9 Felder möglich (auch das 9.), nie zweimal dasselbe direkt hintereinander', () => {
    const r = neuerZufall(3);
    const gesehen = new Set<number>();
    for (let n = 0; n < 200; n++) {
      const f = neueFolge(6, r);
      expect(f).toHaveLength(6);
      for (let i = 0; i < f.length; i++) {
        gesehen.add(f[i]);
        if (i) expect(f[i]).not.toBe(f[i - 1]);
      }
    }
    expect([...gesehen].sort()).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8]);
  });
});

describe('Merken: Regeln', () => {
  it('Vorspielen: jedes Feld der Folge leuchtet einmal, in der richtigen Reihenfolge', () => {
    const z = neuerZustand();
    const ev = bisEingabe(z);
    const gezeigt = ev.filter((e) => e.art === 'zeigen').map((e) => (e as { feld: number }).feld);
    expect(gezeigt).toEqual(z.folge);
    expect(z.folge).toHaveLength(3);
    expect(ev.at(-1)).toEqual({ art: 'bereit' });
  });

  it('Eingaben beim Vorspielen zählen nicht', () => {
    const r = neuerZufall(2);
    const z = neuerZustand();
    for (let i = 0; i < 60; i++) schritt(z, DT, ziffer(0), r);
    expect(z.pos).toBe(0);
    expect(z.fehl).toBe(0);
  });

  it('Folge richtig per Ziffer: Punkte = Länge, nächste Folge ist um 1 länger', () => {
    const r = neuerZufall(4);
    const z = neuerZustand();
    bisEingabe(z, r);
    const ev: Ereignis[] = [];
    for (const f of [...z.folge]) ev.push(...schritt(z, DT, ziffer(f), r));
    expect(ev.filter((e) => e.art === 'tipp')).toHaveLength(3);
    expect(ev.at(-1)).toEqual({ art: 'folge', laenge: 3, punkte: 3 });
    expect(z.punkte).toBe(3);
    bisEingabe(z, r);
    expect(z.folge).toHaveLength(4);
  });

  it('Pfeile verschieben den Rahmen, Aktion wählt', () => {
    const r = neuerZufall(5);
    const z = neuerZustand();
    bisEingabe(z, r);
    const ziel = z.folge[0];
    const dx = (ziel % 3) - (z.auswahl % 3);
    const dy = Math.floor(ziel / 3) - Math.floor(z.auswahl / 3);
    if (dx || dy) schritt(z, DT, { ...leer(), richtungNeu: { x: Math.sign(dx), y: Math.sign(dy) } }, r);
    expect(z.auswahl).toBe(ziel);
    schritt(z, DT, { ...leer(), aktion: true }, r);
    expect(z.pos).toBe(1);
  });

  it('Fehler meldet „falsch“ und spielt dieselbe Folge noch einmal vor', () => {
    const r = neuerZufall(6);
    const z = neuerZustand();
    bisEingabe(z, r);
    const folge = [...z.folge];
    const ev = schritt(z, DT, klick((folge[0] + 1) % 9), r);
    expect(ev[0]).toMatchObject({ art: 'falsch', richtig: folge[0] });
    const nach = bisEingabe(z, r);
    expect(z.folge).toEqual(folge);
    expect(nach.filter((e) => e.art === 'zeigen')).toHaveLength(3);
  });

  it('zu lange warten ist ein Fehler; untätig sind die 3 Leben nach 10–30 s weg', () => {
    const { ev, t, fertig, z } = lauf(7, 99);
    expect(fertig).toBe(true);
    expect(ev.filter((e) => e.art === 'falsch')).toHaveLength(3);
    expect(t).toBeGreaterThan(3 * WARTE_MAX);
    expect(t).toBeLessThan(30);
    expect(z.punkte).toBe(0);
  });

  it('Klick in die Lücke zählt nicht', () => {
    const r = neuerZufall(8);
    const z = neuerZustand();
    bisEingabe(z, r);
    schritt(z, DT, { ...leer(), aktion: true, klick: true, zeiger: { x: 270, y: 100, aktiv: true } }, r);
    expect(z.fehl).toBe(0);
    expect(z.pos).toBe(0);
  });

  it('endlos: perfekter Spieler kommt immer weiter, Folgen werden länger und schneller vorgespielt', () => {
    const { z, fertig } = lauf(9, 0.4, { grenze: 120 });
    expect(fertig).toBe(false);
    expect(z.folge.length).toBeGreaterThanOrEqual(12);
    expect(takt(12).an).toBeLessThan(takt(3).an);
    expect(takt(40).an).toBeGreaterThan(0.2);
  });
});

describe('Merken: Sterne', () => {
  it('vergisst ab Länge 10 = 3 Sterne nach 60–90 s, ab 8 = 2, ab 5 = 1, ab 3 = 0; Klick und Ziffer gleich', () => {
    for (const wie of [klick, ziffer]) {
      const gut = lauf(1, 0.5, { wie, bisLaenge: 10 });
      expect(sterneFuer(gut.z.punkte, STERNE)).toBe(3);
      expect(gut.t).toBeGreaterThan(60);
      expect(gut.t).toBeLessThan(95);
      expect(sterneFuer(lauf(1, 0.5, { wie, bisLaenge: 8 }).z.punkte, STERNE)).toBe(2);
      expect(sterneFuer(lauf(1, 0.5, { wie, bisLaenge: 5 }).z.punkte, STERNE)).toBe(1);
      expect(sterneFuer(lauf(1, 0.5, { wie, bisLaenge: 3 }).z.punkte, STERNE)).toBe(0);
    }
  });
  it('zwei Ausrutscher kosten ein Leben je, Folgen danach gehen weiter', () => {
    const { leben, z } = lauf(2, 0.3, { fehlerBei: [2, 5], grenze: 80 });
    expect(leben.anzahl).toBe(1);
    expect(z.geschafft).toBeGreaterThanOrEqual(8);
  });
});
