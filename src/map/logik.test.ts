import { describe, expect, it } from 'vitest';
import { DT } from '../kern/schleife';
import { freischalten, neuerStand, rundeAbrechnen, type Stand } from '../kern/speicher';
import { type Ein, type Ereignis, leer, nachbarInRichtung, neuerZustand, ortBei, orteFuer, ortHier, punktBei, schritt, type Zustand } from './logik';
import { PLAETZE, PREISE } from './orte';
import { abstandZumWeg, dekoFuer, INSEL_HALB, INSEL_RAND, UFER, wellenFuer } from './zeichnen';

const ALLE = PREISE.map((p) => p.id);
const klick = (x: number, y: number): Ein => ({ ...leer(), aktion: true, klick: true, zeiger: { x, y, aktiv: true } });
const aktion = (): Ein => ({ ...leer(), aktion: true });
const pfeil = (x: number, y: number): Ein => ({ ...leer(), richtungNeu: { x, y }, richtung: { x, y } });

function laufen(z: Zustand, stand: Stand, e: Ein, n = 600): Ereignis[] {
  const ev: Ereignis[] = [...schritt(z, DT, e, stand)];
  for (let i = 0; i < n && z.ziel >= 0; i++) ev.push(...schritt(z, DT, leer(), stand));
  return ev;
}

describe('Map: Orte und Weg', () => {
  it('nur vorhandene Spiele, in fester Reihenfolge, auf den ersten Plätzen; der Schrank immer am Ende', () => {
    const o = orteFuer(['merken', 'stopp', 'stapeln', 'gibtsnicht']);
    expect(o.map((x) => x.id)).toEqual(['stapeln', 'stopp', 'merken', 'schrank']);
    expect(o.map((x) => ({ x: x.x, y: x.y }))).toEqual(PLAETZE.slice(0, 4));
    expect(o[0].s).toBe(0);
    expect(o[2].s).toBeGreaterThan(o[1].s);
  });
  it('alle 14 Orte und der Schrank haben einen Platz, nicht zu nah; Insel samt Uferring ganz im Bild unter der Leiste', () => {
    const o = orteFuer(ALLE);
    expect(o).toHaveLength(15);
    expect(o[14].id).toBe('schrank');
    const rand = INSEL_HALB + INSEL_RAND + UFER;
    for (const a of o) {
      expect(a.y - rand).toBeGreaterThanOrEqual(52);
      expect(a.y + rand).toBeLessThanOrEqual(356);
      expect(a.x - rand).toBeGreaterThanOrEqual(4);
      expect(a.x + rand).toBeLessThanOrEqual(636);
      for (const b of o) if (a !== b) expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThanOrEqual(80);
    }
  });
  it('Deko: 4–6 Formen auf der Insel, nie auf Weg oder Ort; Wellen nur im Wasser', () => {
    for (const n of [14, 11, 6]) {
      const o = orteFuer(ALLE.slice(0, n));
      const d = dekoFuer(o);
      if (n === 14) expect(d.length).toBeGreaterThanOrEqual(4);
      expect(d.length).toBeLessThanOrEqual(6);
      for (const x of d) {
        expect(abstandZumWeg(o, x.x, x.y)).toBeGreaterThanOrEqual(24);
        expect(abstandZumWeg(o, x.x, x.y)).toBeLessThanOrEqual(INSEL_HALB - 12);
        for (const p of o) expect(Math.hypot(p.x - x.x, p.y - x.y)).toBeGreaterThanOrEqual(46);
      }
      for (const w of wellenFuer(o)) expect(abstandZumWeg(o, w.x, w.y)).toBeGreaterThan(INSEL_HALB + INSEL_RAND + UFER);
    }
  });
  it('Punkt auf dem Weg: Anfang, Mitte, Ende', () => {
    const o = orteFuer(ALLE);
    expect(punktBei(o, 0)).toEqual({ x: o[0].x, y: o[0].y });
    const m = punktBei(o, (o[0].s + o[1].s) / 2);
    expect(m.x).toBeCloseTo((o[0].x + o[1].x) / 2, 5);
    expect(punktBei(o, 1e6)).toEqual({ x: o[14].x, y: o[14].y });
  });
  it('Ort unter dem Zeiger und Nachbar in Pfeilrichtung', () => {
    const o = orteFuer(ALLE);
    expect(ortBei(o, o[3].x + 10, o[3].y - 10)).toBe(3);
    expect(ortBei(o, 320, 160)).toBe(-1);
    expect(nachbarInRichtung(o, 0, 1, 0)).toBe(1);
    expect(nachbarInRichtung(o, 0, -1, 0)).toBe(-1);
    expect(nachbarInRichtung(o, 4, 0, 1)).toBe(5);
    expect(nachbarInRichtung(o, 5, -1, 0)).toBe(6);
    expect(nachbarInRichtung(o, 5, 0, -1)).toBe(4);
  });
});

