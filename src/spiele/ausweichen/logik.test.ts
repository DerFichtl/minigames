import { describe, expect, it } from 'vitest';
import { DT } from '../../kern/schleife';
import { sterneFuer } from '../../kern/speicher';
import { neuerZufall } from '../../kern/zufall';
import { LebenSim } from '../../../pruefung/leben-sim';
import {
  DOPPEL_AB,
  MUENZEN,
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

/**
 * Spieler: weicht aus, wenn ein Stein in seiner Spur näher als `sicht` px über ihm ist (bei hohem Tempo wird das knapp);
 * `fehler` = Anteil verpasster Reaktionen. Spielt mit 3 Leben (Treffer = Leben), höchstens 300 s.
 */
export function lauf(seed: number, sicht = 160, fehler = 0): { z: Zustand; ev: Ereignis[]; t: number } {
  const r = neuerZufall(seed);
  const rs = neuerZufall(seed + 99);
  const z = neuerZustand();
  const ev: Ereignis[] = [];
  const leben = new LebenSim();
  let t = 0;
  let schlaf = 0;
  while (!leben.aus && t < 300) {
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
    const neu = schritt(z, DT, e, r);
    leben.schritt(DT);
    for (const x of neu) if (x.art === 'treffer') leben.verlieren();
    ev.push(...neu);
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
  it('Stein in der eigenen Spur trifft (kostet ein Leben, keine Punkte), dann kurz geschützt; vorbei +1', () => {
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
    expect(z.punkte).toBe(5 + 2);
  });
  it('Steine warten erst (Warnzeichen), nie alle drei Spuren auf einmal', () => {
    const r = neuerZufall(4);
    const z = neuerZustand();
    const runden: number[] = [];
    for (let i = 0; i < 60 / DT; i++) {
      const n = schritt(z, DT, leer(), r).filter((e) => e.art === 'warnung').length;
      if (n) runden.push(n);
      expect(z.steine.every((s) => s.warten <= 0 || s.y === 40)).toBe(true);
    }
    expect(Math.max(...runden)).toBeLessThanOrEqual(2);
    expect(runden.some((x) => x === 2)).toBe(true);
  });
  it('Tempo steigt: späte Steine fallen schneller und dichter', () => {
    const r = neuerZufall(6);
    const z = neuerZustand();
    const tempi: number[] = [];
    for (let i = 0; i < 100 / DT; i++) {
      const alt = new Set(z.steine);
      schritt(z, DT, leer(), r);
      for (const s of z.steine.filter((x) => !alt.has(x))) tempi.push(s.tempo);
    }
    expect(tempi[tempi.length - 1]).toBeGreaterThan(tempi[0] * 2);
  });
  it('Münzen fallen in der freien Spur neben den Steinen, auf gleicher Höhe; ein guter Spieler sammelt sie ohne Treffer', () => {
    const r = neuerZufall(7);
    const z = neuerZustand();
    let mitDoppel = 0;
    for (let i = 0; i < 60 / DT; i++) {
      // neue Steine/Münzen über die Objekte erkennen (alte werden im selben Schritt entfernt)
      const alt = new Set<object>([...z.steine, ...z.muenzen]);
      const ev = schritt(z, DT, leer(), r);
      const neu = z.steine.filter((x) => !alt.has(x));
      const nm = z.muenzen.filter((x) => !alt.has(x));
      if (neu.length === 2 && z.zeit >= DOPPEL_AB) {
        mitDoppel++;
        // bei zwei Steinen: Münze in der dritten Spur, gleiche Höhe und gleiches Tempo
        if (nm.length) {
          expect(neu.map((x) => x.spur)).not.toContain(nm[0].spur);
          expect(nm[0].y).toBe(neu[0].y);
          expect(nm[0].tempo).toBe(neu[0].tempo);
        }
      }
      if (neu.length === 1 && nm.length) expect(Math.abs(nm[0].spur - neu[0].spur)).toBe(1);
      void ev;
    }
    expect(mitDoppel).toBeGreaterThan(5);
    // höchstens MUENZEN je Runde; ein guter Spieler holt die meisten davon
    expect(z.muenzenGeworfen).toBe(MUENZEN);
    const gut = lauf(7);
    expect(gut.z.geholt).toBeGreaterThanOrEqual(MUENZEN - 2);
    expect(gut.z.geholt).toBeLessThanOrEqual(MUENZEN);
  });
  it('endlos: nichts tun verliert alle Leben in 5–20 s, ein guter Spieler spielt lange', () => {
    const nichts = lauf(5, -999);
    expect(nichts.t).toBeGreaterThan(5);
    expect(nichts.t).toBeLessThan(20);
    expect(lauf(5).t).toBeGreaterThan(55);
  });
});

describe('Ausweichen: Sterne', () => {
  it('1 Stern leicht, 3 Sterne für gute Spieler nach etwa 60–90 s, nichts tun = 0', () => {
    for (const s of [1, 2, 3, 4, 5]) {
      expect(sterneFuer(lauf(s, 130, 0.15).z.punkte, STERNE)).toBeGreaterThanOrEqual(1);
      const gut = lauf(s, 150, 0.015);
      expect(sterneFuer(gut.z.punkte, STERNE)).toBe(3);
      expect(gut.t).toBeGreaterThan(55);
      expect(sterneFuer(lauf(s, -999).z.punkte, STERNE)).toBe(0);
    }
  });
});
