import { BREITE, HOEHE, type Grafik } from './buehne';
import { Effekte, easing, Feder, hintergrund, KreisBlende, klemmen, MUENZ_ZAEHLER } from './effekte';
import { type Eingabe, leereEingabe } from './eingabe';
import { farbe, type Farbe, PALETTE } from './palette';
import { FigurBewegung, setzeAussehen, type Stimmung, zeichneBewegteFigur, zeichneFigur } from './figur';
import { Zuschauer } from './zuschauer';
import { kasten, muenze, stern } from './formen';
import type { MiniSpiel, Runde } from './spiel';
import { DT } from './schleife';
import {
  type Abrechnung,
  type Ablage,
  laden,
  levelFortschritt,
  rundeAbrechnen,
  speichern,
  type Stand,
} from './speicher';
import { Ton } from './ton';
import { neuerZufall } from './zufall';
import { ENDE_PAUSE, Leben } from './leben';

/**
 * Die gemeinsame Hülle um jedes Spiel: Titel-Tafel, Anzeige, Pause, Ende-Tafel, Speichern.
 * Einzige Stelle (neben nichts sonst) mit Schrift.
 */

export const SCHRIFT = '"Space Grotesk", system-ui, sans-serif';

// ——— Bausteine (auch für die Musterszene) ———

export function text(
  g: Grafik,
  s: string,
  x: number,
  y: number,
  groesse: number,
  f: Farbe = 'hell',
  ausrichtung: CanvasTextAlign = 'center',
  deckkraft = 1,
): number {
  g.font = `700 ${groesse}px ${SCHRIFT}`;
  g.textAlign = ausrichtung;
  g.textBaseline = 'middle';
  g.fillStyle = farbe(f, deckkraft);
  g.fillText(s, x, y);
  return g.measureText(s).width;
}

/** Bricht Text auf eine Breite um (einfach, an Leerzeichen). */
export function umbrechen(g: Grafik, s: string, groesse: number, breite: number): string[] {
  g.font = `700 ${groesse}px ${SCHRIFT}`;
  const zeilen: string[] = [];
  let z = '';
  for (const w of s.split(' ')) {
    const t = z ? `${z} ${w}` : w;
    if (g.measureText(t).width > breite && z) {
      zeilen.push(z);
      z = w;
    } else z = t;
  }
  if (z) zeilen.push(z);
  return zeilen;
}

/** Tafel: Fläche „tiefe“, Rahmen 4 px „linie“, Ecken 8 px. Deckend, damit nichts durchscheint. */
export function tafel(g: Grafik, x: number, y: number, b: number, h: number): void {
  g.fillStyle = PALETTE.linie;
  kasten(g, x, y, b, h, 8);
  g.fillStyle = PALETTE.tiefe;
  kasten(g, x + 4, y + 4, b - 8, h - 8, 6);
}

export interface Knopf {
  x: number;
  y: number;
  b: number;
  h: number;
  text: string;
}

export function knopf(g: Grafik, k: Knopf, gewaehlt: boolean, puls = 0): void {
  if (gewaehlt) {
    g.fillStyle = PALETTE.spieler;
    kasten(g, k.x, k.y, k.b, k.h, 6);
    text(g, k.text, k.x + k.b / 2, k.y + k.h / 2 + 1, 18, 'nacht');
    if (puls > 0) {
      g.strokeStyle = farbe('spieler', 0.5 * puls);
      g.lineWidth = 4;
      g.beginPath();
      g.roundRect(k.x - 6, k.y - 6, k.b + 12, k.h + 12, 10);
      g.stroke();
    }
  } else {
    g.fillStyle = PALETTE.linie;
    kasten(g, k.x, k.y, k.b, k.h, 6);
    g.fillStyle = PALETTE.tiefe;
    kasten(g, k.x + 4, k.y + 4, k.b - 8, k.h - 8, 4);
    text(g, k.text, k.x + k.b / 2, k.y + k.h / 2 + 1, 18, 'hell');
  }
}

const innen = (k: Knopf, x: number, y: number) => x >= k.x && x <= k.x + k.b && y >= k.y && y <= k.y + k.h;

/** Abgedunkelter Hintergrund für Tafeln über dem Spiel */
export function abdunkeln(g: Grafik, staerke = 0.7): void {
  g.fillStyle = farbe('nacht', staerke);
  g.fillRect(-40, -40, BREITE + 80, HOEHE + 80);
}

