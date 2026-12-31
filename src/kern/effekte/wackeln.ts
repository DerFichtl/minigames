import type { Grafik } from '../buehne';

/** Bildschirm-Wackeln mit Abklingen („Trauma“-Modell): Stärke wächst quadratisch mit dem Trauma. */
export class Wackeln {
  trauma = 0;
  private zeit = 0;
  /** Stufe 1 = leicht (Landung), 2 = mittel (Fehler), 3 = stark (großes Ereignis) */
  stoss(stufe: 1 | 2 | 3): void {
    this.trauma = Math.min(1, this.trauma + [0, 0.3, 0.5, 0.8][stufe]);
  }
  schritt(dt: number): void {
    this.zeit += dt;
    this.trauma = Math.max(0, this.trauma - dt * 1.8);
  }
  /** Versatz in Bühnen-Pixeln; glatt (überlagerte Sinus) statt zufällig, damit nichts flimmert */
  versatz(): { x: number; y: number; winkel: number } {
    const s = this.trauma * this.trauma;
    if (s <= 0) return { x: 0, y: 0, winkel: 0 };
    const t = this.zeit * 40;
    return {
      x: 10 * s * (Math.sin(t * 1.0) * 0.6 + Math.sin(t * 2.3 + 1.3) * 0.4),
      y: 8 * s * (Math.sin(t * 1.3 + 0.7) * 0.6 + Math.sin(t * 2.9 + 2.1) * 0.4),
      winkel: 0.012 * s * Math.sin(t * 0.9 + 0.4),
    };
  }
  anwenden(g: Grafik): void {
    const v = this.versatz();
    if (v.x === 0 && v.y === 0) return;
    g.translate(320 + v.x, 180 + v.y);
    g.rotate(v.winkel);
    g.translate(-320, -180);
  }
}
