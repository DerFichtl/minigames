/** Zufall mit Startwert (mulberry32). Gleicher Startwert = gleiche Folge, für Tests und Bilder. */
export interface Zufall {
  /** Zahl in [0, 1) */
  zahl(): number;
  /** Zahl in [von, bis) */
  bereich(von: number, bis: number): number;
  /** ganze Zahl in [von, bis] */
  ganz(von: number, bis: number): number;
  /** true mit Wahrscheinlichkeit p */
  chance(p: number): boolean;
  /** ein Element der Liste */
  wahl<T>(liste: readonly T[]): T;
  /** aktueller innerer Zustand (zum Fortsetzen) */
  readonly zustand: number;
}

export function neuerZufall(startwert: number): Zufall {
  let s = startwert >>> 0;
  const zahl = (): number => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    zahl,
    bereich: (von, bis) => von + (bis - von) * zahl(),
    ganz: (von, bis) => von + Math.floor(zahl() * (bis - von + 1)),
    chance: (p) => zahl() < p,
    wahl: (liste) => liste[Math.floor(zahl() * liste.length)],
    get zustand() {
      return s;
    },
  };
}

/** Startwert aus Text (z. B. URL-Parameter). */
export function startwertAus(text: string | null | undefined, ersatz: number): number {
  if (!text) return ersatz;
  const n = Number(text);
  if (Number.isFinite(n)) return n >>> 0;
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}
