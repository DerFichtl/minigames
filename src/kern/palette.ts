/** Die einzige Stelle mit Farbwerten (Konzept Abschnitt 4). Jede Farbe hat in jedem Spiel dieselbe Bedeutung. */
export const PALETTE = {
  /** Grund */
  nacht: '#0E1020',
  /** Flächen, Boden, Tafeln */
  tiefe: '#1B1F3A',
  /** Raster, Rahmen, ruhende Teile */
  linie: '#2E3560',
  /** Schrift, neutrale Objekte */
  hell: '#F2F4FF',
  /** was der Spieler steuert */
  spieler: '#3FE0FF',
  /** Belohnung, Münzen, „perfekt“ */
  gold: '#FFD23F',
  /** Gefahr, Fehler */
  gefahr: '#FF4F8B',
  /** Erfolg, Ziel erreicht */
  gut: '#4BFF9A',
} as const;

export type Farbe = keyof typeof PALETTE;
export const FARBEN = Object.keys(PALETTE) as Farbe[];

/** Farbe als [r, g, b] (0–255). */
export function rgb(f: Farbe): [number, number, number] {
  const h = PALETTE[f];
  return [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
}

/** Farbe mit Deckkraft als CSS-Wert. */
export function farbe(f: Farbe, deckkraft = 1): string {
  if (deckkraft >= 1) return PALETTE[f];
  const [r, g, b] = rgb(f);
  return `rgba(${r},${g},${b},${Math.max(0, deckkraft).toFixed(3)})`;
}
