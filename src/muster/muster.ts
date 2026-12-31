import type { Grafik } from '../kern/buehne';
import { Effekte, Feder, hintergrund, KreisBlende } from '../kern/effekte';
import type { Eingabe } from '../kern/eingabe';
import { dreieck, kasten, kreis, muenze, stern } from '../kern/formen';
import { endeTafelZeichnen, knopf, tafel } from '../kern/huelle';
import { PALETTE } from '../kern/palette';
import { DT } from '../kern/schleife';
import { neuerStand, rundeAbrechnen } from '../kern/speicher';

/**
 * Musterszene (?muster, Konzept 11): alle Bausteine auf dem Raster und alle Effekte nacheinander,
 * rechts die Ende-Tafel. Prüfpunkt für den Stil. Aktion löst den nächsten Effekt sofort aus.
 */
const ABLAUF = ['funken', 'welle', 'wackeln', 'popup', 'splitter', 'konfetti', 'staub', 'blitz', 'blende'] as const;

export class Muster {
  private fx: Effekte;
  private blende = new KreisBlende(0.3);
  private zeit = 0;
  private naechster = 0.6;
  private index = 0;
  private feder = new Feder(0, 300, 12);
  private abrechnung = rundeAbrechnen(neuerStand(), 'stapeln', 15, [5, 10, 14]);

  constructor(
    private effekteAn: boolean,
    startwert: number,
  ) {
    this.fx = new Effekte(effekteAn, startwert);
  }

  private ausloesen(): void {
    const art = ABLAUF[this.index % ABLAUF.length];
    this.index++;
    const fx = this.fx;
    switch (art) {
      case 'funken':
        fx.funken(100, 240, ['hell', 'spieler']);
        this.feder.stoss(2);
        break;
      case 'welle':
        fx.welle(220, 110, 'gut', 60);
        break;
      case 'wackeln':
        fx.wackler(2);
        break;
      case 'popup':
        fx.popup(280, 170, 'stern', 'gold');
        fx.popup(100, 170, 'plus', 'hell');
        break;
      case 'splitter':
        fx.splitter(220, 200, 'gefahr');
        fx.welle(220, 200, 'gefahr', 50, 0.35);
        break;
      case 'konfetti':
        fx.konfetti(160, 120, ['gold', 'spieler', 'gut', 'hell']);
        break;
      case 'staub':
        fx.staub(100, 240, 'linie');
        break;
      case 'blitz':
        fx.blitz('hell', 0.2);
        break;
      case 'blende':
        if (this.effekteAn) this.blende.uebergang(() => {}, 160, 180);
        break;
    }
  }

  schritt(e: Eingabe): void {
    this.zeit += DT;
    this.fx.schritt(DT);
    this.blende.schritt(DT);
    this.feder.schritt(DT);
    this.naechster -= DT;
    if (e.aktion || this.naechster <= 0) {
      this.ausloesen();
      this.naechster = 1.1;
    }
  }

  zeichnen(g: Grafik): void {
    hintergrund(g, this.effekteAn);
    const fx = this.fx;
    fx.weltBeginnen(g);

    // Boden
    g.fillStyle = PALETTE.tiefe;
    g.fillRect(-40, 300, 720, 100);
    g.fillStyle = PALETTE.linie;
    g.fillRect(-40, 300, 720, 4);

    // ruhendes Teil mit neutralen Objekten darauf
    g.fillStyle = PALETTE.linie;
    kasten(g, 40, 280, 120, 20, 4);
    g.fillStyle = PALETTE.hell;
    kasten(g, 40, 260, 40, 20, 4);
    kasten(g, 120, 260, 40, 20, 4);

    // Spielerblock (federt, leuchtet)
    const [qb, qh] = this.feder.quetschung();
    fx.leuchten(g, 100, 260, 50, 'spieler', 0.55);
    g.save();
    g.translate(100, 280);
    g.scale(qb, qh);
    g.fillStyle = PALETTE.spieler;
    kasten(g, -20, -40, 40, 40, 4);
    g.restore();

    // Ziel (gut): Ring mit Mitte
    fx.leuchten(g, 220, 110, 40, 'gut', 0.4);
    g.fillStyle = PALETTE.gut;
    kreis(g, 220, 110, 20);
    g.fillStyle = PALETTE.nacht;
    kreis(g, 220, 110, 12);
    g.fillStyle = PALETTE.gut;
    kreis(g, 220, 110, 6);

    // Gefahr: Dreieck
    fx.leuchten(g, 220, 200, 40, 'gefahr', 0.4);
    g.fillStyle = PALETTE.gefahr;
    dreieck(g, 220, 204, 22);

    // Münze und Stern (Belohnung)
    fx.leuchten(g, 280, 260, 34, 'gold', 0.5);
    muenze(g, 280, 260, 14, PALETTE.gold, PALETTE.tiefe);
    g.fillStyle = PALETTE.gold;
    stern(g, 280, 200, 16);

    // kleine Tafel mit Knopf und Balken
    tafel(g, 20, 40, 140, 100);
    knopf(g, { x: 40, y: 60, b: 100, h: 40, text: 'Knopf' }, true);
    g.fillStyle = PALETTE.linie;
    kasten(g, 40, 110, 100, 8, 4);
    g.fillStyle = PALETTE.spieler;
    kasten(g, 40, 110, 60, 8, 4);

    fx.weltBeenden(g);

    // Ende-Tafel (verkleinert, rechts)
    g.save();
    g.translate(160, 0);
    endeTafelZeichnen(g, { titel: 'Stapeln', a: this.abrechnung, sterneZeit: 3, gewaehlt: 0, puls: 0 }, 0.86);
    g.restore();

    this.blende.zeichnen(g);
  }

  info() {
    return { phase: 'muster', effekt: this.index };
  }
}
