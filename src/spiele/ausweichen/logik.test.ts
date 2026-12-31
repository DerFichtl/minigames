import { describe, expect, it } from 'vitest';
import { DT } from '../../kern/schleife';
import { sterneFuer } from '../../kern/speicher';
import { neuerZufall } from '../../kern/zufall';
import {
  DAUER,
  type Ein,
  type Ereignis,
  leer,
  neuerZustand,
  schritt,
  SPIELER,
  SPIELER_Y,
  SPUREN,
  spurBei,
  STEIN,
  STERNE,
  type Zustand,
} from './logik';

/** Spieler: weicht aus, wenn ein Stein in seiner Spur näher als `sicht` px über ihm ist; `fehler` = Anteil verpasster Reaktionen */
export function lauf(seed: number, sicht = 160, fehler = 0): { z: Zustand; ev: Ereignis[]; t: number } {
  const r = neuerZufall(seed);
  const rs = neuerZufall(seed + 99);
  const z = neuerZustand();
  const ev: Ereignis[] = [];
  let t = 0;
  let schlaf = 0;
  while (z.phase === 'spiel') {
    const e = leer();
    schlaf = Math.max(0, schlaf - DT);
    const gefahr = (s: number) =>
      z.steine.some((st) => st.spur === s && !st.gezaehlt && st.y + STEIN / 2 > SPIELER_Y - sicht && st.y - STEIN / 2 < SPIELER_Y + SPIELER);
    if (schlaf <= 0 && gefahr(z.spur)) {
      if (rs.chance(fehler)) schlaf = 0.5;
      else {
        const frei = [0, 1, 2].filter((s) => !gefahr(s)).sort((a, b) => Math.abs(a - z.spur) - Math.abs(b - z.spur));
        const akut = (sp: number) =>
          z.steine.some((st) => st.spur === sp && !st.gezaehlt && st.y + STEIN / 2 > SPIELER_Y - 10 && st.y - STEIN / 2 < SPIELER_Y + SPIELER);
        // nicht durch eine Spur laufen, in der gerade ein Stein auf Höhe des Spielers ist
        if (frei.length && !akut(z.spur + Math.sign(frei[0] - z.spur))) e.richtungNeu = { x: Math.sign(frei[0] - z.spur), y: 0 };
      }
    }
    ev.push(...schritt(z, DT, e, r));
    t += DT;
  }
  return { z, ev, t };
}

const klick = (x: number): Ein => ({ ...leer(), aktion: true, klick: true, zeiger: { x, y: 200, aktiv: true } });

describe('Ausweichen: Regeln', () => {
  it('Links/Rechts wechselt die Spur, bleibt in 0–2', () => {
    const r = neuerZufall(1);
    const z = neuerZustand();
    expect(z.spur).toBe(1);
    schritt(z, DT, { ...leer(), richtungNeu: { x: -1, y: 0 } }, r);
    expect(z.spur).toBe(0);
    schritt(z, DT, { ...leer(), richtungNeu: { x: -1, y: 0 } }, r);
    expect(z.spur).toBe(0);
  });
  it('Klick auf eine Spur springt dorthin, Klick daneben nicht', () => {
    const r = neuerZufall(2);
    const z = neuerZustand();
    schritt(z, DT, klick(SPUREN[2]), r);
    expect(z.spur).toBe(2);
    schritt(z, DT, klick(40), r);
    expect(z.spur).toBe(2);
    expect(spurBei(600)).toBe(-1);
  });
  it('Stein in der eigenen Spur trifft (−2, nie unter 0), dann kurz geschützt; vorbei +1', () => {
    const r = neuerZufall(3);
    const z = neuerZustand();
    z.punkte = 5;
    z.bisWurf = 99;
    z.steine = [
      { spur: 1, y: 200, warten: 0, tempo: 300, gezaehlt: false },
      { spur: 1, y: 160, warten: 0, tempo: 300, gezaehlt: false },
      { spur: 0, y: 200, warten: 0, tempo: 300, gezaehlt: false },
    ];
    const ev: Ereignis[] = [];
    for (let i = 0; i < 60; i++) ev.push(...schritt(z, DT, leer(), r));
    expect(ev.filter((e) => e.art === 'treffer')).toHaveLength(1);
    expect(z.treffer).toBe(1);
    // zweiter Stein fällt im Schutz durch und zählt als vorbei, ebenso der in Spur 0
    expect(z.vorbei).toBe(2);
    expect(z.punkte).toBe(5 - 2 + 2);
  });
  it('Steine warten erst (Warnzeichen), nie alle drei Spuren auf einmal', () => {
    const r = neuerZufall(4);
    const z = neuerZustand();
    const runden: number[] = [];
    while (z.phase === 'spiel') {
      const n = schritt(z, DT, leer(), r).filter((e) => e.art === 'warnung').length;
      if (n) runden.push(n);
      expect(z.steine.every((s) => s.warten <= 0 || s.y === 40)).toBe(true);
    }
    expect(Math.max(...runden)).toBeLessThanOrEqual(2);
    expect(runden.some((x) => x === 2)).toBe(true);
  });
  it('Runde dauert 30 s, endet genau einmal; danach passiert nichts', () => {
    const { z, ev, t } = lauf(5);
    expect(t).toBeCloseTo(DAUER, 1);
    expect(ev.filter((e) => e.art === 'ende')).toHaveLength(1);
    expect(schritt(z, DT, klick(SPUREN[0]), neuerZufall(1))).toEqual([]);
  });
  it('Tempo steigt: späte Steine fallen schneller und dichter', () => {
    const r = neuerZufall(6);
    const z = neuerZustand();
    const tempi: number[] = [];
    while (z.phase === 'spiel') {
      const vorher = z.steine.length;
      schritt(z, DT, leer(), r);
      for (const s of z.steine.slice(vorher)) tempi.push(s.tempo);
    }
    expect(tempi[tempi.length - 1]).toBeGreaterThan(tempi[0] * 1.6);
  });
});

describe('Ausweichen: Sterne', () => {
  it('fehlerfrei = 3 Sterne, oft verpasst = 1–2, nichts tun = 0', () => {
    for (const s of [1, 2, 3, 4, 5]) {
      const gut = lauf(s);
      expect(gut.z.treffer).toBe(0);
      expect(sterneFuer(gut.z.punkte, STERNE)).toBe(3);
      const mittel = lauf(s, 160, 0.3).z.punkte;
      expect(sterneFuer(mittel, STERNE)).toBeGreaterThanOrEqual(1);
      expect(sterneFuer(mittel, STERNE)).toBeLessThanOrEqual(2);
      expect(sterneFuer(lauf(s, -999).z.punkte, STERNE)).toBe(0);
    }
  });
});
