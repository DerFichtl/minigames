import type { Grafik } from '../kern/buehne';
import { Effekte, hintergrund } from '../kern/effekte';
import type { Eingabe } from '../kern/eingabe';
import { FigurBewegung, type FigurAnsicht, type Stimmung, zeichneBewegteFigur, zeichneFigur } from '../kern/figur';
import { kasten } from '../kern/formen';
import { tafel, text } from '../kern/huelle';
import { PALETTE } from '../kern/palette';
import { DT } from '../kern/schleife';

/**
 * Figur-Bogen (?figur): alle Ansichten und Stimmungen der gemeinsamen Spielfigur, dazu Größen
 * und die Bewegungen (Blinzeln, Landen, Jubel, Ärger). Prüfpunkt für den Stil der Figur.
 */
export class FigurBogen {
  private fx: Effekte;
  private zeit = 0;
  private bew = { landen: new FigurBewegung(), jubel: new FigurBewegung(), aerger: new FigurBewegung(), blinzeln: new FigurBewegung() };

  constructor(effekteAn: boolean, startwert: number) {
    this.fx = new Effekte(effekteAn, startwert);
  }

  schritt(_e: Eingabe): void {
    this.zeit += DT;
    for (const b of Object.values(this.bew)) b.schritt(DT);
    // alle 1,2 s neu auslösen
    if (Math.floor(this.zeit / 1.2) !== Math.floor((this.zeit - DT) / 1.2)) {
      this.bew.landen.landen(4);
      this.bew.jubel.jubeln(0.7);
      this.bew.aerger.aergern(0.6);
    }
  }

  zeichnen(g: Grafik): void {
    hintergrund(g, this.fx.an);
    tafel(g, 16, 16, 608, 328);
    text(g, 'Spielfigur', 320, 40, 18, 'hell', 'center', 0.8);

    // Reihe 1: Ansichten × Stimmungen
    const reihe1: [FigurAnsicht, Stimmung, string][] = [
      ['seite', 'normal', 'Seite'],
      ['seite', 'freut', 'freut sich'],
      ['seite', 'aergert', 'ärgert sich'],
      ['vorne', 'normal', 'Vorne'],
      ['vorne', 'freut', 'freut sich'],
      ['vorne', 'aergert', 'ärgert sich'],
      ['oben', 'normal', 'Von oben'],
    ];
    reihe1.forEach(([ansicht, stimmung, name], i) => {
      const x = 70 + i * 83;
      this.fx.leuchten(g, x, 100, 44, 'spieler', 0.4);
      zeichneFigur(g, { x, y: ansicht === 'oben' ? 100 : 120, groesse: 40, ansicht, stimmung });
      text(g, name, x, 146, 12, 'hell', 'center', 0.7);
    });

    // Reihe 2: Größen (Map 16, Spiel 30, Titel 60), Blick links, Blinzeln
    const groessen: [number, string][] = [
      [16, 'Map 16'],
      [30, 'Spiel 30'],
      [60, 'Titel 60'],
    ];
    groessen.forEach(([s, name], i) => {
      const x = 70 + i * 90;
      zeichneFigur(g, { x, y: 236, groesse: s });
      text(g, name, x, 256, 12, 'hell', 'center', 0.7);
    });
    zeichneFigur(g, { x: 340, y: 236, groesse: 40, blick: -1 });
    text(g, 'Blick links', 340, 256, 12, 'hell', 'center', 0.7);
    zeichneFigur(g, { x: 420, y: 236, groesse: 40, ansicht: 'vorne', blinzeln: 1 });
    text(g, 'blinzelt', 420, 256, 12, 'hell', 'center', 0.7);
    zeichneFigur(g, { x: 500, y: 236, groesse: 40, deckkraft: 0.5 });
    text(g, 'geschützt', 500, 256, 12, 'hell', 'center', 0.7);

    // Reihe 3: Bewegungen (laufen live)
    g.fillStyle = PALETTE.linie;
    kasten(g, 40, 318, 560, 4, 2);
    const bew: [FigurBewegung, FigurAnsicht, string][] = [
      [this.bew.landen, 'seite', 'Landen'],
      [this.bew.jubel, 'vorne', 'Jubel'],
      [this.bew.aerger, 'vorne', 'Ärger'],
      [this.bew.blinzeln, 'vorne', 'Blinzeln'],
    ];
    bew.forEach(([b, ansicht, name], i) => {
      const x = 90 + i * 140;
      zeichneBewegteFigur(g, { x, y: 318, groesse: 34, ansicht }, b);
      text(g, name, x + 26, 300, 12, 'hell', 'left', 0.7);
    });
  }
}
