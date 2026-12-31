import type { Grafik } from '../../kern/buehne';
import { easing, Feder, klemmen, type Effekte } from '../../kern/effekte';
import { kasten, kreis } from '../../kern/formen';
import { PALETTE } from '../../kern/palette';
import { OEFFNEN, restZeit, SCHACHT_B, SCHACHT_O, SCHACHT_U, schachtX, STUFEN, stufeY, type Zustand } from './logik';

const STIFT_B = 24;
const KOERPER_O = 80;
const KOERPER_U = 300;

/** Was nur fürs Aussehen zählt, getrennt von den Regeln. */
export interface Ansicht {
  /** je Stift: Federn beim Verstellen */
  federn: Feder[];
  /** Auswahlrahmen gleitet */
  rahmenX: number;
}

export function neueAnsicht(): Ansicht {
  return { federn: Array.from({ length: 4 }, () => new Feder(0, 600, 16)), rahmenX: 260 };
}

export function ansichtSchritt(a: Ansicht, z: Zustand, dt: number): void {
  for (const f of a.federn) f.schritt(dt);
  const ziel = schachtX(z.auswahl, z.stifte.length);
  a.rahmenX += (ziel - a.rahmenX) * (1 - Math.pow(1e-12, dt));
}

/** Schlüssel einschieben (Anfang) bzw. Bügel öffnen (Ende): 0–1 */
function einschub(z: Zustand): number {
  return z.phase === 'stellen' ? easing.raus(klemmen(z.phaseZeit / 0.25, 0, 1)) : 1;
}

