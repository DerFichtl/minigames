import { describe, expect, it } from 'vitest';
import { neuerStand, type Stand } from '../kern/speicher';
import { alleSterne, anziehen, besitzt, FARB_PREIS, kaufen, preisVon, TEILE } from './katalog';

const mit = (muenzen: number): Stand => ({ ...neuerStand(), muenzen });

describe('Schrank-Katalog', () => {
  it('Preise: Teile 3–8, Farben je 2, Standardteile gratis', () => {
    for (const t of TEILE) expect(t.preis === 0 || (t.preis >= 3 && t.preis <= 8)).toBe(true);
    expect(preisVon('farbe:violett')).toBe(FARB_PREIS);
    expect(FARB_PREIS).toBe(2);
    expect(preisVon('farbe:cyan')).toBe(0);
    expect(preisVon('quatsch')).toBe(Infinity);
    const s = neuerStand();
    expect(besitzt(s, 'kopf:keine')).toBe(true);
    expect(besitzt(s, 'auge:rund')).toBe(true);
    expect(besitzt(s, 'kopf:kappe')).toBe(false);
  });

  it('kaufen zieht Münzen ab, merkt den Kauf und verändert den alten Stand nicht', () => {
    const alt = mit(10);
    const r = kaufen(alt, 'kopf:kappe', ['a']);
    expect(r.ergebnis).toBe('gekauft');
    expect(r.stand.muenzen).toBe(7);
    expect(r.stand.figur.gekauft).toEqual(['kopf:kappe']);
    expect(alt.muenzen).toBe(10);
    expect(alt.figur.gekauft).toEqual([]);
    expect(kaufen(r.stand, 'kopf:kappe', ['a']).ergebnis).toBe('besitzt');
    expect(kaufen(mit(2), 'kopf:kappe', ['a']).ergebnis).toBe('zuWenigMuenzen');
    expect(kaufen(mit(2), 'farbe:pink', ['a']).stand.muenzen).toBe(0);
    expect(kaufen(mit(5), 'gibtsnicht', ['a']).ergebnis).toBe('unbekannt');
  });

  it('Krone nur mit 3 Sternen in allen Spielen', () => {
    const s = mit(20);
    expect(kaufen(s, 'kopf:krone', ['a', 'b']).ergebnis).toBe('gesperrt');
    s.spiele.a = { best: 1, sterne: 3, runden: 1 };
    expect(alleSterne(s, ['a', 'b'])).toBe(false);
    s.spiele.b = { best: 1, sterne: 3, runden: 1 };
    expect(alleSterne(s, ['a', 'b'])).toBe(true);
    expect(kaufen(s, 'kopf:krone', ['a', 'b']).stand.muenzen).toBe(12);
  });

  it('anziehen hält die Figur lesbar', () => {
    const s = anziehen(neuerStand(), { kopf: 'kappe', kopfFarbe: 'gold' });
    expect(s.figur.angezogen.kopf).toBe('kappe');
    expect(s.figur.angezogen.kopfFarbe).toBe('gold');
    // Auge in Körperfarbe geht nicht: wird dunkel bzw. hell
    const t = anziehen(neuerStand(), { augeFarbe: 'cyan' });
    expect(t.figur.angezogen.augeFarbe).not.toBe('cyan');
  });
});
