import type { Grafik } from './buehne';

/** Einfache große Formen, gemeinsam für Spiele, Effekte und Hülle (füllt mit dem gesetzten fillStyle). */

export function kasten(g: Grafik, x: number, y: number, b: number, h: number, ecke = 4): void {
  g.beginPath();
  g.roundRect(x, y, b, h, ecke);
  g.fill();
}

export function kreis(g: Grafik, x: number, y: number, r: number): void {
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  g.fill();
}

/** Fünfzackiger Stern, r = äußerer Radius */
export function stern(g: Grafik, x: number, y: number, r: number): void {
  g.beginPath();
  for (let i = 0; i < 10; i++) {
    const w = -Math.PI / 2 + (i * Math.PI) / 5;
    const rr = i % 2 === 0 ? r : r * 0.48;
    const px = x + Math.cos(w) * rr;
    const py = y + Math.sin(w) * rr;
    if (i === 0) g.moveTo(px, py);
    else g.lineTo(px, py);
  }
  g.closePath();
  g.fill();
}

/** Pluszeichen aus zwei Balken (Breite 6) */
export function plus(g: Grafik, x: number, y: number, r: number): void {
  g.beginPath();
  g.roundRect(x - r, y - 3, r * 2, 6, 2);
  g.roundRect(x - 3, y - r, 6, r * 2, 2);
  g.fill();
}

export function minus(g: Grafik, x: number, y: number, r: number): void {
  g.beginPath();
  g.roundRect(x - r, y - 3, r * 2, 6, 2);
  g.fill();
}

/** Münze: Kreis mit senkrechtem Schlitz (4 px breit) */
export function muenze(g: Grafik, x: number, y: number, r: number, aussen: string, innen: string): void {
  g.fillStyle = aussen;
  kreis(g, x, y, r);
  g.fillStyle = innen;
  g.beginPath();
  g.roundRect(x - 2, y - r * 0.5, 4, r, 2);
  g.fill();
}

/** Dreieck mit Spitze nach oben */
export function dreieck(g: Grafik, x: number, y: number, r: number): void {
  g.beginPath();
  g.moveTo(x, y - r);
  g.lineTo(x + r * 0.95, y + r * 0.7);
  g.lineTo(x - r * 0.95, y + r * 0.7);
  g.closePath();
  g.fill();
}
