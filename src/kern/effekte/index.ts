import type { Grafik } from '../buehne';
import type { Farbe } from '../palette';
import { neuerZufall } from '../zufall';
import { BlitzUndWelle } from './blitz';
import { leuchten } from './leuchten';
import { Partikel, type PartikelForm, type Ausstoss } from './partikel';
import { Popups, type PopupArt } from './popups';
import { Wackeln } from './wackeln';
import { MuenzFluege } from './muenzen';

export { Feder, easing, klemmen, mischen } from './federn';
export { KreisBlende } from './blende';
export { hintergrund, vignetteZeichnen } from './hintergrund';
export { leuchten } from './leuchten';
export { MUENZE_R, MUENZ_ZAEHLER, spielMuenze } from './muenzen';

/**
 * Der Effekt-Baukasten einer Runde. Alle Spiele nutzen nur diesen, kein Spiel baut eigene Effekte.
 * Mit `an = false` (Prüfbilder) werden Leuchten, Partikel, Wackeln, Blitz, Wellen und Popups nicht gezeichnet.
 */
export class Effekte {
  readonly partikel: Partikel;
  readonly wackeln = new Wackeln();
  readonly blitzWelle = new BlitzUndWelle();
  readonly popups = new Popups();
  readonly muenzen: MuenzFluege;

  constructor(
    public an = true,
    startwert = 1,
  ) {
    this.partikel = new Partikel(neuerZufall(startwert ^ 0x5eed));
    this.muenzen = new MuenzFluege(an);
  }

  // ——— auslösen ———
  funken(x: number, y: number, f: Farbe | Farbe[], o?: Ausstoss): void {
    this.partikel.ausstossen(x, y, 'funke', f, o);
  }
  splitter(x: number, y: number, f: Farbe | Farbe[], o?: Ausstoss): void {
    this.partikel.ausstossen(x, y, 'splitter', f, o);
  }
  staub(x: number, y: number, f: Farbe | Farbe[], o?: Ausstoss): void {
    this.partikel.ausstossen(x, y, 'staub', f, o);
  }
  konfetti(x: number, y: number, f: Farbe | Farbe[], o?: Ausstoss): void {
    this.partikel.ausstossen(x, y, 'konfetti', f, o);
  }
  ausstoss(x: number, y: number, form: PartikelForm, f: Farbe | Farbe[], o?: Ausstoss): void {
    this.partikel.ausstossen(x, y, form, f, o);
  }
  wackler(stufe: 1 | 2 | 3): void {
    this.wackeln.stoss(stufe);
  }
  blitz(f?: Farbe, staerke?: number, dauer?: number): void {
    this.blitzWelle.blitz(f, staerke, dauer);
  }
  welle(x: number, y: number, f: Farbe, radius?: number, dauer?: number): void {
    this.blitzWelle.welle(x, y, f, radius, dauer);
  }
  popup(x: number, y: number, art: PopupArt, f: Farbe): void {
    this.popups.zeigen(x, y, art, f);
  }
  /** eingesammelte Münze: Glitzer und Flug zum Zähler (Spiele rufen dafür k.muenze auf, nicht dies direkt) */
  muenzeFliegt(x: number, y: number): void {
    this.muenzen.starten(x, y);
    this.funken(x, y, ['gold', 'hell'], { anzahl: 8, tempo: 180 });
    this.welle(x, y, 'gold', 34, 0.3);
  }

  // ——— Ablauf ———
  schritt(dt: number): void {
    this.partikel.schritt(dt);
    this.wackeln.schritt(dt);
    this.blitzWelle.schritt(dt);
    this.popups.schritt(dt);
    this.muenzen.schritt(dt);
  }

  /** vor der Spielwelt: Wackeln anwenden (mit g.save/restore umschließen) */
  weltBeginnen(g: Grafik): void {
    g.save();
    if (this.an) this.wackeln.anwenden(g);
  }
  /** nach der Spielwelt: Partikel, Wellen, Popups, Blitz */
  weltBeenden(g: Grafik): void {
    if (this.an) {
      this.blitzWelle.zeichnenWellen(g);
      this.partikel.zeichnen(g);
      this.popups.zeichnen(g);
    }
    g.restore();
    // Münzflug ohne Wackeln (Ziel ist die feste Anzeige)
    if (this.an) this.muenzen.zeichnen(g);
    if (this.an) this.blitzWelle.zeichnenBlitz(g);
  }

  /** Leuchten, nur wenn Effekte an sind */
  leuchten(g: Grafik, x: number, y: number, radius: number, f: Farbe, staerke = 1): void {
    if (this.an) leuchten(g, x, y, radius, f, staerke);
  }
}
