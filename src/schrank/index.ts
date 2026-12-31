import type { Grafik } from '../kern/buehne';
import { Effekte, Feder, hintergrund, KreisBlende } from '../kern/effekte';
import type { Eingabe } from '../kern/eingabe';
import { type Aussehen, FigurBewegung, setzeAussehen, zeichneBewegteFigur, zeichneFigur } from '../kern/figur';
import { kasten, kreis, muenze } from '../kern/formen';
import { knopf, tafel, text } from '../kern/huelle';
import { FIGUR_PALETTE, type FigurFarbe, PALETTE } from '../kern/palette';
import { DT } from '../kern/schleife';
import { type Ablage, laden, speichern, type Stand } from '../kern/speicher';
import { Ton } from '../kern/ton';
import { hinweis, leiste, MUENZE_OBEN } from '../map/zeichnen';
import { goKart } from '../spiele/spurwechsel/autos';
import {
  ALLE_FARBEN,
  alleSterne,
  anziehen,
  besitzt,
  FARBPLAETZE,
  type Farbplatz,
  farbId,
  farbPreis,
  kaufen,
  REITER,
  type Reiter,
  TEILE,
  type Teil,
} from './katalog';

/**
 * Schrank (?schrank, Ort auf der Map): Figur groß von vorne und von der Seite, Reiter Kopf / Auge / Hose / Farben / Auto.
 * Pfeile wählen (oben die Reiter, darunter die Kacheln, unten „Zur Map“), Aktion kauft bzw. zieht an; Maus: zeigen und klicken.
 * Kaufen: Münzen fliegen von der Anzeige zur Kachel. Esc/P = zurück zur Map.
 */

export interface SchrankOptionen {
  effekte: boolean;
  startwert: number;
  ablage: Ablage | null;
  zurMap: () => void;
  /** ids aller Spiele (für die Krone: 3 Sterne in allen) */
  spielIds: string[];
}

type Kachel =
  | { art: 'teil'; teil: Teil }
  | { art: 'platz'; platz: Farbplatz; name: string }
  | { art: 'farbe'; farbe: FigurFarbe; ziel: Farbplatz | 'autoFarbe' };

const SPALTEN = 5;
const KB = 66;
const KH = 58;
const KX = 260;
const KY = 110;
const REITER_Y = 66;
const ZURUECK = { x: 256, y: 308, b: 120, h: 34, text: 'Zur Map' };

function kachelOrt(zeile: number, spalte: number): { x: number; y: number } {
  return { x: KX + spalte * (KB + 6), y: KY + zeile * (KH + 6) };
}

export class Schrank {
  stand: Stand;
  private fx: Effekte;
  private ui: Effekte;
  private ton: Ton;
  private blende = new KreisBlende();
  private reiter = 0;
  /** -1 = Reiterzeile, 0… = Kachelzeilen, zeilen = „Zur Map“ */
  private zeile = 0;
  private spalte = 0;
  private farbplatz: Farbplatz = 'koerper';
  private figur = new FigurBewegung();
  private wackeln = new Feder(0, 600, 14);
  private zeit = 0;
  private text = { s: '', zeit: 0 };
  private muenzenAnzeige: number;
  private flug: { x: number; y: number; t: number; verz: number }[] = [];
  private letzterZeiger: { x: number; y: number } | null = null;
  private weg = false;

  constructor(private o: SchrankOptionen) {
    this.stand = laden(o.ablage);
    setzeAussehen(this.stand.figur.angezogen);
    this.fx = new Effekte(o.effekte, o.startwert);
    this.ui = new Effekte(o.effekte, o.startwert + 5);
    this.ton = new Ton(this.stand.einstellungen.ton);
    this.muenzenAnzeige = this.stand.muenzen;
    if (o.effekte) this.blende.oeffnen();
  }