describe('Map: Figur und Aktion', () => {
  it('Start am gespeicherten Ort, sonst am ersten', () => {
    const o = orteFuer(ALLE);
    expect(ortHier(neuerZustand(o, 'klickjagd'))).toBe(4);
    expect(ortHier(neuerZustand(o, 'weg'))).toBe(0);
    expect(ortHier(neuerZustand(o, null))).toBe(0);
  });
  it('Pfeil läuft zum Nachbarn, Aktion öffnet ein offenes Spiel', () => {
    const z = neuerZustand(orteFuer(ALLE), null);
    const st = neuerStand();
    const ev = laufen(z, st, pfeil(1, 0));
    expect(ev.at(-1)).toMatchObject({ art: 'angekommen', id: 'stopp' });
    expect(schritt(z, DT, aktion(), st)).toEqual([{ art: 'oeffnen', id: 'stopp', ort: 1 }]);
  });
  it('gehaltener Pfeil läuft weiter von Ort zu Ort', () => {
    const z = neuerZustand(orteFuer(ALLE), null);
    const st = neuerStand();
    const halten: Ein = { ...leer(), richtung: { x: 1, y: 0 } };
    for (let i = 0; i < 300; i++) schritt(z, DT, halten, st);
    expect(ortHier(z) === 4 || z.ziel === 4 || z.s > 0).toBe(true);
    for (let i = 0; i < 300; i++) schritt(z, DT, halten, st);
    expect(ortHier(z)).toBe(4); // Ende der ersten Reihe: rechts geht es nicht weiter
  });
  it('Klick auf fernen Ort: Figur läuft über den Weg hin, zweiter Klick wirkt am Ort', () => {
    const o = orteFuer(ALLE);
    const z = neuerZustand(o, null);
    const st = neuerStand();
    const ev = laufen(z, st, klick(o[6].x, o[6].y), 2000);
    expect(ev[0]).toEqual({ art: 'los', ort: 6 });
    expect(ortHier(z)).toBe(6);
    expect(schritt(z, DT, klick(o[6].x, o[6].y), st)[0]).toMatchObject({ art: 'gesperrt', id: 'spurwechsel', grund: 'levelZuNiedrig' });
  });
  it('gesperrt: erst Level, dann Münzen; freischalten wenn beides reicht', () => {
    const o = orteFuer(ALLE);
    const z = neuerZustand(o, 'fangmich');
    let st = neuerStand();
    expect(schritt(z, DT, aktion(), st)[0]).toMatchObject({ art: 'gesperrt', grund: 'levelZuNiedrig' });
    st = { ...st, xp: 30 };
    expect(schritt(z, DT, aktion(), st)[0]).toMatchObject({ art: 'gesperrt', grund: 'zuWenigMuenzen' });
    st = { ...st, muenzen: 4 };
    expect(schritt(z, DT, aktion(), st)[0]).toEqual({ art: 'freischalten', id: 'fangmich', ort: 3 });
    const neu = freischalten(st, o[3].preis)!;
    expect(neu.muenzen).toBe(0);
    expect(schritt(z, DT, aktion(), neu)[0]).toMatchObject({ art: 'oeffnen', id: 'fangmich' });
  });
  it('?frei=alle: jeder Ort öffnet', () => {
    const z = neuerZustand(orteFuer(ALLE), 'schloss');
    expect(schritt(z, DT, aktion(), neuerStand(), true)[0]).toMatchObject({ art: 'oeffnen', id: 'schloss' });
  });
  it('Map mit nur zwei Spielen funktioniert', () => {
    const z = neuerZustand(orteFuer(['stapeln', 'stopp']), null);
    laufen(z, neuerStand(), pfeil(1, 0));
    expect(ortHier(z)).toBe(1);
    // dahinter der Schrank, danach ist Schluss
    laufen(z, neuerStand(), pfeil(1, 0));
    expect(ortHier(z)).toBe(2);
    laufen(z, neuerStand(), pfeil(1, 0));
    expect(ortHier(z)).toBe(2);
    // Schrank ist immer offen, auch ohne Münzen
    expect(schritt(z, DT, aktion(), neuerStand())[0]).toMatchObject({ art: 'oeffnen', id: 'schrank' });
    expect(schritt(neuerZustand([], null), DT, aktion(), neuerStand())).toEqual([]);
  });
});

