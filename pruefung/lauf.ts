import { Effekte } from '../src/kern/effekte';
import { type Eingabe, leereEingabe } from '../src/kern/eingabe';
import { ENDE_PAUSE, Leben } from '../src/kern/leben';
import { sterneFuer } from '../src/kern/speicher';
import { DT } from '../src/kern/schleife';
import type { MiniSpiel, Runde } from '../src/kern/spiel';
import { Ton } from '../src/kern/ton';
import { neuerZufall } from '../src/kern/zufall';
import type { Befund } from './code';
import { NOCH_ALT } from './endlos';

/** Ein Zeichen-Ersatz ohne Browser: nimmt jeden Aufruf an (findet Fehler beim Zeichnen, z. B. negative Radien). */
export function attrappe(): CanvasRenderingContext2D {
  const fehler = (name: string, args: unknown[]) => {
    for (const a of args) if (typeof a === 'number' && !Number.isFinite(a)) throw new Error(`${name}: Zahl ungültig (${a})`);
    if ((name === 'arc' || name === 'ellipse') && typeof args[2] === 'number' && args[2] < 0)
      throw new Error(`${name}: negativer Radius`);
  };
  const gradient = { addColorStop() {} };
  const ziel: Record<string, unknown> = {};
  return new Proxy(ziel, {
    get(_t, k) {
      if (k === 'measureText') return (s: string) => ({ width: String(s).length * 10 });
      if (k === 'createRadialGradient' || k === 'createLinearGradient') return () => gradient;
      if (k in ziel) return ziel[k as string];
      return (...args: unknown[]) => fehler(String(k), args);
    },
    set(_t, k, v) {
      ziel[k as string] = v;
      return true;
    },
  }) as unknown as CanvasRenderingContext2D;
}

export interface LaufErgebnis {
  dauer: number;
  punkte: number | null;
  fehler: string | null;
  muenzen: number;
  /** Lauf an der Zeitgrenze abgebrochen (Runde lief noch) */
  abgebrochen?: boolean;
}

/**
 * Eine Runde ohne Browser laufen lassen, wie die Hülle: Leben (Ende 0,8 s nach dem letzten), k.ende, Münzen.
 * `eingabe(runde)` liefert je Schritt die Eingabe.
 */
export function rundeLaufen(
  spiel: MiniSpiel,
  startwert: number,
  eingabe: (runde: Runde) => Eingabe,
  grenze = 120,
): LaufErgebnis {
  let punkte: number | null = null;
  let muenzen = 0;
  let endeIn = -1;
  const g = attrappe();
  try {
    let runde: Runde | null = null;
    const leben = new Leben(spiel.leben, (_x, _y, rest) => {
      if (rest <= 0 && endeIn < 0 && punkte === null) endeIn = ENDE_PAUSE;
    });
    runde = spiel.neu({
      zufall: neuerZufall(startwert),
      effekte: new Effekte(true, startwert),
      ton: new Ton(false),
      leben,
      ende: (e) => {
        if (punkte === null) punkte = e.punkte;
      },
      muenze: () => {
        if (punkte === null && endeIn < 0) muenzen++;
      },
    });
    let t = 0;
    while (punkte === null && t < grenze) {
      runde.schritt(DT, endeIn >= 0 ? leereEingabe() : eingabe(runde));
      leben.schritt(DT);
      if (Math.round(t / DT) % 6 === 0) runde.zeichnen(g);
      t += DT;
      if (endeIn >= 0) {
        endeIn -= DT;
        if (endeIn <= 0 && punkte === null) punkte = runde.anzeige().punkte;
      }
    }
    if (punkte === null) return { dauer: t, punkte: runde.anzeige().punkte, fehler: null, muenzen, abgebrochen: true };
    return { dauer: t, punkte, fehler: null, muenzen };
  } catch (err) {
    return { dauer: 0, punkte: null, fehler: err instanceof Error ? err.message : String(err), muenzen };
  }
}