export const KNOEPFE_ENDE: [Knopf, Knopf] = [
  { x: 170, y: 270, b: 140, h: 40, text: 'Nochmal' },
  { x: 330, y: 270, b: 140, h: 40, text: 'Zur Map' },
];

export interface EndeDaten {
  titel: string;
  a: Abrechnung;
  /** 0–3: wie weit die Sterne schon eingeblendet sind (fürs Aufspringen) */
  sterneZeit: number;
  gewaehlt: 0 | 1;
  puls: number;
  /** Spielfigur auf der Tafel (optional): freut sich bei ≥ 2 Sternen, ärgert sich bei 0 */
  figur?: FigurBewegung;
}

/** Ende-Tafel: Punkte, Bestwert, Sterne, Münzen und XP, Knöpfe „Nochmal“ und „Zur Map“. */
export function endeTafelZeichnen(g: Grafik, d: EndeDaten, skala = 1): void {
  g.save();
  g.translate(320, 180);
  g.scale(skala, skala);
  g.translate(-320, -180);
  tafel(g, 150, 30, 340, 300);
  text(g, d.titel, 320, 58, 18, 'hell', 'center', 0.7);
  if (d.figur) {
    const grund: Stimmung = d.a.sterne >= 2 ? 'freut' : d.a.sterne === 0 ? 'aergert' : 'normal';
    zeichneBewegteFigur(g, { x: 204, y: 124, groesse: 40, ansicht: 'vorne', stimmung: grund }, d.figur);
  }
  text(g, String(d.a.punkte), 320, 100, 52, 'hell');
  if (d.a.neuerBest) text(g, 'Neuer Bestwert', 320, 136, 16, 'gold');
  else text(g, `Bestwert ${Math.max(d.a.bestVorher, d.a.punkte)}`, 320, 136, 16, 'hell', 'center', 0.6);

  // Sterne
  const orte: [number, number, number][] = [
    [262, 182, 22],
    [320, 176, 28],
    [378, 182, 22],
  ];
  orte.forEach(([x, y, r], i) => {
    const t = i < d.a.sterne ? klemmen(d.sterneZeit - i, 0, 1) : 0;
    if (t < 1) {
      g.fillStyle = PALETTE.linie;
      stern(g, x, y, r);
    }
    if (i < d.a.sterne) {
      if (t > 0) {
        g.save();
        g.translate(x, y);
        const s = easing.zurueck(t);
        g.scale(s, s);
        g.fillStyle = PALETTE.gold;
        stern(g, 0, 0, r);
        g.restore();
      }
    }
  });

  // Münzen und XP
  if (d.a.gesammelt > 0) {
    // Münzen getrennt: für Sterne (Stern-Symbol) und eingesammelt (kleine Münze), ohne neue Wörter
    muenze(g, 180, 228, 12, PALETTE.gold, PALETTE.tiefe);
    const b1 = text(g, `+${d.a.sternMuenzen}`, 198, 229, 20, 'gold', 'left');
    g.fillStyle = PALETTE.gold;
    stern(g, 198 + b1 + 10, 228, 8);
    const x2 = 198 + b1 + 26;
    const b2 = text(g, `+${d.a.gesammelt}`, x2, 229, 20, 'gold', 'left');
    muenze(g, x2 + b2 + 10, 228, 7, PALETTE.gold, PALETTE.tiefe);
  } else {
    muenze(g, 210, 228, 12, PALETTE.gold, PALETTE.tiefe);
    text(g, `+${d.a.muenzen}`, 230, 229, 20, 'gold', 'left');
  }
  text(g, `+${d.a.xp} XP`, d.a.gesammelt > 0 ? 322 : 304, 229, 20, 'spieler', 'left');
  text(g, `Level ${d.a.levelNachher}`, d.a.gesammelt > 0 ? 466 : 430, 229, 16, 'hell', 'right', d.a.levelNachher > d.a.levelVorher ? 1 : 0.7);
  // Level-Balken
  g.fillStyle = PALETTE.linie;
  kasten(g, 190, 246, 260, 8, 4);
  const f = levelFortschritt(d.a.stand.xp);
  if (f > 0) {
    g.fillStyle = PALETTE.spieler;
    kasten(g, 190, 246, Math.max(8, 260 * f), 8, 4);
  }
  knopf(g, KNOEPFE_ENDE[0], d.gewaehlt === 0, d.gewaehlt === 0 ? d.puls : 0);
  knopf(g, KNOEPFE_ENDE[1], d.gewaehlt === 1, d.gewaehlt === 1 ? d.puls : 0);
  g.restore();
}

