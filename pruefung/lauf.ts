import { Effekte } from '../src/kern/effekte';
import { leereEingabe } from '../src/kern/eingabe';
import { DT } from '../src/kern/schleife';
import type { MiniSpiel } from '../src/kern/spiel';
import { Ton } from '../src/kern/ton';
import { neuerZufall } from '../src/kern/zufall';
import type { Befund } from './code';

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
  /** eingesammelte Münzen */
  muenzen: number;
}

/** Zufalls-Spieler: drückt in jedem Schritt mit kleiner Wahrscheinlichkeit, Richtung zufällig. */
export function zufallsLauf(spiel: MiniSpiel, startwert: number, grenze = 120): LaufErgebnis {
  const z = neuerZufall(startwert * 31 + 7);
  let punkte: number | null = null;
  let muenzen = 0;
  const g = attrappe();
  try {
    const runde = spiel.neu({
      zufall: neuerZufall(startwert),
      effekte: new Effekte(true, startwert),
      ton: new Ton(false),
      ende: (e) => {
        if (punkte === null) punkte = e.punkte;
      },
      muenze: () => {
        if (punkte === null) muenzen++;
      },
    });
    let t = 0;
    while (punkte === null && t < grenze) {
      const e = leereEingabe();
      e.aktion = z.chance(0.03);
      e.aktionGehalten = e.aktion;
      if (z.chance(0.05)) {
        e.richtung = { x: z.ganz(-1, 1), y: z.ganz(-1, 1) };
        e.richtungNeu = { ...e.richtung };
      }
      e.klick = e.aktion && z.chance(0.5);
      e.zeiger = { x: z.bereich(0, 640), y: z.bereich(0, 360), aktiv: true };
      runde.schritt(DT, e);
      if (Math.round(t / DT) % 6 === 0) runde.zeichnen(g);
      t += DT;
    }
    return { dauer: t, punkte, fehler: null, muenzen };
  } catch (err) {
    return { dauer: 0, punkte: null, fehler: err instanceof Error ? err.message : String(err), muenzen };
  }
}

/** Teil 2: jedes Spiel läuft mit dem Zufalls-Spieler bis zum Ende, ohne Fehler, Runde 10–60 s. */
export function laufPruefen(spiele: MiniSpiel[], laeufe = 20): { befunde: Befund[]; zeilen: string[] } {
  const befunde: Befund[] = [];
  const zeilen: string[] = [];
  for (const s of spiele) {
    const dauern: number[] = [];
    for (let i = 1; i <= laeufe; i++) {
      const r = zufallsLauf(s, i);
      const ort = `Spiel ${s.id}, Startwert ${i}`;
      if (r.fehler) befunde.push({ teil: 'lauf', ort, text: `Fehler: ${r.fehler}` });
      else if (r.punkte === null) befunde.push({ teil: 'lauf', ort, text: 'Runde endet nicht (über 120 s)' });
      else if (r.dauer < 10 || r.dauer > 60)
        befunde.push({ teil: 'lauf', ort, text: `Rundendauer ${r.dauer.toFixed(1)} s (erlaubt 10–60 s)` });
      if (!r.fehler) dauern.push(r.dauer);
      if (r.muenzen > (s.muenzen ?? 0))
        befunde.push({ teil: 'lauf', ort, text: `${r.muenzen} Münzen eingesammelt, erlaubt höchstens ${s.muenzen ?? 0}` });
    }
    if (dauern.length)
      zeilen.push(
        `${s.id}: ${laeufe} Zufalls-Läufe, Dauer ${Math.min(...dauern).toFixed(1)}–${Math.max(...dauern).toFixed(1)} s`,
      );
  }
  return { befunde, zeilen };
}