/** Zufalls-Spieler: drückt in jedem Schritt mit kleiner Wahrscheinlichkeit, Richtung zufällig. */
export function zufallsLauf(spiel: MiniSpiel, startwert: number, grenze = 120): LaufErgebnis {
  const z = neuerZufall(startwert * 31 + 7);
  const r = rundeLaufen(
    spiel,
    startwert,
    () => {
      const e = leereEingabe();
      e.aktion = z.chance(0.03);
      e.aktionGehalten = e.aktion;
      if (z.chance(0.05)) {
        e.richtung = { x: z.ganz(-1, 1), y: z.ganz(-1, 1) };
        e.richtungNeu = { ...e.richtung };
      }
      e.klick = e.aktion && z.chance(0.5);
      e.zeiger = { x: z.bereich(0, 640), y: z.bereich(0, 360), aktiv: true };
      return e;
    },
    grenze,
  );
  // für die Prüfung zählt ein abgebrochener Zufalls-Lauf als „endet nicht“
  return r.abgebrochen ? { ...r, punkte: null } : r;
}

/** Demo-Spieler (runde.demo()), wie in der Hülle mit ?auto=demo */
export function demoLauf(spiel: MiniSpiel, startwert: number, grenze = 180): LaufErgebnis {
  return rundeLaufen(
    spiel,
    startwert,
    (runde) => {
      const e = leereEingabe();
      const d = runde.demo?.() ?? false;
      if (typeof d === 'boolean') {
        e.aktion = d;
        e.aktionGehalten = d;
      } else {
        Object.assign(e, d);
        if (d.aktionGehalten === undefined) e.aktionGehalten = e.aktion;
      }
      return e;
    },
    grenze,
  );
}

/**
 * Teil 2: Zufalls-Spieler endet ohne Fehler zwischen 5 und 120 s (alte Spiele: 10–60 s);
 * Demo-Spieler erreicht mindestens 2 Sterne und überlebt mindestens 45 s (Abbruch nach 180 s = ok).
 */
export function laufPruefen(spiele: MiniSpiel[], laeufe = 20): { befunde: Befund[]; zeilen: string[] } {
  const befunde: Befund[] = [];
  const zeilen: string[] = [];
  for (const s of spiele) {
    const alt = NOCH_ALT.has(s.id);
    const [von, bis] = alt ? [10, 60] : [5, 120];
    const dauern: number[] = [];
    for (let i = 1; i <= laeufe; i++) {
      const r = zufallsLauf(s, i);
      const ort = `Spiel ${s.id}, Startwert ${i}`;
      if (r.fehler) befunde.push({ teil: 'lauf', ort, text: `Fehler: ${r.fehler}` });
      else if (r.punkte === null) befunde.push({ teil: 'lauf', ort, text: 'Runde endet nicht (über 120 s)' });
      else if (r.dauer < von || r.dauer > bis)
        befunde.push({ teil: 'lauf', ort, text: `Rundendauer ${r.dauer.toFixed(1)} s (erlaubt ${von}–${bis} s)` });
      if (!r.fehler) dauern.push(r.dauer);
      if (r.muenzen > (s.muenzen ?? 0))
        befunde.push({ teil: 'lauf', ort, text: `${r.muenzen} Münzen eingesammelt, erlaubt höchstens ${s.muenzen ?? 0}` });
    }
    let demo = '';
    if (!alt) {
      const d = demoLauf(s, 1);
      const sterne = sterneFuer(d.punkte ?? 0, s.sterne);
      const ort = `Spiel ${s.id}, Demo`;
      if (d.fehler) befunde.push({ teil: 'lauf', ort, text: `Fehler: ${d.fehler}` });
      else {
        if (sterne < 2) befunde.push({ teil: 'lauf', ort, text: `Demo erreicht nur ${sterne} Sterne (${d.punkte} Punkte)` });
        if (!d.abgebrochen && d.dauer < 45) befunde.push({ teil: 'lauf', ort, text: `Demo überlebt nur ${d.dauer.toFixed(1)} s (mind. 45 s)` });
      }
      demo = `; Demo ${d.abgebrochen ? '≥ 180' : d.dauer.toFixed(0)} s, ${d.punkte} Punkte, ${sterne} Sterne`;
    }
    if (dauern.length)
      zeilen.push(
        `${s.id}${alt ? ' (noch alt)' : ''}: ${laeufe} Zufalls-Läufe, Dauer ${Math.min(...dauern).toFixed(1)}–${Math.max(...dauern).toFixed(1)} s${demo}`,
      );
  }
  return { befunde, zeilen };
}