/** Münz-Zähler unter den Punkten (nur Spiele mit Münzen): Münze und Anzahl der angekommenen */
export function muenzZaehlerZeichnen(g: Grafik, anzahl: number): void {
  muenze(g, MUENZ_ZAEHLER.x, MUENZ_ZAEHLER.y, 10, PALETTE.gold, PALETTE.tiefe);
  text(g, String(anzahl), MUENZ_ZAEHLER.x + 16, MUENZ_ZAEHLER.y + 1, 18, 'gold', 'left');
}

/** Anzeige oben: Punkte links, Fortschritt als Kästchen rechts. */
export function anzeigeZeichnen(g: Grafik, punkte: number, fortschritt?: [number, number]): number {
  const breite = text(g, String(punkte), 24, 30, 28, 'hell', 'left');
  if (fortschritt) {
    const [n, gesamt] = fortschritt;
    const b = 10;
    const abstand = 6;
    const x0 = BREITE - 24 - gesamt * (b + abstand) + abstand;
    for (let i = 0; i < gesamt; i++) {
      g.fillStyle = i < n ? PALETTE.linie : PALETTE.hell;
      kasten(g, x0 + i * (b + abstand), 25, b, b, 2);
    }
  }
  return breite;
}

// ——— die Hülle selbst ———

export type Phase = 'titel' | 'spiel' | 'pause' | 'ende';

export interface HuellenOptionen {
  effekte: boolean;
  startwert: number;
  ablage: Ablage | null;
  /** „Zur Map“ */
  zurMap: () => void;
  /** Eingabe im Spiel ersetzen: 'demo' = guter Spieler (für Bilder), 'zufall' = Zufalls-Spieler */
  autospiel?: 'demo' | 'zufall' | null;
}

export class Huelle {
  phase: Phase = 'titel';
  runde: Runde;
  effekte: Effekte;
  /** Effekte der Oberfläche (über den Tafeln) */
  ui: Effekte;
  ton: Ton;
  stand: Stand;
  abrechnung: Abrechnung | null = null;
  blende = new KreisBlende();
  private rundenNr = 0;
  private zeit = 0;
  private phaseZeit = 0;
  private endeWartet = -1;
  private endePunkte = 0;
  /** in dieser Runde eingesammelte Münzen */
  private gesammelt = 0;
  private gewaehlt: 0 | 1 = 0;
  private sterneZeit = 0;
  private sterneGezeigt = 0;
  private tafelFeder = new Feder(0, 260, 16);
  /** Spielfigur auf der Ende-Tafel */
  private endeFigur = new FigurBewegung();
  /** Zuschauer am Rand (nur Spiele mit `zuschauer`) */
  zuschauer: Zuschauer | null = null;
  private hinweis = { text: '', zeit: 0 };
  private autoZufall = neuerZufall(4242);
  /** Spielzeit der letzten Runde in Sekunden */
  rundenDauer = 0;
  /** Leben der laufenden Runde (T-104) */
  leben: Leben = new Leben();

  constructor(
    public spiel: MiniSpiel,
    private o: HuellenOptionen,
  ) {
    this.stand = laden(o.ablage);
    // die angezogene Figur gilt im ganzen Spiel (Spielfigur, Zuschauer, Leben-Köpfe, Ende-Tafel)
    setzeAussehen(this.stand.figur.angezogen);
    this.ton = new Ton(this.stand.einstellungen.ton);
    this.ui = new Effekte(o.effekte, o.startwert + 77);
    this.effekte = new Effekte(o.effekte, o.startwert);
    this.runde = this.neueRunde();
  }

