/**
 * Orte auf der Map: Reihenfolge, Preise und Mindest-Level (Entscheidung Projektleitung 31.12.2026).
 * Hier ändern, wenn die Wirtschaft zu langsam oder zu schnell ist. Ein Ort erscheint nur, wenn es sein Spiel gibt.
 * Rechnung 31.12. (Test „Wirtschaft“ in logik.test.ts): mit 0–6 eingesammelten Münzen je Runde bremst meist das Level,
 * im Schnitt 3,3–3,4 Runden je neues Spiel (sehr gute Spieler 2,5). Höhere Preise würden nur noch langsamer machen.
 */
import type { Preis } from '../kern/speicher';

export const PREISE: Preis[] = [
  { id: 'stapeln', preis: 0, minLevel: 1 },
  { id: 'stopp', preis: 0, minLevel: 1 },
  { id: 'schnelltaste', preis: 3, minLevel: 1 },
  { id: 'fangmich', preis: 4, minLevel: 2 },
  { id: 'klickjagd', preis: 5, minLevel: 2 },
  { id: 'springen', preis: 6, minLevel: 3 },
  { id: 'spurwechsel', preis: 7, minLevel: 3 },
  { id: 'ausweichen', preis: 8, minLevel: 4 },
  { id: 'auffangen', preis: 9, minLevel: 4 },
  { id: 'merken', preis: 10, minLevel: 5 },
  { id: 'farbwort', preis: 11, minLevel: 5 },
  { id: 'luecken', preis: 12, minLevel: 6 },
  { id: 'anders', preis: 13, minLevel: 6 },
  { id: 'schloss', preis: 14, minLevel: 7 },
];

/** Schrank (Figur-Teile kaufen und anziehen): kein Spiel, immer offen, kommt ans Ende des Weges (nächster freier Platz) */
export const SCHRANK_PREIS: Preis = { id: 'schrank', preis: 0, minLevel: 1 };

/**
 * Plätze auf der Insel (Bühne 640 × 360, oben 50 px für die Leiste), als Schlange in drei Reihen;
 * so gewählt, dass die Insel samt Uferring ganz sichtbar bleibt (Rand 64 px um den Weg).
 * Der n-te sichtbare Ort bekommt den n-ten Platz, damit der Weg auch mit weniger Spielen geschlossen bleibt.
 */
export const PLAETZE: { x: number; y: number }[] = [
  { x: 90, y: 120 },
  { x: 205, y: 120 },
  { x: 320, y: 120 },
  { x: 435, y: 120 },
  { x: 550, y: 120 },
  { x: 550, y: 200 },
  { x: 435, y: 200 },
  { x: 320, y: 200 },
  { x: 205, y: 200 },
  { x: 90, y: 200 },
  { x: 90, y: 280 },
  { x: 205, y: 280 },
  { x: 320, y: 280 },
  { x: 435, y: 280 },
  // 15. Platz: Schrank
  { x: 550, y: 280 },
];