  /** Kacheln des aktuellen Reiters, in Zeilen */
  kacheln(): Kachel[][] {
    const r: Reiter = REITER[this.reiter].id;
    if (r === 'farben') {
      const plaetze: Kachel[] = FARBPLAETZE.map((p) => ({ art: 'platz', platz: p.id, name: p.name }));
      const farben: Kachel[] = ALLE_FARBEN.filter((f) => this.farbplatz !== 'koerper' || f !== 'nacht').map((f) => ({
        art: 'farbe',
        farbe: f,
        ziel: this.farbplatz,
      }));
      return [plaetze, farben.slice(0, SPALTEN), farben.slice(SPALTEN)];
    }
    if (r === 'auto') {
      const farben: Kachel[] = ALLE_FARBEN.map((f) => ({ art: 'farbe', farbe: f, ziel: 'autoFarbe' }));
      return [farben.slice(0, SPALTEN), farben.slice(SPALTEN)];
    }
    const teile: Kachel[] = TEILE.filter((t) => t.reiter === r).map((t) => ({ art: 'teil', teil: t }));
    return [teile];
  }

  private kachelId(k: Kachel): string | null {
    if (k.art === 'teil') return k.teil.id;
    if (k.art === 'farbe') return farbId(k.farbe);
    return null;
  }

  private angezogen(k: Kachel): boolean {
    const a = this.stand.figur.angezogen;
    if (k.art === 'teil') return Object.entries(k.teil.aussehen).every(([key, v]) => a[key as keyof Aussehen] === v);
    if (k.art === 'platz') return this.farbplatz === k.platz;
    return a[k.ziel] === k.farbe;
  }

  /** Vorschau: so sähe die Figur mit der gewählten Kachel aus (Anprobieren) */
  private vorschau(): Partial<Aussehen> {
    const k = this.gewaehlt();
    const a = { ...this.stand.figur.angezogen };
    if (!k) return a;
    if (k.art === 'teil') return { ...a, ...k.teil.aussehen };
    if (k.art === 'farbe') return { ...a, [k.ziel]: k.farbe };
    return a;
  }

  private gewaehlt(): Kachel | null {
    const z = this.kacheln();
    if (this.zeile < 0 || this.zeile >= z.length) return null;
    return z[this.zeile][Math.min(this.spalte, z[this.zeile].length - 1)] ?? null;
  }

  private melden(s: string): void {
    this.text = { s, zeit: 1.8 };
  }

  private speichernUndAnziehen(neu: Stand): void {
    this.stand = neu;
    speichern(this.o.ablage, this.stand);
    setzeAussehen(this.stand.figur.angezogen);
  }

  private zurMap(): void {
    if (this.weg) return;
    this.weg = true;
    this.ton.spielen('klick');
    this.blende.uebergang(() => this.o.zurMap(), ZURUECK.x + 60, ZURUECK.y + 17, !this.o.effekte);
  }