  private neueRunde(): Runde {
    const startwert = this.o.startwert + this.rundenNr * 7919;
    this.rundenNr++;
    this.effekte = new Effekte(this.o.effekte, startwert);
    this.rundenDauer = 0;
    this.endeWartet = -1;
    this.gesammelt = 0;
    this.zuschauer = this.spiel.zuschauer ? new Zuschauer(this.spiel.zuschauer) : null;
    this.leben = new Leben(this.spiel.leben, (x, y, rest) => this.lebenVerloren(x, y, rest));
    return this.spiel.neu({
      leben: this.leben,
      zuschauer: this.zuschauer ?? undefined,
      zufall: neuerZufall(startwert),
      effekte: this.effekte,
      ton: this.ton,
      ende: ({ punkte }) => {
        if (this.endeWartet < 0 && this.phase === 'spiel') {
          this.endePunkte = Math.max(0, Math.floor(punkte));
          this.endeWartet = 0.9; // letzte Effekte noch zeigen
        }
      },
      muenze: (x, y) => {
        if (this.phase !== 'spiel' || this.endeWartet >= 0) return;
        this.gesammelt++;
        this.effekte.muenzeFliegt(x, y);
        this.ton.spielen('muenze', 1 + Math.min(this.gesammelt, 8) * 0.06);
      },
    });
  }

  /** Ein Leben ist weg: Kopf platzt, Wackeln, schwacher pinker Blitz, Ton, Zuschauer ärgert sich; bei 0 Ende nach kurzer Pause */
  private lebenVerloren(x: number | undefined, y: number | undefined, rest: number): void {
    if (this.phase !== 'spiel' || this.endeWartet >= 0) return;
    const k = this.lebenKopf(rest);
    this.ui.splitter(k.x, k.y - 7, 'gefahr', { anzahl: 12, tempo: 160, streuung: Math.PI });
    if (x !== undefined && y !== undefined) this.effekte.welle(x, y, 'gefahr', 40, 0.3);
    this.effekte.wackler(1);
    this.effekte.blitz('gefahr', 0.05);
    this.ton.spielen('fehler');
    this.zuschauer?.aergern();
    if (rest <= 0) {
      this.endePunkte = Math.max(0, Math.floor(this.runde.anzeige().punkte));
      this.endeWartet = ENDE_PAUSE;
    }
  }

  /** Ort des i-ten Lebens-Kopfes oben (Fußpunkt), rechts neben den Punkten */
  private lebenKopf(i: number): { x: number; y: number } {
    return { x: this.lebenX + 10 + i * 20, y: 38 };
  }
  /** linker Rand der Lebens-Anzeige (hängt von der Breite der Punkte ab) */
  private lebenX = 60;

  private wechsel(p: Phase): void {
    this.phase = p;
    this.phaseZeit = 0;
  }

  /** Fokus verloren: automatisch Pause */
  fokusVerloren(): void {
    if (this.phase === 'spiel') this.wechsel('pause');
  }

  pauseUmschalten(): void {
    if (this.phase === 'spiel') this.wechsel('pause');
    else if (this.phase === 'pause') this.wechsel('spiel');
  }

  stummUmschalten(): void {
    const an = this.ton.umschalten();
    this.stand.einstellungen.ton = an;
    speichern(this.o.ablage, this.stand);
    this.hinweis = { text: an ? 'Ton an' : 'Ton aus', zeit: 1.2 };
  }

  private starten(): void {
    this.ton.wecken();
    this.ton.spielen('start');
    this.blende.uebergang(() => {
      this.runde = this.neueRunde();
      this.wechsel('spiel');
    }, 320, 180, !this.o.effekte);
  }

  private rundeBeenden(): void {
    this.abrechnung = rundeAbrechnen(this.stand, this.spiel.id, this.endePunkte, this.spiel.sterne, this.gesammelt);
    this.stand = this.abrechnung.stand;
    speichern(this.o.ablage, this.stand);
    this.gewaehlt = 0;
    this.sterneZeit = 0;
    this.sterneGezeigt = 0;
    this.tafelFeder = new Feder(1, 260, 16);
    this.tafelFeder.wert = this.o.effekte ? 0.6 : 1;
    this.ton.spielen('ende');
    this.endeFigur = new FigurBewegung();
    if (this.abrechnung.sterne >= 2) this.endeFigur.jubeln(1.2);
    else if (this.abrechnung.sterne === 0) this.endeFigur.aergern(0.8);
    this.wechsel('ende');
  }

