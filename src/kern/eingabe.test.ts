import { describe, expect, it } from 'vitest';
import { einpassen, fensterZuBuehne } from './buehne';
import { EingabeSammler, tasteZuBefehl } from './eingabe';
import { faelligeSchritte } from './schleife';

describe('Tasten-Abbildung (Konzept 6)', () => {
  it('Aktion = Leertaste und Enter', () => {
    for (const c of ['Space', 'Enter', 'NumpadEnter']) expect(tasteZuBefehl(c)).toEqual({ art: 'aktion' });
  });
  it('Richtung = Pfeile und WASD', () => {
    expect(tasteZuBefehl('ArrowLeft')).toEqual({ art: 'richtung', x: -1, y: 0 });
    expect(tasteZuBefehl('KeyA')).toEqual({ art: 'richtung', x: -1, y: 0 });
    expect(tasteZuBefehl('ArrowRight')).toEqual({ art: 'richtung', x: 1, y: 0 });
    expect(tasteZuBefehl('KeyD')).toEqual({ art: 'richtung', x: 1, y: 0 });
    expect(tasteZuBefehl('ArrowUp')).toEqual({ art: 'richtung', x: 0, y: -1 });
    expect(tasteZuBefehl('KeyW')).toEqual({ art: 'richtung', x: 0, y: -1 });
    expect(tasteZuBefehl('ArrowDown')).toEqual({ art: 'richtung', x: 0, y: 1 });
    expect(tasteZuBefehl('KeyS')).toEqual({ art: 'richtung', x: 0, y: 1 });
  });
  it('Pause = P und Esc, stumm = M, sonst nichts', () => {
    expect(tasteZuBefehl('KeyP')).toEqual({ art: 'pause' });
    expect(tasteZuBefehl('Escape')).toEqual({ art: 'pause' });
    expect(tasteZuBefehl('KeyM')).toEqual({ art: 'stumm' });
    expect(tasteZuBefehl('KeyQ')).toBeNull();
  });
});

describe('Zifferntasten (3×3-Felder)', () => {
  it('oben: Taste = Feld, Ziffernblock nach Lage (7 = links oben)', () => {
    for (let n = 1; n <= 9; n++) expect(tasteZuBefehl(`Digit${n}`)).toEqual({ art: 'ziffer', feld: n });
    const block = [7, 8, 9, 4, 5, 6, 1, 2, 3];
    block.forEach((taste, i) => expect(tasteZuBefehl(`Numpad${taste}`)).toEqual({ art: 'ziffer', feld: i + 1 }));
    expect(tasteZuBefehl('Digit0')).toBeNull();
  });
  it('Ziffer zählt genau einen Schritt', () => {
    const s = new EingabeSammler();
    s.taste('Digit4', true);
    s.taste('Digit4', false);
    expect(s.lesen().ziffer).toBe(4);
    expect(s.lesen().ziffer).toBe(0);
  });
});

describe('Eingabe-Sammler', () => {
  it('Druck zählt genau einen Schritt, auch wenn vor dem Schritt losgelassen', () => {
    const s = new EingabeSammler();
    s.taste('Space', true);
    s.taste('Space', false);
    expect(s.lesen().aktion).toBe(true);
    expect(s.lesen().aktion).toBe(false);
  });
  it('Tasten-Wiederholung löst keine neue Aktion aus, Halten bleibt', () => {
    const s = new EingabeSammler();
    s.taste('Enter', true);
    s.lesen();
    s.taste('Enter', true, true);
    const e = s.lesen();
    expect(e.aktion).toBe(false);
    expect(e.aktionGehalten).toBe(true);
  });
  it('Klick ist Aktion mit Ort', () => {
    const s = new EingabeSammler();
    s.zeigerRunter(100, 50);
    const e = s.lesen();
    expect(e.aktion && e.klick).toBe(true);
    expect(e.zeiger).toEqual({ x: 100, y: 50, aktiv: true });
    expect(s.lesen().klick).toBe(false);
  });
  it('Richtung aus gehaltenen Tasten, Gegenrichtungen heben sich auf', () => {
    const s = new EingabeSammler();
    s.taste('ArrowLeft', true);
    expect(s.lesen().richtung).toEqual({ x: -1, y: 0 });
    s.taste('KeyD', true);
    expect(s.lesen().richtung).toEqual({ x: 0, y: 0 });
    s.taste('ArrowLeft', false);
    s.taste('KeyW', true);
    expect(s.lesen().richtung).toEqual({ x: 1, y: -1 });
  });
  it('Fokus weg: alles losgelassen', () => {
    const s = new EingabeSammler();
    s.taste('ArrowLeft', true);
    s.loslassen();
    expect(s.lesen().richtung).toEqual({ x: 0, y: 0 });
  });
  it('Pause und Stumm werden gemeldet', () => {
    const s = new EingabeSammler();
    s.taste('Escape', true);
    s.taste('KeyM', true);
    expect(s.pauseGedrueckt && s.stummGedrueckt).toBe(true);
  });
});

describe('Bühne und Schleife', () => {
  it('Einpassen mit Rand, Seitenverhältnis bleibt', () => {
    expect(einpassen(1280, 720)).toEqual({ massstab: 2, x: 0, y: 0 });
    expect(einpassen(1000, 360)).toEqual({ massstab: 1, x: 180, y: 0 });
    expect(einpassen(640, 720)).toEqual({ massstab: 1, x: 0, y: 180 });
  });
  it('Zeiger: Fenster → Bühne', () => {
    const a = einpassen(1000, 360);
    expect(fensterZuBuehne(180, 0, a)).toEqual({ x: 0, y: 0 });
    expect(fensterZuBuehne(500, 180, a)).toEqual({ x: 320, y: 180 });
    const b = einpassen(1280, 720);
    expect(fensterZuBuehne(640, 360, b)).toEqual({ x: 320, y: 180 });
  });
  it('feste 60 Schritte pro Sekunde, höchstens 8 aufholen', () => {
    const u = { rest: 0 };
    let n = 0;
    for (let i = 0; i < 100; i++) n += faelligeSchritte(u, 1 / 100);
    expect(n).toBe(60);
    expect(faelligeSchritte({ rest: 0 }, 5)).toBe(8);
  });
});
