/**
 * Leben (T-104): Spiele laufen endlos, bis alle Leben weg sind.
 * Ein Spiel ruft nur `k.leben.verlieren(x, y)`; Anzeige, Effekte, Schonzeit und Rundenende macht die Hülle.
 */

/** so viele Leben, wenn das Spiel nichts angibt */
export const LEBEN_STANDARD = 3;
/** nach einem Verlust: so lange wirkt verlieren() nicht */
export const SCHONZEIT = 1.0;
/** bei 0 Leben: so lange läuft das Bild noch, dann kommt die Ende-Tafel */
export const ENDE_PAUSE = 0.8;

/** Was ein Spiel über den Kontext sieht */
export interface LebenRuf {
  /** ein Leben verlieren (Ort für die Effekte, optional); in der Schonzeit und bei 0 wirkungslos */
  verlieren(x?: number, y?: number): void;
  readonly anzahl: number;
  readonly max: number;
  /** true in der Schonzeit nach einem Verlust */
  readonly geschuetzt: boolean;
}

export class Leben implements LebenRuf {
  anzahl: number;
  readonly max: number;
  private schutz = 0;
  /** Zeit seit dem letzten Verlust (für das Platzen in der Anzeige) */
  seitVerlust = 99;

  constructor(
    max = LEBEN_STANDARD,
    /** wird bei jedem echten Verlust gerufen (anzahl ist schon gesenkt) */
    private beiVerlust: (x: number | undefined, y: number | undefined, rest: number) => void = () => {},
  ) {
    this.max = Math.max(1, Math.floor(max));
    this.anzahl = this.max;
  }

  get geschuetzt(): boolean {
    return this.schutz > 0;
  }

  get leer(): boolean {
    return this.anzahl <= 0;
  }

  verlieren(x?: number, y?: number): void {
    if (this.schutz > 0 || this.anzahl <= 0) return;
    this.anzahl--;
    this.schutz = SCHONZEIT;
    this.seitVerlust = 0;
    this.beiVerlust(x, y, this.anzahl);
  }

  schritt(dt: number): void {
    this.schutz = Math.max(0, this.schutz - dt);
    this.seitVerlust += dt;
  }
}