  /** ein fester Schritt */
  schritt(e: Eingabe): void {
    this.zeit += DT;
    this.phaseZeit += DT;
    this.hinweis.zeit = Math.max(0, this.hinweis.zeit - DT);
    this.blende.schritt(DT);
    this.ui.schritt(DT);
    if (e.aktion) this.ton.wecken();
    const blendeLaeuft = this.blende.aktiv && this.blende.zu > 0.05;

    switch (this.phase) {
      case 'titel':
        if (e.aktion && !blendeLaeuft && this.phaseZeit > 0.15) this.starten();
        break;
      case 'pause':
        if (e.aktion && this.phaseZeit > 0.15) this.wechsel('spiel');
        break;
      case 'spiel': {
        let ein = blendeLaeuft ? leereEingabe() : e;
        if (this.o.autospiel && !blendeLaeuft) {
          ein = leereEingabe();
          const d = this.o.autospiel === 'demo' ? (this.runde.demo?.() ?? false) : this.autoZufall.chance(0.02);
          if (typeof d === 'boolean') {
            ein.aktion = d;
            ein.aktionGehalten = d;
          } else {
            Object.assign(ein, d);
            if (d.aktionGehalten === undefined) ein.aktionGehalten = ein.aktion;
          }
        }
        if (this.endeWartet < 0) this.rundenDauer += DT;
        this.runde.schritt(DT, this.endeWartet >= 0 ? leereEingabe() : ein);
        this.effekte.schritt(DT);
        this.zuschauer?.schritt(DT);
        this.leben.schritt(DT);
        if (this.endeWartet >= 0) {
          this.endeWartet -= DT;
          if (this.endeWartet <= 0) this.rundeBeenden();
        }
        break;
      }
      case 'ende': {
        this.effekte.schritt(DT);
        this.zuschauer?.schritt(DT);
        this.endeFigur.schritt(DT);
        this.tafelFeder.schritt(DT);
        this.sterneZeit += DT * (this.o.effekte ? 2.5 : 100);
        const a = this.abrechnung!;
        // Stern springt auf: Welle, Konfetti, Ton
        while (this.sterneGezeigt < a.sterne && this.sterneZeit >= this.sterneGezeigt + 0.3) {
          const x = [262, 320, 378][this.sterneGezeigt];
          const y = [182, 176, 182][this.sterneGezeigt];
          this.ui.welle(x, y, 'gold', 50);
          this.ui.funken(x, y, 'gold', { anzahl: 10, tempo: 200 });
          if (this.sterneGezeigt === 2) this.ui.konfetti(320, 150, ['gold', 'spieler', 'gut', 'hell'], { anzahl: 40 });
          this.ton.spielen('muenze', 1 + this.sterneGezeigt * 0.12);
          this.sterneGezeigt++;
        }
        if (this.phaseZeit < 0.5) break; // kein versehentlicher Neustart
        if (e.richtungNeu.x !== 0 || e.richtungNeu.y !== 0) {
          this.gewaehlt = e.richtungNeu.x > 0 || e.richtungNeu.y > 0 ? 1 : 0;
          this.ton.spielen('klick');
        }
        if (e.zeiger.aktiv && !e.klick) {
          KNOEPFE_ENDE.forEach((k, i) => {
            if (innen(k, e.zeiger.x, e.zeiger.y)) this.gewaehlt = i as 0 | 1;
          });
        }
        if (e.aktion) {
          let wahl: 0 | 1 | null = this.gewaehlt;
          if (e.klick) {
            wahl = null;
            KNOEPFE_ENDE.forEach((k, i) => {
              if (innen(k, e.zeiger.x, e.zeiger.y)) wahl = i as 0 | 1;
            });
          }
          if (wahl === 0) this.starten();
          else if (wahl === 1) {
            this.ton.spielen('klick');
            this.blende.uebergang(() => this.o.zurMap(), 400, 290, !this.o.effekte);
          }
        }
        break;
      }
    }
  }

