import type { Grafik } from '../kern/buehne';
import { kasten } from '../kern/formen';
import { PALETTE } from '../kern/palette';

/** Kennung des Schrank-Ortes auf der Map */
export const SCHRANK = 'schrank';

/** Symbol für den Schrank-Ort (wie Spiel-Symbole etwa 80 × 80, Mitte 0,0): Kleiderbügel mit einer goldenen Kappe */
export function schrankSymbol(g: Grafik): void {
  g.strokeStyle = PALETTE.hell;
  g.lineWidth = 8;
  g.lineJoin = 'round';
  // Haken
  g.beginPath();
  g.arc(0, -30, 9, Math.PI, Math.PI * 2.1);
  g.moveTo(0, -21);
  g.lineTo(0, -12);
  g.stroke();
  // Bügel
  g.beginPath();
  g.moveTo(0, -12);
  g.lineTo(-38, 8);
  g.lineTo(38, 8);
  g.closePath();
  g.stroke();
  // Kappe am Bügel
  g.fillStyle = PALETTE.gold;
  kasten(g, -18, 16, 36, 18, 9);
  kasten(g, 12, 26, 20, 8, 4);
}
