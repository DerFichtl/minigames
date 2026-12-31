import type { Grafik } from './kern/buehne';
import { hintergrund } from './kern/effekte';
import type { Eingabe } from './kern/eingabe';
import { knopf, tafel, text } from './kern/huelle';
import type { MiniSpiel } from './kern/spiel';

/** Platzhalter für die Map (T-101): Liste der fertigen Spiele und die Musterszene. */
export class Auswahl {
  private gewaehlt = 0;
  private eintraege: { id: string; text: string }[];
  constructor(
    spiele: MiniSpiel[],
    private los: (id: string) => void,
  ) {
    this.eintraege = [...spiele.map((s) => ({ id: s.id, text: s.titel })), { id: 'muster', text: 'Musterszene' }];
  }
  /** Raster der Knöpfe: höchstens 5 Zeilen, dann weitere Spalten */
  private get zeilen(): number {
    return Math.min(5, this.eintraege.length);
  }
  private get spalten(): number {
    return Math.ceil(this.eintraege.length / 5);
  }
  private knopf(i: number) {
    const b = this.spalten > 1 ? 160 : 200;
    const breite = this.spalten * b + (this.spalten - 1) * 12;
    const x = 320 - breite / 2 + Math.floor(i / 5) * (b + 12);
    return { x, y: 100 + (i % 5) * 50, b, h: 40, text: this.eintraege[i].text };
  }
  schritt(e: Eingabe): void {
    if (e.richtungNeu.y !== 0 || e.richtungNeu.x !== 0) {
      const d = e.richtungNeu.y + e.richtungNeu.x * 5;
      const n = this.eintraege.length;
      this.gewaehlt = (((this.gewaehlt + d) % n) + n) % n;
    }
    if (e.zeiger.aktiv) {
      this.eintraege.forEach((_, i) => {
        const k = this.knopf(i);
        if (e.zeiger.x >= k.x && e.zeiger.x <= k.x + k.b && e.zeiger.y >= k.y && e.zeiger.y <= k.y + k.h) this.gewaehlt = i;
      });
    }
    if (e.aktion) this.los(this.eintraege[this.gewaehlt].id);
  }
  zeichnen(g: Grafik): void {
    hintergrund(g, true);
    const b = this.spalten * (this.spalten > 1 ? 160 : 200) + (this.spalten - 1) * 12 + 80;
    tafel(g, 320 - b / 2, 30, b, 90 + this.zeilen * 50);
    text(g, 'Mini Games', 320, 66, 32, 'hell');
    this.eintraege.forEach((_, i) => knopf(g, this.knopf(i), i === this.gewaehlt));
  }
}
