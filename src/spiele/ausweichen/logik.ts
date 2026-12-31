/**
 * Ausweichen – reine Spielregeln, ohne Zeichnen (testbar mit Vitest).
 * Steine fallen in drei Spuren. Der Spieler wechselt mit Links/Rechts (oder Klick auf eine Spur) und weicht aus.
 * Jeder Stein, der vorbeifällt, +1; ein Treffer −2. Runde: 30 Sekunden, das Tempo steigt.
 * Ab und zu fällt eine Münze in einer Spur, die beim Ankommen frei ist: wer hinwechselt, sammelt sie (nur Währung, keine Punkte).
 */
import type { Eingabe } from '../../kern/eingabe';
import type { Zufall } from '../../kern/zufall';

export const SPUREN = [220, 320, 420] as const;
export const SPUR_B = 100;
export const STEIN = 40;
export const SPIELER = 40;
/** Oberkante des Spielers */
export const SPIELER_Y = 280;
export const BODEN_Y = 330;
/** Steine starten hier (Mitte) und verschwinden unter dem Boden */
export const START_Y = 40;
export const DAUER = 30;
/** Warnzeichen oben, bevor ein Stein fällt */
export const WARNEN = 0.35;
/** Fallgeschwindigkeit und Abstand zwischen Würfen, von Anfang bis Ende der Runde */
export const TEMPO = [200, 420] as const;
export const ABSTAND = [0.95, 0.42] as const;
/** ab diesem Anteil der Runde fallen manchmal zwei Steine gleichzeitig */
export const DOPPEL_AB = 0.35;
/** Münzen je Runde und wann sie fallen (s) */
export const MUENZEN = 6;
export const MUENZ_ZEITEN = [3.5, 8, 12.5, 17, 21.5, 25.5] as const;
export const MUENZE_GROESSE = 24;
/** nach einem Treffer kurz unverwundbar */
export const SCHUTZ = 0.6;

export interface Stein {
  spur: number;
  /** Mitte */
  y: number;
  /** wartet noch (Warnzeichen), bevor er fällt */
  warten: number;
  tempo: number;
  gezaehlt: boolean;
}

export interface Muenze {
  spur: number;
  /** Mitte */
  y: number;
  tempo: number;
  geholt: boolean;
}

export interface Zustand {
  phase: 'spiel' | 'fertig';
  muenzen: Muenze[];
  muenzenGeworfen: number;
  geholt: number;
  zeit: number;
  spur: number;
  steine: Stein[];
  bisWurf: number;
  schutz: number;
  vorbei: number;
  treffer: number;
  punkte: number;
}

export type Ereignis =
  | { art: 'wechsel'; von: number; nach: number }
  | { art: 'warnung'; spur: number }
  | { art: 'vorbei'; spur: number }
  | { art: 'treffer'; spur: number; y: number }
  | { art: 'muenze'; spur: number; y: number }
  | { art: 'ende'; punkte: number };

export type Ein = Pick<Eingabe, 'aktion' | 'klick' | 'zeiger' | 'richtungNeu'>;
export const leer = (): Ein => ({ aktion: false, klick: false, zeiger: { x: 0, y: 0, aktiv: false }, richtungNeu: { x: 0, y: 0 } });

const mischen = (a: readonly [number, number], t: number) => a[0] + (a[1] - a[0]) * Math.min(1, t);

/** Spur unter einer x-Position (Klick), -1 außerhalb */
export function spurBei(x: number): number {
  return SPUREN.findIndex((s) => Math.abs(x - s) <= SPUR_B / 2);
}

/** Zeit, bis ein Stein (Mitte y) die Oberkante des Spielers erreicht */
function ankunft(y: number, warten: number, tempo: number): number {
  return Math.max(0, warten) + (SPIELER_Y - STEIN / 2 - y) / tempo;
}

/** ist die Spur um den Zeitpunkt t (Sekunden ab jetzt) durch einen Stein belegt? */
function belegt(z: Zustand, spur: number, t: number, tempo: number): boolean {
  return z.steine.some((st) => {
    if (st.spur !== spur || st.gezaehlt) return false;
    const ta = ankunft(st.y, st.warten, st.tempo);
    // Stein braucht (STEIN + SPIELER) / Tempo, um am Spieler vorbeizufallen; dazu Zeit zum Wechseln
    const breit = (STEIN + SPIELER) / Math.min(tempo, st.tempo) + 0.2;
    return Math.abs(ta - t) < breit;
  });
}

export function neuerZustand(): Zustand {
  return { phase: 'spiel', muenzen: [], muenzenGeworfen: 0, geholt: 0, zeit: 0, spur: 1, steine: [], bisWurf: 0.8, schutz: 0, vorbei: 0, treffer: 0, punkte: 0 };
}

