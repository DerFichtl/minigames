import { PALETTE } from '../palette';
import type { Grafik } from '../buehne';
import { BREITE, HOEHE } from '../buehne';
import { easing } from './federn';

/**
 * Kreis-Blende für Übergänge: schließt sich zu einem Punkt, dann wird umgeschaltet, dann öffnet sie sich.
 * Zwischen Map, Titel, Spiel und Ende.
 */
export class KreisBlende {
  /** 0 = offen, 1 = ganz zu */
  zu = 0;
  private richtung: -1 | 0 | 1 = 0;
  private mitte = { x: BREITE / 2, y: HOEHE / 2 };
  private wennZu: (() => void) | null = null;
  constructor(private dauer = 0.35) {}

  get aktiv(): boolean {
    return this.richtung !== 0 || this.zu > 0;
  }

  /** schließen, `dann` umschalten, wieder öffnen. Ohne Effekte: sofort umschalten. */
  uebergang(dann: () => void, x = BREITE / 2, y = HOEHE / 2, sofort = false): void {
    if (sofort) {
      dann();
      this.zu = 0;
      this.richtung = 0;
      return;
    }
    this.mitte = { x, y };
    this.wennZu = dann;
    this.richtung = 1;
  }

  /** nur öffnen (z. B. beim Laden der Seite) */
  oeffnen(): void {
    this.zu = 1;
    this.richtung = -1;
  }

  schritt(dt: number): void {
    if (this.richtung === 0) return;
    this.zu += (this.richtung * dt) / this.dauer;
    if (this.zu >= 1) {
      this.zu = 1;
      const f = this.wennZu;
      this.wennZu = null;
      f?.();
      this.richtung = -1;
    } else if (this.zu <= 0) {
      this.zu = 0;
      this.richtung = 0;
    }
  }

  zeichnen(g: Grafik): void {
    if (this.zu <= 0) return;
    const max = Math.hypot(Math.max(this.mitte.x, BREITE - this.mitte.x), Math.max(this.mitte.y, HOEHE - this.mitte.y));
    const r = max * (1 - easing.reinRaus(this.zu));
    g.save();
    g.fillStyle = PALETTE.nacht;
    g.beginPath();
    g.rect(-20, -20, BREITE + 40, HOEHE + 40);
    if (r > 0.5) g.arc(this.mitte.x, this.mitte.y, r, 0, Math.PI * 2, true);
    g.fill('evenodd');
    g.restore();
  }
}