/**
 * Wirtschaft: Spieler spielt abwechselnd die zwei zuletzt geöffneten Spiele (Sterne je Runde 1, 2, 2, 3, dann 3),
 * sammelt in Spielen mit Münzen `sammeln` Münzen je Runde und schaltet frei, sobald es geht. Zählt Runden bis alles offen ist.
 */
const MUENZSPIELE = new Set(['stapeln', 'springen', 'spurwechsel', 'ausweichen', 'auffangen']);

export function wirtschaft(sterneFolge = [1, 2, 2, 3], sammeln = 0): { runden: number; jeOrt: Record<string, number> } {
  let st = neuerStand();
  const sch: [number, number, number] = [1, 2, 3];
  const jeOrt: Record<string, number> = {};
  let runden = 0;
  const gespielt: Record<string, number> = {};
  while (runden < 1000) {
    for (const p of PREISE) {
      const neu = freischalten(st, p);
      if (neu) {
        st = neu;
        jeOrt[p.id] = runden;
      }
    }
    if (PREISE.every((p) => st.frei.includes(p.id))) break;
    // die zwei zuletzt geöffneten Spiele abwechselnd spielen
    const offen = PREISE.filter((p) => st.frei.includes(p.id)).map((p) => p.id);
    const id = offen[offen.length - 1 - (runden % Math.min(2, offen.length))];
    const n = gespielt[id] ?? 0;
    gespielt[id] = n + 1;
    st = rundeAbrechnen(st, id, sterneFolge[Math.min(n, sterneFolge.length - 1)] ?? 2, sch, MUENZSPIELE.has(id) ? sammeln : 0).stand;
    runden++;
  }
  return { runden, jeOrt };
}

describe('Map: Wirtschaft (Preise aus orte.ts)', () => {
  it('Preise steigen, die ersten zwei sind frei', () => {
    expect(PREISE.slice(0, 2).every((p) => p.preis === 0)).toBe(true);
    for (let i = 3; i < PREISE.length; i++) expect(PREISE[i].preis).toBeGreaterThanOrEqual(PREISE[i - 1].preis);
  });
  it('durchschnittlicher Spieler: erstes neues Spiel nach 1–3 Runden, alles offen nach 35–70 Runden', () => {
    const w = wirtschaft();
    expect(w.jeOrt.schnelltaste).toBeGreaterThanOrEqual(1);
    expect(w.jeOrt.schnelltaste).toBeLessThanOrEqual(3);
    expect(w.runden).toBeGreaterThanOrEqual(35);
    expect(w.runden).toBeLessThanOrEqual(70);
  });
  it('mit eingesammelten Münzen (3 je Runde) nicht zu schnell: im Schnitt mindestens 2,5 Runden je neues Spiel', () => {
    for (const f of [[1, 2, 2, 3], [2], [3]]) {
      const w = wirtschaft(f, 3);
      expect(w.runden / (PREISE.length - 2)).toBeGreaterThanOrEqual(2.5);
      expect(w.runden / (PREISE.length - 2)).toBeLessThanOrEqual(4);
    }
  });
});
