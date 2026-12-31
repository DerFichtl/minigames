import { describe, expect, it } from 'vitest';
import { attrappe } from '../../pruefung/lauf';
import { FigurBewegung, TEILE, zeichneBewegteFigur, zeichneFigur } from './figur';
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
  it('Teile: unbekannte Kennung wird ignoriert, bekannte wird gezeichnet (später nur Daten)', () => {
    const g = attrappe();
    let aufgerufen = 0;
    TEILE.kopf.test = () => {
      aufgerufen++;
    };
    zeichneFigur(g, { x: 0, y: 0, teile: { kopf: 'gibtsnicht', auge: 'keine' } });
    expect(aufgerufen).toBe(0);
    zeichneFigur(g, { x: 0, y: 0, teile: { kopf: 'test' } });
    zeichneFigur(g, { x: 0, y: 0, ansicht: 'oben', teile: { kopf: 'test' } });
    expect(aufgerufen).toBe(2);
    delete TEILE.kopf.test;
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