export function zeichnen(g: Grafik, z: Zustand, a: Ansicht, fx: Effekte): void {
  const n = z.stifte.length;
  const links = schachtX(0, n) - 50;
  const rechts = schachtX(n - 1, n) + 50;
  const offen = z.phase === 'oeffnen' ? easing.zurueck(klemmen(z.phaseZeit / (OEFFNEN * 0.6), 0, 1)) : 0;

  // Bügel: dickes U über dem Schlosskörper, springt beim Öffnen hoch und wird golden
  const bm = (links + rechts) / 2;
  const bh = 18 * offen;
  const br = 44;
  const by = KOERPER_O - 4;
  g.strokeStyle = offen > 0 ? PALETTE.gold : PALETTE.linie;
  g.lineWidth = 16;
  g.lineCap = 'butt';
  g.beginPath();
  g.moveTo(bm - br, KOERPER_O + 10 - bh);
  g.lineTo(bm - br, by - bh);
  g.arc(bm, by - bh, br, Math.PI, 0);
  // rechte Seite: offen schwenkt sie aus dem Körper heraus (kürzer)
  g.lineTo(bm + br, offen > 0 ? by - bh + 14 : KOERPER_O + 10);
  g.stroke();
  if (offen > 0) fx.leuchten(g, bm, by - 30 - bh, 80, 'gold', 0.6 * (1 - klemmen(z.phaseZeit / OEFFNEN, 0, 1)));

  // Körper
  // Rand pink, wenn die Zeit abgelaufen ist (Schloss bleibt zu)
  g.fillStyle = z.phase === 'zu' ? PALETTE.gefahr : PALETTE.linie;
  kasten(g, links, KOERPER_O, rechts - links, KOERPER_U - KOERPER_O, 16);
  g.fillStyle = PALETTE.tiefe;
  kasten(g, links + 4, KOERPER_O + 4, rechts - links - 8, KOERPER_U - KOERPER_O - 8, 12);

  // Schächte mit Stufen-Marken
  for (let i = 0; i < n; i++) {
    const x = schachtX(i, n);
    g.fillStyle = PALETTE.nacht;
    kasten(g, x - SCHACHT_B / 2, SCHACHT_O - 8, SCHACHT_B, SCHACHT_U - SCHACHT_O + 34, 8);
    g.fillStyle = PALETTE.linie;
    for (let s = 1; s <= STUFEN; s++) {
      g.fillRect(x - SCHACHT_B / 2, stufeY(s) - 2, 6, 4);
      g.fillRect(x + SCHACHT_B / 2 - 6, stufeY(s) - 2, 6, 4);
    }
  }

  // Schlüssel: Griff links, Bart unten, je Schacht ein Zahn bis zur Zielhöhe; schiebt sich beim neuen Schloss hinein
  const dx = (einschub(z) - 1) * 220;
  g.save();
  g.fillStyle = PALETTE.gold;
  const bartL = links - 60 + dx;
  kasten(g, bartL, SCHACHT_U, rechts - 30 - bartL, 20, 4);
  // Zähne nur im Schlosskörper sichtbar (sie gleiten beim Einschieben hinein)
  g.save();
  g.beginPath();
  g.rect(links + 4, 0, rechts - links - 8, SCHACHT_U + 2);
  g.clip();
  for (let i = 0; i < n; i++) {
    const x = schachtX(i, n) + dx;
    const y = stufeY(z.zaehne[i]);
    kasten(g, x - STIFT_B / 2, y, STIFT_B, SCHACHT_U - y + 4, 4);
  }
  g.restore();
  kreis(g, links - 70 + dx, SCHACHT_U + 10, 24);
  g.fillStyle = PALETTE.nacht;
  kreis(g, links - 70 + dx, SCHACHT_U + 10, 9);
  g.restore();

  // Stifte: hängen von oben, Unterkante = Stufe; passt = grün, steckt zu tief = Überstand pink
  for (let i = 0; i < n; i++) {
    const x = schachtX(i, n);
    const unten = stufeY(z.stifte[i]) - a.federn[i].wert * 6;
    const zahn = stufeY(z.zaehne[i]);
    const passt = z.stifte[i] === z.zaehne[i];
    if (passt) fx.leuchten(g, x, unten, 40, 'gut', 0.6);
    g.fillStyle = passt || z.phase === 'oeffnen' ? PALETTE.gut : PALETTE.spieler;
    kasten(g, x - STIFT_B / 2, SCHACHT_O - 8, STIFT_B, unten - SCHACHT_O + 8, 4);
    if (!passt && unten > zahn && dx === 0) {
      g.fillStyle = PALETTE.gefahr;
      kasten(g, x - STIFT_B / 2, zahn, STIFT_B, unten - zahn, 4);
    }
  }

  // Zeit für dieses Schloss: Balken unter dem Schloss, wird kürzer, im letzten Drittel pink
  const t = restZeit(z);
  g.fillStyle = PALETTE.linie;
  kasten(g, 200, 314, 240, 8, 4);
  if (t > 0.01) {
    g.fillStyle = t < 0.33 ? PALETTE.gefahr : PALETTE.hell;
    kasten(g, 200, 314, Math.max(8, 240 * t), 8, 4);
  }

  // Auswahlrahmen
  if (z.phase === 'stellen') {
    g.strokeStyle = PALETTE.spieler;
    g.lineWidth = 4;
    g.beginPath();
    g.roundRect(a.rahmenX - SCHACHT_B / 2 - 8, SCHACHT_O - 16, SCHACHT_B + 16, SCHACHT_U - SCHACHT_O + 50, 12);
    g.stroke();
  }
}

/** Symbol für Titel-Tafel und Map: Vorhängeschloss mit Bügel, drei Stifte, Schlüsselzähne (etwa 80 × 80) */
export function symbol(g: Grafik): void {
  g.strokeStyle = PALETTE.linie;
  g.lineWidth = 10;
  g.beginPath();
  g.moveTo(-22, -8);
  g.lineTo(-22, -22);
  g.arc(0, -22, 22, Math.PI, 0);
  g.lineTo(22, -8);
  g.stroke();
  g.fillStyle = PALETTE.linie;
  kasten(g, -38, -10, 76, 52, 8);
  g.fillStyle = PALETTE.tiefe;
  kasten(g, -34, -6, 68, 44, 6);
  const hoehen = [16, 8, 22];
  hoehen.forEach((h, i) => {
    const x = -20 + i * 20;
    g.fillStyle = i === 1 ? PALETTE.spieler : PALETTE.gut;
    kasten(g, x - 6, -4, 12, 30 - h - (i === 1 ? 8 : 0), 3);
    g.fillStyle = PALETTE.gold;
    kasten(g, x - 6, 26 - h, 12, h + 6, 3);
  });
}
