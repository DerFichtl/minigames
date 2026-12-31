/** Feste Schrittweite: 60 Schritte pro Sekunde, gezeichnet so oft der Browser will (Konzept Abschnitt 7). */
export const SCHRITTE_PRO_SEKUNDE = 60;
export const DT = 1 / SCHRITTE_PRO_SEKUNDE;
const MAX_AUFHOLEN = 8;

export interface Uhr {
  /** gesammelte Zeit, die noch nicht in Schritte umgesetzt ist */
  rest: number;
}

/** Wie viele feste Schritte für die vergangene Zeit fällig sind (höchstens 8, danach wird Zeit verworfen). */
export function faelligeSchritte(uhr: Uhr, vergangen: number): number {
  uhr.rest += Math.min(Math.max(vergangen, 0), 0.25);
  let n = 0;
  while (uhr.rest >= DT && n < MAX_AUFHOLEN) {
    uhr.rest -= DT;
    n++;
  }
  if (n === MAX_AUFHOLEN) uhr.rest = 0;
  return n;
}

export interface Schleife {
  stoppen(): void;
}

/** Startet die Schleife mit requestAnimationFrame. */
export function starteSchleife(schritt: () => void, zeichnen: () => void): Schleife {
  const uhr: Uhr = { rest: 0 };
  let zuletzt = performance.now();
  let aktiv = true;
  const takt = (jetzt: number) => {
    if (!aktiv) return;
    const n = faelligeSchritte(uhr, (jetzt - zuletzt) / 1000);
    zuletzt = jetzt;
    for (let i = 0; i < n; i++) schritt();
    zeichnen();
    requestAnimationFrame(takt);
  };
  requestAnimationFrame(takt);
  return {
    stoppen() {
      aktiv = false;
    },
  };
}
