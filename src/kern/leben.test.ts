import { describe, expect, it } from 'vitest';
import { DT } from './schleife';
import { Leben, LEBEN_STANDARD, SCHONZEIT } from './leben';

describe('Leben', () => {
  it('Standard 3, verlieren senkt, ruft den Rückruf mit Ort und Rest', () => {
    const rufe: unknown[] = [];
    const l = new Leben(undefined, (x, y, rest) => rufe.push([x, y, rest]));
    expect(l.max).toBe(LEBEN_STANDARD);
    l.verlieren(10, 20);
    expect(l.anzahl).toBe(2);
    expect(rufe).toEqual([[10, 20, 2]]);
  });
  it('Schonzeit: zweiter Verlust innerhalb von 1 s wirkt nicht, danach schon', () => {
    const l = new Leben(3);
    l.verlieren();
    expect(l.geschuetzt).toBe(true);
    l.verlieren();
    expect(l.anzahl).toBe(2);
    for (let t = 0; t < SCHONZEIT + DT; t += DT) l.schritt(DT);
    expect(l.geschuetzt).toBe(false);
    l.verlieren();
    expect(l.anzahl).toBe(1);
  });
  it('nie unter 0, leer bei 0', () => {
    const l = new Leben(1);
    l.verlieren();
    expect(l.leer).toBe(true);
    for (let t = 0; t < 2; t += DT) l.schritt(DT);
    l.verlieren();
    expect(l.anzahl).toBe(0);
  });
});
