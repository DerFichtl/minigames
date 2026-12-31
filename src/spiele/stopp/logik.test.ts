import { describe, expect, it } from 'vitest';
import { DT } from '../../kern/schleife';
import { sterneFuer } from '../../kern/speicher';
import { neuerZufall } from '../../kern/zufall';
import {
  BLOECKE,
  bewerten,
  DURCHGAENGE,
  type Ereignis,
  naechster,
  neuerZustand,
  OBEN,
  PERFEKT,
  schritt,
  SPALTEN,
  STERNE,
  TREFFER,
  UNTEN,
  vorhersage,
  ZEIT_DURCHGANG,
  ZONE_Y,
  type Zustand,
} from './logik';

const zufall = neuerZufall(3);
const s = (z: Zustand, aktion = false) => schritt(z, DT, aktion, zufall);

function bisFaehrt(z: Zustand): void {
  for (let i = 0; i < 300 && z.phase !== 'faehrt'; i++) s(z);
}

/** wartet, bis ein Druck jetzt den nächsten Block an der gewünschten Stelle anhält, und drückt */
function stoppen(z: Zustand, passt: (abstand: number) => boolean): Ereignis[] {
  bisFaehrt(z);
  for (let i = 0; i < 2000; i++) {
    const v = vorhersage(z, DT);
    if (v && passt(v.abstand)) break;
    s(z);
  }
  return s(z, true);
}
const perfekt = (a: number) => Math.abs(a) <= PERFEKT - 1;
const treffer = (a: number) => Math.abs(a) > PERFEKT + 2 && Math.abs(a) <= TREFFER - 1;
const daneben = (a: number) => Math.abs(a) > TREFFER + 10;

describe('Stopp!: Regeln', () => {
  it('Bewertung nach Abstand zur Zonenmitte', () => {
    expect(bewerten(ZONE_Y).ergebnis).toBe('perfekt');
    expect(bewerten(ZONE_Y + PERFEKT).ergebnis).toBe('perfekt');
    expect(bewerten(ZONE_Y - PERFEKT - 1).ergebnis).toBe('treffer');
    expect(bewerten(ZONE_Y + TREFFER).ergebnis).toBe('treffer');
    expect(bewerten(ZONE_Y + TREFFER + 1).ergebnis).toBe('daneben');
  });

  it('Blöcke starten nie in der Zone und pendeln zwischen oben und unten', () => {
    for (let n = 1; n < 30; n++) {
      const z = neuerZustand(neuerZufall(n));
      for (const b of z.bloecke) expect(Math.abs(b.y - ZONE_Y)).toBeGreaterThan(TREFFER + 20);
    }
    const z = neuerZustand(neuerZufall(1));
    bisFaehrt(z);
    for (let i = 0; i < 300; i++) {
      s(z);
      for (const b of z.bloecke) {
        expect(b.y).toBeGreaterThanOrEqual(OBEN);
        expect(b.y).toBeLessThanOrEqual(UNTEN);
      }
    }
  });

  it('jede Spalte fährt schneller als die links davon', () => {
    const z = neuerZustand(zufall);
    expect(z.bloecke[1].tempo).toBeGreaterThan(z.bloecke[0].tempo);
    expect(z.bloecke[2].tempo).toBeGreaterThan(z.bloecke[1].tempo);
  });

  it('Aktion hält die Blöcke von links nach rechts an', () => {
    const z = neuerZustand(zufall);
    expect(naechster(z)).toBe(-1); // erscheint noch
    const a = stoppen(z, treffer).find((e) => e.art === 'stopp')!;
    expect(a).toMatchObject({ spalte: 0, x: SPALTEN[0], ergebnis: 'treffer' });
    expect(naechster(z)).toBe(1);
    const y = z.bloecke[0].y;
    for (let i = 0; i < 30; i++) s(z);
    expect(z.bloecke[0].y).toBe(y); // bleibt stehen
    expect(z.punkte).toBe(1);
  });

  it('perfekt gibt 2 Punkte, daneben 0', () => {
    const z = neuerZustand(zufall);
    expect(stoppen(z, perfekt).find((e) => e.art === 'stopp')).toMatchObject({ ergebnis: 'perfekt' });
    expect(z.punkte).toBe(2);
    expect(stoppen(z, daneben).find((e) => e.art === 'stopp')).toMatchObject({ ergebnis: 'daneben' });
    expect(z.punkte).toBe(2);
    expect(z.fehl).toBe(1);
  });

  it('Doppeldruck hält nicht zwei Blöcke an', () => {
    const z = neuerZustand(zufall);
    bisFaehrt(z);
    s(z, true);
    s(z, true);
    expect(z.gestoppt).toBe(1);
  });

  it('Zeit abgelaufen: was noch fährt, ist verfehlt', () => {
    const z = neuerZustand(zufall);
    stoppen(z, treffer);
    let ev: Ereignis[] = [];
    for (let i = 0; i < (ZEIT_DURCHGANG + 0.1) / DT && !ev.length; i++) ev = s(z).filter((e) => e.art === 'zeit');
    expect(ev[0]).toEqual({ art: 'zeit', spalten: [1, 2] });
    expect(z.fehl).toBe(2);
    expect(z.gestoppt).toBe(3);
    expect(z.phase).toBe('abraeumen');
  });

  it('jeder Durchgang ist schneller', () => {
    const z = neuerZustand(zufall);
    const t0 = z.bloecke[0].tempo;
    for (let i = 0; i < 3; i++) stoppen(z, treffer);
    bisFaehrt(z);
    expect(z.durchgang).toBe(1);
    expect(z.bloecke[0].tempo).toBeGreaterThan(t0);
    expect(z.bloecke.every((b) => b.ergebnis === null)).toBe(true);
  });

  it(`Rundenende nach ${DURCHGAENGE} Durchgängen, danach passiert nichts mehr`, () => {
    const z = neuerZustand(zufall);
    const alle: Ereignis[] = [];
    for (let i = 0; i < BLOECKE; i++) alle.push(...stoppen(z, i % 4 === 0 ? daneben : treffer));
    for (let i = 0; i < 120; i++) alle.push(...s(z));
    const ende = alle.filter((e) => e.art === 'ende');
    expect(ende).toEqual([{ art: 'ende', punkte: z.punkte }]);
    expect(z.phase).toBe('fertig');
    expect(z.gestoppt).toBe(BLOECKE);
    expect(z.treffer + z.fehl).toBe(BLOECKE);
    expect(s(z, true)).toEqual([]);
  });
});

describe('Stopp!: Sterne', () => {
  it('Schwellen 8 / 15 / 21', () => {
    expect(STERNE).toEqual([8, 15, 21]);
    expect(sterneFuer(7, STERNE)).toBe(0);
    // alle getroffen, keiner perfekt = 2 Sterne
    expect(sterneFuer(BLOECKE, STERNE)).toBe(2);
  });
  it('perfekte Runde = 30 Punkte = 3 Sterne', () => {
    const z = neuerZustand(zufall);
    for (let i = 0; i < BLOECKE; i++) stoppen(z, perfekt);
    expect(z.punkte).toBe(30);
    expect(sterneFuer(z.punkte, STERNE)).toBe(3);
  });
});
