import type { Grafik } from './buehne';
import { FigurBewegung, zeichneBewegteFigur } from './figur';
import { kasten } from './formen';
import { PALETTE } from './palette';

/**
 * Zuschauer: die gemeinsame Spielfigur klein am Rand (Spiele ohne eigene Figur).
 * Steht auf einem Sockel, von vorne, Größe 28; jubelt bei Erfolg (höchstens alle 2 s), ärgert sich bei Fehlern.
 * Die Hülle zeichnet und bewegt ihn; ein Spiel ruft nur k.zuschauer?.jubeln() bzw. k.zuschauer?.aergern() auf.
 */

export interface ZuschauerOrt {
  /** Mitte, Standard 50 (links unten) */
  x?: number;
  /** Fußpunkt = Oberkante des Sockels, Standard 340 */
  y?: number;
}

export const ZUSCHAUER_GROESSE = 28;
export const ZUSCHAUER_STANDARD = { x: 50, y: 340 } as const;
/** frühestens so lange nach dem letzten Jubel wieder jubeln */
export const JUBEL_PAUSE = 2;
const AERGER_PAUSE = 0.8;

/** Was ein Spiel sieht (im Kontext) */
export interface ZuschauerRuf {
  jubeln(): void;
  aergern(): void;
}

export class Zuschauer implements ZuschauerRuf {
  readonly bew = new FigurBewegung();
  readonly x: number;
  readonly y: number;
  private seitJubel = JUBEL_PAUSE;
  private seitAerger = AERGER_PAUSE;
  jubelAnzahl = 0;
  aergerAnzahl = 0;

  constructor(ort: ZuschauerOrt = {}) {
    this.x = ort.x ?? ZUSCHAUER_STANDARD.x;
    this.y = ort.y ?? ZUSCHAUER_STANDARD.y;
  }

  jubeln(): void {
    if (this.seitJubel < JUBEL_PAUSE) return;
    this.seitJubel = 0;
    this.jubelAnzahl++;
    this.bew.jubeln(0.8);
  }

  aergern(): void {
    if (this.seitAerger < AERGER_PAUSE) return;
    this.seitAerger = 0;
    this.aergerAnzahl++;
    this.bew.aergern(0.6);
  }

  schritt(dt: number): void {
    this.seitJubel += dt;
    this.seitAerger += dt;
    this.bew.schritt(dt);
  }

  zeichnen(g: Grafik): void {
    g.fillStyle = PALETTE.linie;
    kasten(g, this.x - 20, this.y, 40, 6, 3);
    zeichneBewegteFigur(g, { x: this.x, y: this.y, groesse: ZUSCHAUER_GROESSE, ansicht: 'vorne' }, this.bew);
  }
}
