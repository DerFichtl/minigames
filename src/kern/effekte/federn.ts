/** Weiche Übergänge (Easing), alle für t in [0, 1]. */
export const easing = {
  linear: (t: number) => t,
  rein: (t: number) => t * t * t,
  raus: (t: number) => 1 - Math.pow(1 - t, 3),
  reinRaus: (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  /** schießt leicht über das Ziel und kommt zurück */
  zurueck: (t: number) => {
    const c = 1.70158;
    return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2);
  },
  /** federt elastisch ein */
  elastisch: (t: number) =>
    t <= 0 ? 0 : t >= 1 ? 1 : Math.pow(2, -10 * t) * Math.sin((t * 10 - 0.75) * ((2 * Math.PI) / 3)) + 1,
};

export const klemmen = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
export const mischen = (a: number, b: number, t: number) => a + (b - a) * t;

/**
 * Gedämpfte Feder: Wert strebt zum Ziel und schwingt nach.
 * Für Stauchen und Strecken (Squash & Stretch): `stoss()` gibt einen Impuls, `wert` pendelt um 0 zurück.
 */
export class Feder {
  wert: number;
  tempo = 0;
  constructor(
    public ziel = 0,
    public haerte = 320,
    public daempfung = 18,
  ) {
    this.wert = ziel;
  }
  stoss(impuls: number): void {
    this.tempo += impuls;
  }
  schritt(dt: number): void {
    const kraft = (this.ziel - this.wert) * this.haerte - this.tempo * this.daempfung;
    this.tempo += kraft * dt;
    this.wert += this.tempo * dt;
    if (Math.abs(this.wert - this.ziel) < 0.0005 && Math.abs(this.tempo) < 0.005) {
      this.wert = this.ziel;
      this.tempo = 0;
    }
  }
  /** Skalierung für Squash & Stretch: [breite, höhe], Fläche bleibt gleich */
  quetschung(): [number, number] {
    const s = klemmen(this.wert, -0.45, 0.45);
    return [1 + s, 1 / (1 + s)];
  }
}
