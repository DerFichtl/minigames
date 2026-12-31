import type { Grafik } from './buehne';
import type { Effekte } from './effekte';
import type { Eingabe } from './eingabe';
import type { Ton } from './ton';
import type { Zufall } from './zufall';

/** Was die Hülle einer Runde mitgibt. Zufall nur hierüber (fester Startwert für Tests und Bilder). */
export interface Kontext {
  zufall: Zufall;
  effekte: Effekte;
  ton: Ton;
  /** Runde ist vorbei; Sterne, Münzen und XP rechnet die Hülle */
  ende(ergebnis: { punkte: number }): void;
}

export interface Runde {
  /** ein fester Schritt (1/60 s) */
  schritt(dt: number, e: Eingabe): void;
  /** Spielwelt zeichnen (ohne Schrift; Hintergrund und Effekte macht die Hülle) */
  zeichnen(g: Grafik): void;
  /** Anzeige oben: Punkte und optional Fortschritt (z. B. Block 3 von 10), zeichnet die Hülle */
  anzeige(): { punkte: number; fortschritt?: [number, number] };
  /** Für Demo-Bilder und Prüfung: würde ein guter Spieler jetzt die Aktion drücken? */
  demo?(): boolean;
}

/** Spielschnittstelle (Konzept Abschnitt 7). */
export interface MiniSpiel {
  id: string;
  titel: string;
  /** ein Satz */
  regel: string;
  eingaben: ('aktion' | 'richtung' | 'zeiger')[];
  /** Punkte für 1/2/3 Sterne */
  sterne: [number, number, number];
  /** Symbol für Titel-Tafel und Map, zentriert auf (0, 0), etwa 60 × 60 groß, ohne Schrift */
  symbol(g: Grafik): void;
  neu(k: Kontext): Runde;
}
