import type { Grafik } from '../kern/buehne';
import { hintergrund } from '../kern/effekte';
import type { Eingabe } from '../kern/eingabe';
import { aktuellesAussehen, type Aussehen, setzeAussehen } from '../kern/figur';
import { kasten } from '../kern/formen';
import { tafel, text } from '../kern/huelle';
import { PALETTE } from '../kern/palette';
import { buggy, goKart, kleinwagen } from '../spiele/spurwechsel/autos';

/** Auto-Entwürfe (?autos): drei Autos von oben groß, darunter in Spielgröße in verschiedenen Farben und mit Kopfbedeckung. */
const ENTWUERFE: [string, (g: Grafik) => void][] = [
  ['A  Kleinwagen', (g) => kleinwagen(g)],
  ['B  Go-Kart (im Spiel)', (g) => goKart(g)],
  ['C  Buggy', (g) => buggy(g)],
];
const BEISPIELE: Partial<Aussehen>[] = [
  { autoFarbe: 'hell' },
  { autoFarbe: 'orange', kopf: 'kappe', kopfFarbe: 'hell' },
  { autoFarbe: 'violett', koerper: 'gold', kopf: 'krone', kopfFarbe: 'gold' },
  { autoFarbe: 'gruen', koerper: 'pink', kopf: 'antenne', kopfFarbe: 'gold' },
];

export class Autos {
  schritt(_e: Eingabe): void {}

  zeichnen(g: Grafik): void {
    const vorher = aktuellesAussehen();
    hintergrund(g, true);
    tafel(g, 8, 8, 624, 344);
    text(g, 'Spurwechsel: Auto-Entwürfe von oben', 320, 28, 15, 'hell', 'center', 0.8);
    ENTWUERFE.forEach(([name, auto], i) => {
      const x = 110 + i * 210;
      // Straße als Untergrund
      g.fillStyle = PALETTE.tiefe;
      kasten(g, x - 90, 56, 180, 120, 10);
      g.save();
      g.translate(x, 116);
      g.scale(2.6, 2.6);
      setzeAussehen({ autoFarbe: 'hell' });
      auto(g);
      g.restore();
      text(g, name, x, 192, 13, i === 1 ? 'spieler' : 'hell', 'center', 0.9);
      // Spielgröße, vier Farben
      BEISPIELE.forEach((a, k) => {
        setzeAussehen(a);
        g.save();
        g.translate(x - 66 + k * 44, 250 + (k % 2) * 48);
        auto(g);
        g.restore();
      });
    });
    text(g, 'Farben und Kopfbedeckung aus dem Schrank', 320, 336, 11, 'hell', 'center', 0.6);
    setzeAussehen(vorher);
  }
}
