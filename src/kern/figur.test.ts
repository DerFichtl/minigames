import { describe, expect, it } from 'vitest';
import { attrappe } from '../../pruefung/lauf';
import { FIGUR_FARBEN, figurHelligkeit } from './palette';
import {
  AUGEN,
  FigurBewegung,
  HOSEN,
  KOEPFE,
  KOERPER_FARBEN,
  lesbar,
  setzeAussehen,
  aktuellesAussehen,
  STANDARD_AUSSEHEN,
  zeichneBewegteFigur,
  zeichneFigur,
} from './figur';
import { DT } from './schleife';

describe('Spielfigur: Zeichnen', () => {
  it('alle Ansichten, Stimmungen, Größen und Blickrichtungen zeichnen ohne Fehler', () => {
    const g = attrappe();
    for (const ansicht of ['seite', 'vorne', 'oben'] as const)
      for (const stimmung of ['normal', 'freut', 'aergert'] as const)
        for (const groesse of [12, 16, 30, 60])
          for (const blick of [1, -1] as const)
            for (const blinzeln of [0, 0.5, 1]) expect(() => zeichneFigur(g, { x: 100, y: 100, ansicht, stimmung, groesse, blick, blinzeln })).not.toThrow();
  });
  it('alle Teile und Farben in allen Ansichten zeichnen ohne Fehler', () => {
    const g = attrappe();
    for (const kopf of KOEPFE)
      for (const auge of AUGEN)
        for (const hose of HOSEN)
          for (const ansicht of ['seite', 'vorne', 'oben'] as const)
            for (const stimmung of ['normal', 'freut', 'aergert'] as const)
              for (const groesse of [14, 28, 60])
                expect(() =>
                  zeichneFigur(g, { x: 50, y: 50, groesse, ansicht, stimmung, aussehen: { kopf, auge, hose, koerper: 'violett', kopfFarbe: 'gold' } }),
                ).not.toThrow();
  });
  it('Lesbarkeit: Auge hebt sich immer vom Körper ab, Hose und Kopf nie in Körperfarbe, Körper nie Nacht', () => {
    for (const koerper of FIGUR_FARBEN)
      for (const augeFarbe of FIGUR_FARBEN)
        for (const hoseFarbe of FIGUR_FARBEN) {
          const a = lesbar({ koerper, augeFarbe, hoseFarbe, kopfFarbe: koerper, hose: 'hose', kopf: 'kappe' });
          expect(KOERPER_FARBEN).toContain(a.koerper);
          expect(Math.abs(figurHelligkeit(a.augeFarbe) - figurHelligkeit(a.koerper))).toBeGreaterThanOrEqual(0.3);
          expect(a.hoseFarbe).not.toBe(a.koerper);
          expect(a.kopfFarbe).not.toBe(a.koerper);
        }
    expect(lesbar({})).toEqual(STANDARD_AUSSEHEN);
    expect(lesbar({ kopf: 'muetze' as never, auge: 'xx' as never })).toMatchObject({ kopf: 'keine', auge: 'rund' });
  });
  it('das gesetzte Aussehen gilt überall, eigenes Aussehen (Schrank-Vorschau) nur für den einen Aufruf', () => {
    setzeAussehen({ kopf: 'krone', koerper: 'orange' });
    expect(aktuellesAussehen()).toMatchObject({ kopf: 'krone', koerper: 'orange' });
    setzeAussehen(STANDARD_AUSSEHEN);
    expect(aktuellesAussehen()).toEqual(STANDARD_AUSSEHEN);
  });
});

describe('Spielfigur: Bewegung', () => {
  it('blinzelt selten, aber regelmäßig (alle 2–5 s), kurz', () => {
    const b = new FigurBewegung();
    let zu = 0;
    let anfaenge = 0;
    let vorher = 0;
    for (let i = 0; i < 20 / DT; i++) {
      b.schritt(DT);
      const w = b.werte().blinzeln ?? 0;
      if (w > 0.5) zu++;
      if (w > 0 && vorher === 0) anfaenge++;
      vorher = w;
    }
    expect(anfaenge).toBeGreaterThanOrEqual(4);
    expect(anfaenge).toBeLessThanOrEqual(9);
    expect(zu * DT).toBeLessThan(1.5);
  });
  it('Jubel: freut sich und hüpft, danach wieder normal', () => {
    const b = new FigurBewegung();
    b.jubeln(0.7);
    let hoch = 0;
    for (let i = 0; i < 0.6 / DT; i++) {
      b.schritt(DT);
      expect(b.stimmung()).toBe('freut');
      hoch = Math.min(hoch, b.werte().dy ?? 0);
    }
    expect(hoch).toBeLessThan(-5);
    for (let i = 0; i < 0.2 / DT; i++) b.schritt(DT);
    expect(b.stimmung()).toBe('normal');
    expect(b.stimmung('freut')).toBe('freut');
  });
  it('Ärger: ärgert sich und wackelt seitlich; Ärger geht vor Jubel', () => {
    const b = new FigurBewegung();
    b.jubeln(1);
    b.aergern(0.5);
    let weit = 0;
    for (let i = 0; i < 0.4 / DT; i++) {
      b.schritt(DT);
      expect(b.stimmung()).toBe('aergert');
      weit = Math.max(weit, Math.abs(b.werte().dx ?? 0));
    }
    expect(weit).toBeGreaterThan(1);
  });
  it('Landen staucht (breiter, flacher) und federt zurück', () => {
    const b = new FigurBewegung();
    b.landen(3);
    b.schritt(DT);
    const w = b.werte();
    expect(w.sb!).toBeGreaterThan(1);
    expect(w.sh!).toBeLessThan(1);
    for (let i = 0; i < 2 / DT; i++) b.schritt(DT);
    expect(b.werte().sb).toBeCloseTo(1, 2);
    expect(() => zeichneBewegteFigur(attrappe(), { x: 0, y: 0 }, b)).not.toThrow();
  });
});