  /** Aktion auf der gewählten Kachel: Farbplatz wählen, sonst anziehen bzw. kaufen und anziehen */
  private waehlen(k: Kachel, ort: { x: number; y: number }): void {
    if (k.art === 'platz') {
      this.farbplatz = k.platz;
      this.ton.spielen('klick', 1.2);
      return;
    }
    const id = this.kachelId(k)!;
    const aenderung: Partial<Aussehen> = k.art === 'teil' ? k.teil.aussehen : { [k.ziel]: k.farbe };
    if (!besitzt(this.stand, id)) {
      const r = kaufen(this.stand, id, this.o.spielIds);
      if (r.ergebnis === 'gesperrt') {
        this.wackeln.stoss(16);
        this.ton.spielen('fehler', 1.3);
        this.melden('Krone: 3 Sterne in allen Spielen');
        return;
      }
      if (r.ergebnis === 'zuWenigMuenzen') {
        this.wackeln.stoss(16);
        this.ton.spielen('fehler', 1.3);
        const preis = k.art === 'teil' ? k.teil.preis : farbPreis(k.farbe);
        this.melden(`Noch ${preis - this.stand.muenzen} Münzen`);
        return;
      }
      if (r.ergebnis === 'gekauft') {
        const preis = this.stand.muenzen - r.stand.muenzen;
        for (let i = 0; i < Math.min(8, preis); i++) this.flug.push({ x: ort.x, y: ort.y, t: 0, verz: i * 0.08 });
        this.ton.spielen('muenze');
        this.figur.jubeln(1);
        this.speichernUndAnziehen(r.stand);
      }
    }
    const vorher = JSON.stringify(this.stand.figur.angezogen);
    this.speichernUndAnziehen(anziehen(this.stand, aenderung));
    this.figur.landen(3);
    this.ui.funken(110, 230, ['gold', 'hell'], { anzahl: 10, tempo: 200, streuung: Math.PI });
    this.ton.spielen('klick', 1.1);
    // Lesbarkeit hat eine Farbe angepasst (z. B. Auge gleich Körper): kurz sagen
    const soll = { ...JSON.parse(vorher), ...aenderung };
    const ist = this.stand.figur.angezogen as unknown as Record<string, unknown>;
    if (Object.keys(soll).some((key) => ist[key] !== soll[key])) this.melden('Farbe angepasst, damit alles lesbar bleibt');
  }

  schritt(e: Eingabe): void {
    this.zeit += DT;
    this.figur.schritt(DT);
    this.wackeln.schritt(DT);
    this.fx.schritt(DT);
    this.ui.schritt(DT);
    this.blende.schritt(DT);
    this.text.zeit = Math.max(0, this.text.zeit - DT);
    for (const f of this.flug) f.t += DT;
    const angekommen = this.flug.filter((f) => f.t - f.verz >= 0.5);
    for (const f of angekommen) this.ui.funken(f.x, f.y, 'gold', { anzahl: 4, tempo: 120, streuung: Math.PI });
    this.flug = this.flug.filter((f) => f.t - f.verz < 0.5);
    if (this.muenzenAnzeige > this.stand.muenzen) this.muenzenAnzeige = Math.max(this.stand.muenzen, this.muenzenAnzeige - DT * 14);
    else this.muenzenAnzeige = this.stand.muenzen;
    if (this.weg || (this.blende.aktiv && this.blende.zu > 0.05)) return;
    if (e.aktion) this.ton.wecken();

    const zeilen = this.kacheln();
    const n = zeilen.length;
    // Maus: zeigt auf Reiter, Kachel oder Knopf
    if (e.zeiger.aktiv) {
      const lz = this.letzterZeiger;
      if (!lz || lz.x !== e.zeiger.x || lz.y !== e.zeiger.y || e.klick) {
        this.letzterZeiger = { x: e.zeiger.x, y: e.zeiger.y };
        const t = this.treffer(e.zeiger.x, e.zeiger.y);
        if (t) {
          this.zeile = t.zeile;
          this.spalte = t.spalte;
          if (t.zeile === -1 && t.spalte !== this.reiter) this.reiterWechseln(t.spalte);
        }
      }
    }
    // Pfeile
    const { x: rx, y: ry } = e.richtungNeu;
    if (ry) {
      const vorher = this.zeile;
      this.zeile = Math.max(-1, Math.min(n, this.zeile + ry));
      if (this.zeile === -1) this.spalte = this.reiter;
      else if (vorher === -1) this.spalte = 0;
      this.ton.spielen('klick', 1.3);
    } else if (rx) {
      if (this.zeile === -1) this.reiterWechseln((this.reiter + rx + REITER.length) % REITER.length);
      else if (this.zeile < n) this.spalte = (Math.min(this.spalte, zeilen[this.zeile].length - 1) + rx + zeilen[this.zeile].length) % zeilen[this.zeile].length;
      this.ton.spielen('klick', 1.3);
    }
    if (e.aktion) {
      if (e.klick) {
        const t = this.treffer(e.zeiger.x, e.zeiger.y);
        if (!t) return;
        this.zeile = t.zeile;
        this.spalte = t.spalte;
      }
      if (this.zeile === n) this.zurMap();
      else if (this.zeile >= 0) {
        const k = this.gewaehlt();
        if (k) {
          const p = kachelOrt(this.zeile, Math.min(this.spalte, zeilen[this.zeile].length - 1));
          this.waehlen(k, { x: p.x + KB / 2, y: p.y + KH / 2 });
        }
      } else this.zeile = 0;
    }
  }

