import { FARBEN, FIGUR_FARBEN, figurRgb, rgb } from '../src/kern/palette';

/**
 * Bildprüfung (Konzept 10.3): Jedes Pixel muss eine Palettenfarbe sein oder eine Mischung zweier Palettenfarben
 * (Kantenglättung, Deckkraft). Einzige Ausnahme: einzelne Kantenpixel, an denen drei Formen zusammenstoßen
 * (Mischung dreier Palettenfarben, keine 2 × 2-Fläche). Sie werden gezählt, sind aber kein Befund.
 */
export const TOLERANZ = 4;

type V = [number, number, number];
// Palette plus die zwei Figur-Töne (Violett, Orange); dass diese nur bei der Figur vorkommen, prüft die Code-Regel
const P: V[] = [...FARBEN.map((f) => rgb(f)), ...FIGUR_FARBEN.map((f) => figurRgb(f))].filter(
  (v, i, alle) => alle.findIndex((w) => w[0] === v[0] && w[1] === v[1] && w[2] === v[2]) === i,
);

const sub = (a: V, b: V): V => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a: V, b: V) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/** Abstand eines Punkts zur Strecke a–b */
function abstandStrecke(p: V, a: V, b: V): number {
  const ab = sub(b, a);
  const l = dot(ab, ab);
  const t = l === 0 ? 0 : Math.max(0, Math.min(1, dot(sub(p, a), ab) / l));
  const q: V = [a[0] + ab[0] * t, a[1] + ab[1] * t, a[2] + ab[2] * t];
  const d = sub(p, q);
  return Math.sqrt(dot(d, d));
}

/** Abstand zum Dreieck a, b, c (Fläche), grob über Gitter-Suche in Baryzentrik plus Kanten */
function abstandDreieck(p: V, a: V, b: V, c: V): number {
  // Projektion auf die Ebene, dann prüfen ob innen; sonst Kantenabstand
  const ab = sub(b, a);
  const ac = sub(c, a);
  const ap = sub(p, a);
  const d00 = dot(ab, ab);
  const d01 = dot(ab, ac);
  const d11 = dot(ac, ac);
  const d20 = dot(ap, ab);
  const d21 = dot(ap, ac);
  const nenner = d00 * d11 - d01 * d01;
  if (nenner !== 0) {
    const v = (d11 * d20 - d01 * d21) / nenner;
    const w = (d00 * d21 - d01 * d20) / nenner;
    if (v >= 0 && w >= 0 && v + w <= 1) {
      const q: V = [a[0] + ab[0] * v + ac[0] * w, a[1] + ab[1] * v + ac[1] * w, a[2] + ab[2] * v + ac[2] * w];
      const d = sub(p, q);
      return Math.sqrt(dot(d, d));
    }
  }
  return Math.min(abstandStrecke(p, a, b), abstandStrecke(p, b, c), abstandStrecke(p, a, c));
}

const cache2 = new Map<number, boolean>();
const cache3 = new Map<number, boolean>();

/** Palettenfarbe oder Mischung zweier Palettenfarben */
export function farbeErlaubt(r: number, g: number, b: number): boolean {
  const key = (r << 16) | (g << 8) | b;
  const da = cache2.get(key);
  if (da !== undefined) return da;
  const p: V = [r, g, b];
  let ok = false;
  for (let i = 0; i < P.length && !ok; i++) {
    for (let j = i; j < P.length && !ok; j++) {
      if (abstandStrecke(p, P[i], P[j]) <= TOLERANZ) ok = true;
    }
  }
  cache2.set(key, ok);
  return ok;
}

/** Mischung dreier Palettenfarben (nur an Kanten erlaubt, wo drei Formen zusammenstoßen) */
export function dreierMischung(r: number, g: number, b: number): boolean {
  const key = (r << 16) | (g << 8) | b;
  const da = cache3.get(key);
  if (da !== undefined) return da;
  const p: V = [r, g, b];
  let ok = false;
  for (let i = 0; i < P.length && !ok; i++)
    for (let j = i + 1; j < P.length && !ok; j++)
      for (let k = j + 1; k < P.length && !ok; k++) if (abstandDreieck(p, P[i], P[j], P[k]) <= TOLERANZ) ok = true;
  cache3.set(key, ok);
  return ok;
}

export interface BildErgebnis {
  pixel: number;
  /** Fremdfarben: weder Palette noch Mischung, oder Dreier-Mischung als Fläche (2 × 2) */
  falsch: number;
  /** einzelne Kantenpixel aus drei Palettenfarben (erlaubt) */
  kanten: number;
  /** häufigste falsche Farben als #rrggbb mit Anzahl */
  beispiele: { farbe: string; anzahl: number; x: number; y: number }[];
}

export function bildPruefen(daten: Uint8ClampedArray | number[], breite: number): BildErgebnis {
  const n = daten.length / 4;
  const hoehe = n / breite;
  // 0 = ok, 1 = Dreier-Mischung, 2 = fremd
  const art = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    const r = daten[i * 4];
    const g = daten[i * 4 + 1];
    const b = daten[i * 4 + 2];
    if (!farbeErlaubt(r, g, b)) art[i] = dreierMischung(r, g, b) ? 1 : 2;
  }
  // Dreier-Mischungen, die eine 2×2-Fläche bilden, sind keine Kante mehr
  const flaeche = new Uint8Array(n);
  for (let y = 0; y < hoehe - 1; y++)
    for (let x = 0; x < breite - 1; x++) {
      const i = y * breite + x;
      if (art[i] && art[i + 1] && art[i + breite] && art[i + breite + 1]) {
        flaeche[i] = flaeche[i + 1] = flaeche[i + breite] = flaeche[i + breite + 1] = 1;
      }
    }
  const zaehler = new Map<number, { anzahl: number; x: number; y: number }>();
  let falsch = 0;
  let kanten = 0;
  for (let i = 0; i < n; i++) {
    if (!art[i]) continue;
    if (art[i] === 1 && !flaeche[i]) {
      kanten++;
      continue;
    }
    falsch++;
    const k = (daten[i * 4] << 16) | (daten[i * 4 + 1] << 8) | daten[i * 4 + 2];
    const e = zaehler.get(k);
    if (e) e.anzahl++;
    else zaehler.set(k, { anzahl: 1, x: i % breite, y: Math.floor(i / breite) });
  }
  const beispiele = [...zaehler.entries()]
    .sort((a, b) => b[1].anzahl - a[1].anzahl)
    .slice(0, 5)
    .map(([k, e]) => ({ farbe: `#${k.toString(16).padStart(6, '0')}`, ...e }));
  return { pixel: n, falsch, kanten, beispiele };
}
