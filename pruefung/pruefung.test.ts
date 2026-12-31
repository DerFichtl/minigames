import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { SPIELE } from '../src/spiele';
import { bildPruefen, farbeErlaubt } from './bild';
import { codeRegeln } from './code';
import { laufPruefen, zufallsLauf } from './lauf';
import { stapeln } from '../src/spiele/stapeln';

const wurzel = join(__dirname, '..');

describe('Prüfwerkzeug', () => {
  it('Teil 1: Code-Regeln ohne Befund', () => {
    expect(codeRegeln(wurzel, SPIELE)).toEqual([]);
  });
  it('Teil 1 erkennt Verstöße', () => {
    const schlecht = { ...stapeln, regel: 'Zwei Sätze. Hier', sterne: [3, 2, 1] as [number, number, number] };
    const b = codeRegeln(wurzel, [schlecht]);
    expect(b.map((x) => x.text).join()).toMatch(/Satz/);
    expect(b.map((x) => x.text).join()).toMatch(/Sterne/);
  });
  it('Teil 2: Zufalls-Spieler kommt bei jedem Spiel ans Ende', () => {
    const r = laufPruefen(SPIELE, 10);
    expect(r.befunde).toEqual([]);
  });
  it('Teil 2: Lauf ist bei gleichem Startwert gleich', () => {
    expect(zufallsLauf(stapeln, 5)).toEqual(zufallsLauf(stapeln, 5));
  });
  it('Teil 3: Palettenfarben und Mischungen erlaubt, fremde nicht', () => {
    expect(farbeErlaubt(0x0e, 0x10, 0x20)).toBe(true); // nacht
    expect(farbeErlaubt(0x3f, 0xe0, 0xff)).toBe(true); // spieler
    // Hälfte nacht/hell
    expect(farbeErlaubt(Math.round((0x0e + 0xf2) / 2), Math.round((0x10 + 0xf4) / 2), Math.round((0x20 + 0xff) / 2))).toBe(true);
    expect(farbeErlaubt(255, 0, 0)).toBe(false);
    expect(farbeErlaubt(0, 128, 0)).toBe(false);
    const r = bildPruefen([255, 0, 0, 255, 0x0e, 0x10, 0x20, 255], 2);
    expect(r.falsch).toBe(1);
    expect(r.beispiele[0].farbe).toBe('#ff0000');
  });
  it('Teil 3: Dreier-Mischung nur als einzelnes Kantenpixel', () => {
    // Mittelwert aus gold, gut und nacht: keine Zweier-Mischung, aber Dreier-Mischung
    const m = [0, 1, 2].map((k) => Math.round(([0xff, 0xd2, 0x3f][k] + [0x4b, 0xff, 0x9a][k] + [0x0e, 0x10, 0x20][k]) / 3));
    expect(farbeErlaubt(m[0], m[1], m[2])).toBe(false);
    const n = [0x0e, 0x10, 0x20, 255];
    const x = [...m, 255];
    // 2 × 2 Bild: ein Kantenpixel → erlaubt
    expect(bildPruefen([...x, ...n, ...n, ...n], 2)).toMatchObject({ falsch: 0, kanten: 1 });
    // 2 × 2 Fläche → Befund
    expect(bildPruefen([...x, ...x, ...x, ...x], 2).falsch).toBe(4);
  });
});

describe('Figur: Augen', () => {
  it('Augen liegen in allen Größen innerhalb des Körpers und sind mindestens 4 px groß', async () => {
    const { figurPruefen } = await import('./figur');
    expect(figurPruefen()).toEqual([]);
  });
  it('erkennt zu große Augen bei kleiner Figur (alte Maße)', async () => {
    const { figurPruefen } = await import('./figur');
    // Größe 6: selbst Mindest-Augen passen nicht mehr hinein → Befund
    expect(figurPruefen([6]).length).toBeGreaterThan(0);
  });
  it('im Code wird die Figur nie kleiner als die Mindestgröße gezeichnet', async () => {
    const { figurGroessenImCode } = await import('./figur');
    expect(figurGroessenImCode(wurzel)).toEqual([]);
  });
});

describe('Hintergrund', () => {
  it('kein Raster: ohne Vignette genau eine Fläche in „nacht“', async () => {
    const { hintergrund } = await import('../src/kern/effekte');
    const aufrufe: string[] = [];
    const g = new Proxy({} as Record<string, unknown>, {
      get: (t, k) => (k in t ? t[k as string] : (..._a: unknown[]) => aufrufe.push(String(k))),
      set: (t, k, v) => ((t[k as string] = v), true),
    }) as unknown as CanvasRenderingContext2D;
    hintergrund(g, false);
    expect(aufrufe).toEqual(['fillRect']);
  });
});