  private reiterWechseln(i: number): void {
    this.reiter = i;
    this.spalte = this.zeile === -1 ? i : 0;
  }

  /** Was liegt unter dem Zeiger? */
  private treffer(x: number, y: number): { zeile: number; spalte: number } | null {
    for (let i = 0; i < REITER.length; i++) {
      const rx = KX - 4 + i * 72;
      if (x >= rx && x <= rx + 68 && y >= REITER_Y && y <= REITER_Y + 30) return { zeile: -1, spalte: i };
    }
    const z = this.kacheln();
    for (let r = 0; r < z.length; r++)
      for (let c = 0; c < z[r].length; c++) {
        const p = kachelOrt(r, c);
        if (x >= p.x && x <= p.x + KB && y >= p.y && y <= p.y + KH) return { zeile: r, spalte: c };
      }
    if (x >= ZURUECK.x && x <= ZURUECK.x + ZURUECK.b && y >= ZURUECK.y && y <= ZURUECK.y + ZURUECK.h) return { zeile: z.length, spalte: 0 };
    return null;
  }

  pauseUmschalten(): void {
    this.zurMap();
  }

  zeichnen(g: Grafik): void {
    hintergrund(g, this.o.effekte);
    leiste(g, this.stand, this.muenzenAnzeige);

    // links: Figur groß von vorne und von der Seite (Vorschau = anprobieren)
    tafel(g, 16, 58, 224, 290);
    const v = this.vorschau();
    g.fillStyle = PALETTE.linie;
    kasten(g, 36, 284, 184, 6, 3);
    this.fx.leuchten(g, 92, 240, 90, 'spieler', 0.35);
    zeichneBewegteFigur(g, { x: 92, y: 284, groesse: 84, ansicht: 'vorne', aussehen: v }, this.figur);
    zeichneFigur(g, { x: 190, y: 284, groesse: 50, ansicht: 'seite', aussehen: v, blick: -1 });
    text(g, 'Anprobieren', 128, 312, 13, 'hell', 'center', 0.6);
    text(g, 'Esc: zurück', 128, 332, 11, 'hell', 'center', 0.4);

    // rechts: Reiter
    tafel(g, 248, 58, 380, 290);
    REITER.forEach((r, i) => {
      const k = { x: KX - 4 + i * 72, y: REITER_Y, b: 68, h: 30, text: r.name };
      const aktiv = i === this.reiter;
      if (aktiv || (this.zeile === -1 && this.spalte === i)) knopf(g, k, true, this.zeile === -1 ? 0.6 : 0);
      else knopf(g, k, false);
    });

    // Kacheln
    const zeilen = this.kacheln();
    zeilen.forEach((reihe, r) =>
      reihe.forEach((k, c) => {
        const p = kachelOrt(r, c);
        const gewaehlt = this.zeile === r && Math.min(this.spalte, reihe.length - 1) === c;
        const wx = gewaehlt ? this.wackeln.wert * 4 : 0;
        this.kachelZeichnen(g, k, p.x + wx, p.y, gewaehlt);
      }),
    );
    knopf(g, ZURUECK, this.zeile === zeilen.length, this.zeile === zeilen.length ? 0.6 : 0);

    // Münzflug: von der Anzeige oben links zur Kachel
    for (const f of this.flug) {
      const t = Math.max(0, Math.min(1, (f.t - f.verz) / 0.5));
      if (f.t < f.verz) continue;
      const x = MUENZE_OBEN.x + (f.x - MUENZE_OBEN.x) * t;
      const y = MUENZE_OBEN.y + (f.y - MUENZE_OBEN.y) * t - Math.sin(t * Math.PI) * 60;
      this.ui.leuchten(g, x, y, 20, 'gold', 0.6);
      muenze(g, x, y, 9, PALETTE.gold, PALETTE.tiefe);
    }
    this.fx.weltBeginnen(g);
    this.fx.weltBeenden(g);
    this.ui.weltBeginnen(g);
    this.ui.weltBeenden(g);
    hinweis(g, this.text.s, this.text.zeit);
    this.blende.zeichnen(g);
  }

