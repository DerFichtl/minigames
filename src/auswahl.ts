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
  private knopf(i: number) {
    return { x: 220, y: 120 + i * 60, b: 200, h: 44, text: this.eintraege[i].text };
  }
  schritt(e: Eingabe): void {
    if (e.richtungNeu.y !== 0 || e.richtungNeu.x !== 0) {
      const d = e.richtungNeu.y + e.richtungNeu.x;
      this.gewaehlt = (this.gewaehlt + d + this.eintraege.length) % this.eintraege.length;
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
    tafel(g, 180, 40, 280, 120 + this.eintraege.length * 60);
    text(g, 'Mini Games', 320, 80, 32, 'hell');
    this.eintraege.forEach((_, i) => knopf(g, this.knopf(i), i === this.gewaehlt));
  }
}
