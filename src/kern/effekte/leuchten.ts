import { type Farbe, farbe } from '../palette';
import type { Grafik } from '../buehne';

const GROESSE = 128;
const cache = new Map<Farbe, HTMLCanvasElement | OffscreenCanvas>();

/** Vorberechneter weicher Lichtfleck je Farbe (einmal erzeugt, dann nur noch kopiert: schnell). */
function fleck(f: Farbe): HTMLCanvasElement | OffscreenCanvas | null {
  const da = cache.get(f);
  if (da) return da;
  let c: HTMLCanvasElement | OffscreenCanvas;
  if (typeof OffscreenCanvas !== 'undefined') c = new OffscreenCanvas(GROESSE, GROESSE);
  else if (typeof document !== 'undefined') {
    c = document.createElement('canvas');
    c.width = GROESSE;
    c.height = GROESSE;
  } else return null;
  const g = c.getContext('2d') as CanvasRenderingContext2D | null;
  if (!g) return null;
  const h = GROESSE / 2;
  const v = g.createRadialGradient(h, h, 0, h, h, h);
  v.addColorStop(0, farbe(f, 0.55));
  v.addColorStop(0.35, farbe(f, 0.22));
  v.addColorStop(0.7, farbe(f, 0.06));
  v.addColorStop(1, farbe(f, 0));
  g.fillStyle = v;
  g.fillRect(0, 0, GROESSE, GROESSE);
  cache.set(f, c);
  return c;
}

/** Zeichnet ein Leuchten (additiv). radius = halbe Breite des Lichtflecks in Bühnen-Pixeln. */
export function leuchten(g: Grafik, x: number, y: number, radius: number, f: Farbe, staerke = 1): void {
  if (staerke <= 0 || radius <= 0) return;
  const bild = fleck(f);
  if (!bild) return;
  g.save();
  g.globalCompositeOperation = 'lighter';
  g.globalAlpha = Math.min(1, staerke);
  g.drawImage(bild as CanvasImageSource, x - radius, y - radius, radius * 2, radius * 2);
  g.restore();
}