export function schritt(z: Zustand, dt: number, e: Ein, r: Zufall): Ereignis[] {
  const ev: Ereignis[] = [];
  if (z.phase === 'fertig') return ev;
  z.zeit += dt;
  z.schutz = Math.max(0, z.schutz - dt);
  const anteil = z.zeit / DAUER;

  // Spur wechseln
  let ziel = z.spur;
  if (e.richtungNeu.x) ziel = Math.max(0, Math.min(2, z.spur + e.richtungNeu.x));
  if (e.aktion && e.klick) {
    const s = spurBei(e.zeiger.x);
    if (s >= 0) ziel = s;
  }
  if (ziel !== z.spur) {
    ev.push({ art: 'wechsel', von: z.spur, nach: ziel });
    z.spur = ziel;
  }

  // neue Steine (in den letzten 1,2 s keine mehr, damit nichts halb fällt)
  z.bisWurf -= dt;
  if (z.bisWurf <= 0 && z.zeit < DAUER - 1.2) {
    z.bisWurf += mischen(ABSTAND, anteil) * r.bereich(0.85, 1.15);
    const tempo = mischen(TEMPO, anteil);
    const a = r.ganz(0, 2);
    let spuren = [a];
    if (anteil >= DOPPEL_AB && r.chance(0.25 + 0.35 * anteil)) spuren.push((a + r.ganz(1, 2)) % 3);
    // fair: wenn die neuen Steine unten ankommen, muss eine Spur frei sein
    const t = ankunft(START_Y, WARNEN, tempo);
    const frei = (neu: number[]) => [0, 1, 2].some((sp) => !neu.includes(sp) && !belegt(z, sp, t, tempo));
    if (!frei(spuren)) spuren = [a];
    if (!frei(spuren)) spuren = [0, 1, 2].filter((sp) => sp !== a && frei([sp])).slice(0, 1);
    for (const s of spuren) {
      z.steine.push({ spur: s, y: START_Y, warten: WARNEN, tempo, gezaehlt: false });
      ev.push({ art: 'warnung', spur: s });
    }
  }

  // Steine fallen
  const oben = SPIELER_Y;
  const unten = SPIELER_Y + SPIELER;
  for (const s of z.steine) {
    if (s.warten > 0) {
      s.warten -= dt;
      continue;
    }
    s.y += s.tempo * dt;
    if (s.gezaehlt) continue;
    const sOben = s.y - STEIN / 2;
    const sUnten = s.y + STEIN / 2;
    if (s.spur === z.spur && sUnten > oben + 4 && sOben < unten - 4 && z.schutz <= 0) {
      s.gezaehlt = true;
      z.treffer++;
      z.punkte = Math.max(0, z.punkte - 2);
      z.schutz = SCHUTZ;
      ev.push({ art: 'treffer', spur: s.spur, y: s.y });
      s.y = 999; // zerplatzt
    } else if (sOben >= unten) {
      s.gezaehlt = true;
      z.vorbei++;
      z.punkte++;
      ev.push({ art: 'vorbei', spur: s.spur });
    }
  }
  z.steine = z.steine.filter((s) => s.y < BODEN_Y + STEIN);

  // Münzen: zur festen Zeit in einer Spur, die beim Ankommen frei ist (lieber nicht die eigene: Risiko gegen Belohnung)
  if (z.muenzenGeworfen < MUENZEN && z.zeit >= MUENZ_ZEITEN[z.muenzenGeworfen]) {
    z.muenzenGeworfen++;
    const tempo = mischen(TEMPO, anteil) * 0.85;
    const t = (SPIELER_Y - MUENZE_GROESSE / 2 - START_Y) / tempo;
    const frei = [0, 1, 2].filter((sp) => !belegt(z, sp, t, tempo));
    const andere = frei.filter((sp) => sp !== z.spur);
    const wahl = andere.length ? andere : frei;
    if (wahl.length) z.muenzen.push({ spur: wahl[r.ganz(0, wahl.length - 1)], y: START_Y, tempo, geholt: false });
  }
  for (const m of z.muenzen) {
    if (m.geholt) continue;
    m.y += m.tempo * dt;
    if (m.spur === z.spur && m.y + MUENZE_GROESSE / 2 > oben && m.y - MUENZE_GROESSE / 2 < unten) {
      m.geholt = true;
      z.geholt++;
      ev.push({ art: 'muenze', spur: m.spur, y: m.y });
    }
  }
  z.muenzen = z.muenzen.filter((m) => !m.geholt && m.y < BODEN_Y + MUENZE_GROESSE);

  if (z.zeit >= DAUER) {
    z.phase = 'fertig';
    ev.push({ art: 'ende', punkte: z.punkte });
  }
  return ev;
}

/** Sterne-Schwellen (vorbei +1, Treffer −2): 20 / 34 / 46. Test: fehlerfrei 49–58, 30 % verpasst 28–43, nichts tun höchstens 18. */
export const STERNE: [number, number, number] = [20, 34, 46];
