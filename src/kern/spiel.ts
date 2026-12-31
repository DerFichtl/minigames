import type { Grafik } from './buehne';
import type { Effekte } from './effekte';
import type { LebenRuf } from './leben';
import type { Eingabe } from './eingabe';
import type { Ton } from './ton';
import type { Zufall } from './zufall';
import type { ZuschauerOrt, ZuschauerRuf } from './zuschauer';

/** Was die Hülle einer Runde mitgibt. Zufall nur hierüber (fester Startwert für Tests und Bilder). */
export interface Kontext {
  zufall: Zufall;
  effekte: Effekte;
  ton: Ton;
  /** Zuschauer am Rand (nur wenn das Spiel `zuschauer` angibt): jubeln bei Erfolg, ärgern bei Fehlern */
  zuschauer?: ZuschauerRuf;
  /**
   * Leben (T-104): Fehler kosten ein Leben (`k.leben.verlieren(x, y)`); bei 0 beendet die Hülle die Runde.
   * Spiele laufen endlos und werden stetig schwerer. Nach einem Verlust 1 s Schonzeit (`geschuetzt`).
   */
  leben: LebenRuf;
  /** Runde ist vorbei (weiter erlaubt, z. B. für Sonderfälle); Sterne, Münzen und XP rechnet die Hülle */
  ende(ergebnis: { punkte: number }): void;
  /**
   * Eine Münze wurde in der Spielwelt eingesammelt (bei x, y): zählt für die echte Währung.
   * Die Hülle zählt mit, lässt sie zum Zähler fliegen und spielt den Ton. Zeichnen mit `spielMuenze`.
   */
  muenze(x: number, y: number): void;
}

export interface Runde {
  /** ein fester Schritt (1/60 s) */
  schritt(dt: number, e: Eingabe): void;
  /** Spielwelt zeichnen (ohne Schrift; Hintergrund und Effekte macht die Hülle) */
  zeichnen(g: Grafik): void;
  /** Anzeige oben: Punkte und optional Fortschritt (z. B. Block 3 von 10), zeichnet die Hülle */
  anzeige(): { punkte: number; fortschritt?: [number, number] };
  /**
   * Für Demo-Bilder und Prüfung: würde ein guter Spieler jetzt die Aktion drücken?
   * Klick-Spiele können statt true/false eine Teil-Eingabe liefern (z. B. Zeiger + Klick).
   */
  demo?(): boolean | Partial<Eingabe>;
  /** Für Tests: Zustand des Spiels (z. B. Ort von Zielen), erscheint in info().spiel */
  info?(): unknown;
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
  /**
   * Steuerung in einer kurzen Zeile für die Titel-Tafel (z. B. „Klick · Tasten 1–9 · Pfeile + Leertaste“).
   * Optional; ohne Angabe zeigt die Hülle nur „Leertaste oder Klick“.
   */
  steuerung?: string;
  /**
   * Spiele ohne eigene Spielfigur: die Figur steht als Zuschauer am Rand (Hülle zeichnet sie).
   * Ort optional, Standard links unten; nie ins Spielfeld, über Ziele oder unter Anzeigen setzen.
   */
  zuschauer?: ZuschauerOrt;
  /** Anzahl Leben (Standard 3) */
  leben?: number;
  /** höchstens so viele Münzen sind in einer Runde einzusammeln (0–6); nur Spiele mit Münzen. Zeigt den Zähler. */
  muenzen?: number;
  /** Symbol für Titel-Tafel und Map, zentriert auf (0, 0), etwa 60 × 60 groß, ohne Schrift */
  symbol(g: Grafik): void;
  neu(k: Kontext): Runde;
}