  zeichnen(g: Grafik): void {
    hintergrund(g, this.o.effekte);
    this.effekte.weltBeginnen(g);
    this.runde.zeichnen(g);
    this.effekte.weltBeenden(g);
    this.zuschauer?.zeichnen(g);

    if (this.phase === 'spiel' || this.phase === 'pause') {
      const a = this.runde.anzeige();
      const breite = anzeigeZeichnen(g, a.punkte, a.fortschritt);
      this.lebenX = 24 + breite + 14;
      this.lebenZeichnen(g);
      if (this.spiel.muenzen) muenzZaehlerZeichnen(g, this.effekte.muenzen.gelandet);
    }
    if (this.phase === 'titel') this.titelZeichnen(g);
    if (this.phase === 'pause') {
      abdunkeln(g, 0.6);
      tafel(g, 200, 120, 240, 120);
      text(g, 'Pause', 320, 162, 32, 'hell');
      text(g, 'Leertaste oder Klick: weiter', 320, 204, 15, 'spieler');
    }
    if (this.phase === 'ende' && this.abrechnung) {
      abdunkeln(g, klemmen(this.phaseZeit * 4, 0, 0.7));
      endeTafelZeichnen(
        g,
        {
          titel: this.spiel.titel,
          a: this.abrechnung,
          sterneZeit: this.sterneZeit,
          gewaehlt: this.gewaehlt,
          puls: this.o.effekte ? 0.5 + 0.5 * Math.sin(this.zeit * 5) : 0,
          figur: this.endeFigur,
        },
        this.tafelFeder.wert,
      );
    }
    this.ui.weltBeginnen(g);
    this.ui.weltBeenden(g);
    if (this.hinweis.zeit > 0) {
      const a = Math.min(1, this.hinweis.zeit * 3);
      text(g, this.hinweis.text, 320, 340, 15, 'hell', 'center', a);
    }
    this.blende.zeichnen(g);
  }

  /** Leben oben neben den Punkten: kleine Figur-Köpfe; verloren = Umriss in „linie“, der zuletzt verlorene platzt kurz */
  private lebenZeichnen(g: Grafik): void {
    const l = this.leben;
    for (let i = 0; i < l.max; i++) {
      const k = this.lebenKopf(i);
      if (i < l.anzahl) {
        zeichneFigur(g, { x: k.x, y: k.y, groesse: 14, ansicht: 'vorne' });
        continue;
      }
      g.strokeStyle = PALETTE.linie;
      g.lineWidth = 4;
      g.beginPath();
      g.roundRect(k.x - 5, k.y - 12, 10, 10, 3);
      g.stroke();
      // gerade verloren: Kopf bläht sich auf und verblasst
      const t = l.seitVerlust / 0.3;
      if (i === l.anzahl && t < 1 && this.o.effekte) {
        const s = 1 + 0.6 * t;
        zeichneFigur(g, { x: k.x, y: k.y, groesse: 14, ansicht: 'vorne', stimmung: 'aergert', sb: s, sh: s, deckkraft: 1 - t });
      }
    }
  }

  private titelZeichnen(g: Grafik): void {
    abdunkeln(g, 0.6);
    tafel(g, 140, 40, 360, 280);
    g.save();
    g.translate(320, 108);
    this.spiel.symbol(g);
    g.restore();
    text(g, this.spiel.titel, 320, 182, 40, 'hell');
    const zeilen = umbrechen(g, this.spiel.regel, 17, 300);
    zeilen.forEach((z, i) => text(g, z, 320, 222 + i * 22, 17, 'hell', 'center', 0.75));
    const best = this.stand.spiele[this.spiel.id]?.best ?? 0;
    const puls = this.o.effekte ? 0.7 + 0.3 * Math.sin(this.zeit * 4) : 1;
    if (this.spiel.steuerung) {
      text(g, this.spiel.steuerung, 320, 274, 15, 'hell', 'center', 0.9);
      text(g, 'Start: Leertaste oder Klick', 320, 298, 15, 'spieler', 'center', puls);
    } else text(g, 'Leertaste oder Klick', 320, 286, 17, 'spieler', 'center', puls);
    if (best > 0) text(g, `Bestwert ${best}`, 484, 62, 14, 'hell', 'right', 0.5);
  }

  /** Zustand für Tests */
  info() {
    return {
      phase: this.phase,
      punkte: this.runde.anzeige().punkte,
      fortschritt: this.runde.anzeige().fortschritt ?? null,
      sterne: this.abrechnung?.sterne ?? null,
      rundenDauer: this.rundenDauer,
      gesammelt: this.gesammelt,
      stand: this.stand,
      spiel: this.runde.info?.() ?? null,
      leben: { anzahl: this.leben.anzahl, max: this.leben.max, geschuetzt: this.leben.geschuetzt },
      zuschauer: this.zuschauer ? { x: this.zuschauer.x, y: this.zuschauer.y, jubel: this.zuschauer.jubelAnzahl, aerger: this.zuschauer.aergerAnzahl } : null,
    };
  }
}
