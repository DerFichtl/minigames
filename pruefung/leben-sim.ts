/**
 * Leben wie in der Hülle nachgebildet (für Logik-Tests ohne Hülle): 3 Leben, Schonzeit 1,0 s nach einem Verlust.
 * Verbindlich laut Projektleitung: MiniSpiel.leben (Standard 3), Kontext.leben.verlieren(), Schonzeit 1,0 s, Ende bei 0.
 */
export const SCHONZEIT = 1;

export class LebenSim {
  leben: number;
  verloren = 0;
  private schutz = 0;
  constructor(public readonly max = 3) {
    this.leben = max;
  }
  schritt(dt: number): void {
    this.schutz = Math.max(0, this.schutz - dt);
  }
  /** true, wenn wirklich ein Leben verloren ging (nicht in der Schonzeit) */
  verlieren(): boolean {
    if (this.schutz > 0 || this.leben <= 0) return false;
    this.leben--;
    this.verloren++;
    this.schutz = SCHONZEIT;
    return true;
  }
  get aus(): boolean {
    return this.leben <= 0;
  }
}