  private kachelZeichnen(g: Grafik, k: Kachel, x: number, y: number, gewaehlt: boolean): void {
    const an = this.angezogen(k);
    g.fillStyle = gewaehlt ? PALETTE.spieler : an ? PALETTE.gut : PALETTE.linie;
    kasten(g, x, y, KB, KH, 8);
    g.fillStyle = PALETTE.tiefe;
    kasten(g, x + 4, y + 4, KB - 8, KH - 8, 6);
    const mx = x + KB / 2;
    if (k.art === 'platz') {
      // Farbplatz: Name und aktuelle Farbe
      const f = this.stand.figur.angezogen[k.platz];
      g.fillStyle = FIGUR_PALETTE[f];
      kreis(g, mx, y + 22, 10);
      text(g, k.name, mx, y + 44, 12, 'hell', 'center', 0.9);
      return;
    }
    const a = this.stand.figur.angezogen;
    if (k.art === 'teil') {
      const ansicht = k.teil.reiter === 'auge' ? 'seite' : 'vorne';
      zeichneFigur(g, { x: mx, y: y + 34, groesse: 24, ansicht, aussehen: { ...a, ...k.teil.aussehen } });
    } else if (k.ziel === 'autoFarbe') {
      const vorher = { ...a };
      setzeAussehen({ ...a, autoFarbe: k.farbe });
      g.save();
      g.translate(mx, y + 22);
      g.scale(0.85, 0.85);
      goKart(g);
      g.restore();
      setzeAussehen(vorher);
    } else {
      g.fillStyle = FIGUR_PALETTE[k.farbe];
      kreis(g, mx, y + 22, 12);
      if (k.farbe === 'nacht') {
        g.strokeStyle = PALETTE.linie;
        g.lineWidth = 4;
        g.beginPath();
        g.arc(mx, y + 22, 12, 0, Math.PI * 2);
        g.stroke();
      }
    }
    // unten: Preis, sonst Name/„an“
    const id = this.kachelId(k)!;
    const name = k.art === 'teil' ? k.teil.name : '';
    if (besitzt(this.stand, id)) {
      if (an || name) text(g, an ? 'an' : name, mx, y + KH - 10, 11, an ? 'gut' : 'hell', 'center', an ? 1 : 0.7);
    } else {
      const preis = k.art === 'teil' ? k.teil.preis : farbPreis(k.farbe);
      const gesperrt = k.art === 'teil' && k.teil.nurMitAllenSternen && !alleSterne(this.stand, this.o.spielIds);
      const genug = this.stand.muenzen >= preis && !gesperrt;
      muenze(g, mx - 9, y + KH - 10, 6, genug ? PALETTE.gold : PALETTE.linie, PALETTE.tiefe);
      text(g, String(preis), mx + 1, y + KH - 9, 12, genug ? 'gold' : 'hell', 'left', genug ? 1 : 0.6);
    }
  }

  /** Zustand für Tests */
  info() {
    const z = this.kacheln();
    return {
      phase: 'schrank',
      reiter: REITER[this.reiter].id,
      zeile: this.zeile,
      spalte: this.spalte,
      zeilen: z.length,
      farbplatz: this.farbplatz,
      muenzen: this.stand.muenzen,
      gekauft: [...this.stand.figur.gekauft],
      angezogen: { ...this.stand.figur.angezogen },
    };
  }
}
