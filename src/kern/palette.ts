/** Die einzige Stelle mit Farbwerten (Konzept Abschnitt 4). Jede Farbe hat in jedem Spiel dieselbe Bedeutung. */
export const PALETTE = {
  /** Grund */
  nacht: '#0E1020',
  /** Flächen, Boden, Tafeln */
  tiefe: '#1B1F3A',
  /** Rahmen, ruhende Teile */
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

/**
 * Farben NUR für die Spielfigur und den Schrank (Körper, Auge, Kopfbedeckung, Hose, Auto), Entscheidung Nutzer 31.12.2026.
 * Zwei eigene Töne (Violett, Orange) kommen dazu; alle anderen sind Palettenfarben. Das Prüfwerkzeug erlaubt
 * FIGUR_PALETTE nur in src/kern/figur.ts, src/schrank/ und dem Figur-Bogen.
 */
export const FIGUR_PALETTE = {
  cyan: PALETTE.spieler,
  hell: PALETTE.hell,
  violett: '#9B7BFF',
  orange: '#FF9F43',
  gold: PALETTE.gold,
  // eigene Töne: nicht gleich „gut“ (Grün) und „gefahr“ (Pink), sonst sähe die Figur wie ein Ziel oder Hindernis aus
  gruen: '#B6F04A',
  pink: '#FF9ED2',
  dunkelblau: PALETTE.linie,
  nacht: PALETTE.nacht,
} as const;

export type FigurFarbe = keyof typeof FIGUR_PALETTE;
export const FIGUR_FARBEN = Object.keys(FIGUR_PALETTE) as FigurFarbe[];

/** Figur-Farbe als [r, g, b] */
export function figurRgb(f: FigurFarbe): [number, number, number] {
  const h = FIGUR_PALETTE[f];
  return [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
}

/** Helligkeit 0–1 (für Lesbarkeit: Auge muss sich vom Körper abheben) */
export function figurHelligkeit(f: FigurFarbe): number {
  const [r, g, b] = figurRgb(f);
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255;
}
