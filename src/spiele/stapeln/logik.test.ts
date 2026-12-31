import { describe, expect, it } from 'vitest';
import { DT } from '../../kern/schleife';
import { sterneFuer } from '../../kern/speicher';
import {
  BLOCK_H,
  type Ereignis,
  HAKEN_X,
  HAKEN_Y,
  haken,
  kameraZiel,
  oberkante,
  TEMPO_MAX,
  neuerZustand,
  PERFEKT,
  schritt,
  STERNE,
  vorhersage,
  WAGEN_Y,
  WARTEN_MAX,
  type Zustand,
} from './logik';

/** läuft, bis der Block hängt */
function bisHaengt(z: Zustand): void {
  for (let i = 0; i < 200 && z.phase !== 'haengt'; i++) schritt(z, DT, false);
}

/** wartet, bis ein Druck jetzt zum gewünschten Abstand führt, drückt, und gibt das Ergebnis zurück */
function werfen(z: Zustand, passt: (e: Ereignis | null) => boolean): Ereignis[] {
  bisHaengt(z);
  for (let i = 0; i < 2000; i++) {
    if (passt(vorhersage(z, DT))) break;
    schritt(z, DT, false);
  }
  const alle: Ereignis[] = [...schritt(z, DT, true)];
  for (let i = 0; i < 200 && z.phase === 'faellt'; i++) alle.push(...schritt(z, DT, false));
  return alle;
}

const landet = (genau: boolean) => (e: Ereignis | null) =>
  e?.art === 'landung' && (genau ? Math.abs(e.abstand) <= PERFEKT - 1 : Math.abs(e.abstand) > PERFEKT + 4 && Math.abs(e.abstand) < 40);
const verfehlt = (e: Ereignis | null) => e?.art === 'fehlwurf';

describe('Stapeln: Regeln', () => {
  it('Treffer: Block landet auf dem Wagen, fährt mit, +1', () => {
    const z = neuerZustand(200, 1);
    const ev = werfen(z, landet(false));
    const l = ev.find((e) => e.art === 'landung')!;
    expect(l).toMatchObject({ art: 'landung', auf: 'wagen', perfekt: false, y: WAGEN_Y });
    expect(z.punkte).toBe(1);
    expect(z.stapel).toHaveLength(1);
    const dx = z.stapel[0].dx;
    for (let i = 0; i < 30; i++) schritt(z, DT, false);
    // fährt mit: Abstand zur Wagenmitte bleibt
    expect(z.stapel[0].dx).toBe(dx);
    expect(z.stapel[0].y).toBe(WAGEN_Y - BLOCK_H);
  });

  it('perfekt: Landung nahe der Mitte gibt Bonuspunkt', () => {
    const z = neuerZustand(200, 1);
    const ev = werfen(z, landet(true));
    expect(ev.find((e) => e.art === 'landung')).toMatchObject({ perfekt: true });
    expect(z.punkte).toBe(2);
    expect(z.perfekt).toBe(1);
  });

  it('Block landet auf dem Stapel', () => {
    const z = neuerZustand(200, 1);
    werfen(z, landet(true));
    const ev = werfen(z, landet(true));
    expect(ev.find((e) => e.art === 'landung')).toMatchObject({ auf: 'block', y: WAGEN_Y - BLOCK_H });
    expect(z.stapel[1].y).toBe(WAGEN_Y - 2 * BLOCK_H);
    expect(z.punkte).toBe(4);
  });

  it('Fehlwurf: daneben zählt als verloren, keine Punkte', () => {
    const z = neuerZustand(200, 1);
    const ev = werfen(z, verfehlt);
    expect(ev.some((e) => e.art === 'fehlwurf')).toBe(true);
    expect(z.punkte).toBe(0);
    expect(z.fehl).toBe(1);
    expect(z.geworfen).toBe(1);
    expect(z.stapel).toHaveLength(0);
  });

  it('Fehlwurf über die Kante: Mitte nicht über der Auflage', () => {
    const z = neuerZustand(200, 1);
    const ev = werfen(z, (e) => e?.art === 'fehlwurf' && e.grund === 'kante');
    expect(ev.find((e) => e.art === 'fehlwurf')).toMatchObject({ grund: 'kante' });
  });

  it('Tempo steigt mit jedem Wurf', () => {
    const z = neuerZustand(200, 1);
    const t0 = z.tempo;
    werfen(z, landet(false));
    const t1 = z.tempo;
    werfen(z, verfehlt);
    expect(t1).toBeGreaterThan(t0);
    expect(z.tempo).toBeGreaterThan(t1);
  });

  it('Block fällt nach der Wartezeit von selbst', () => {
    const z = neuerZustand(200, 1);
    bisHaengt(z);
    let selbst = false;
    for (let i = 0; i < (WARTEN_MAX + 0.1) / DT; i++) {
      if (schritt(z, DT, false).some((e) => e.art === 'abwurf' && e.selbst)) selbst = true;
    }
    expect(selbst).toBe(true);
  });

  it('endlos: 30 Blöcke, der Kran fährt mit dem Stapel nach oben, Tempo hat eine Obergrenze', () => {
    const z = neuerZustand(300, -1);
    for (let i = 0; i < 30; i++) werfen(z, landet(i % 2 === 0));
    expect(z.gelandet).toBe(30);
    // nicht jeder Block landet oben auf dem Turm (auch neben ihm auf dem Wagen), aber er wächst deutlich
    expect(oberkante(z)).toBeLessThanOrEqual(WAGEN_Y - 10 * BLOCK_H);
    expect(haken(z)).toBe(oberkante(z) - (WAGEN_Y - HAKEN_Y));
    expect(kameraZiel(z)).toBe(WAGEN_Y - oberkante(z));
    expect(z.tempo).toBeLessThanOrEqual(TEMPO_MAX);
    // nächster Block fällt vom mitgefahrenen Haken
    bisHaengt(z);
    schritt(z, DT, true);
    expect(z.fall!.y).toBeLessThan(0);
  });

  it('hoher Stapel: daneben zerplatzt am unteren Bildrand (nicht erst am fernen Boden)', () => {
    const z = neuerZustand(300, -1);
    for (let i = 0; i < 20; i++) werfen(z, landet(true));
    const ev = werfen(z, verfehlt).find((e) => e.art === 'fehlwurf') as Extract<Ereignis, { art: 'fehlwurf' }>;
    expect(ev).toBeTruthy();
    expect(ev.y - haken(z)).toBeLessThanOrEqual(281);
  });

  it('Block hängt immer über der Mitte', () => {
    const z = neuerZustand(100, 1);
    bisHaengt(z);
    schritt(z, DT, true);
    expect(z.fall?.x).toBe(HAKEN_X);
  });
});

describe('Stapeln: Sterne', () => {
  it('Schwellen 5 / 20 / 45', () => {
    expect(STERNE).toEqual([5, 20, 45]);
    expect(sterneFuer(4, STERNE)).toBe(0);
    expect(sterneFuer(5, STERNE)).toBe(1);
  });
  it('guter Spieler (jede 2. perfekt) hat nach 30 Blöcken 3 Sterne', () => {
    const z = neuerZustand(250, 1);
    for (let i = 0; i < 30; i++) werfen(z, landet(i % 2 === 0));
    expect(z.punkte).toBe(45);
    expect(sterneFuer(z.punkte, STERNE)).toBe(3);
  });
});
