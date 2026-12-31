import type { Grafik } from './buehne';
import { Feder, klemmen } from './effekte/federn';
import { kasten } from './formen';
import { PALETTE } from './palette';

/**
 * Die gemeinsame Spielfigur („Blocky“): abgerundeter Cyan-Block, von der Seite ein Auge, von vorne zwei.
 * Cyan heißt in allen Spielen „das bist du“. Personalisiert wird später über Teile (kopf/auge/oben/unten),
 * nicht über die Körperfarbe. Standard: keine Teile.
 */

export type FigurAnsicht = 'seite' | 'vorne' | 'oben';
export type Stimmung = 'normal' | 'freut' | 'aergert';
export type TeilPlatz = 'kopf' | 'auge' | 'oben' | 'unten';
/** Teile je Platz als Kennung (z. B. kopf: 'kappe'); fehlend oder 'keine' = Standard */
export type Teile = Partial<Record<TeilPlatz, string>>;

export interface FigurOptionen {
  /** Fußpunkt (Mitte unten) bei Seite/Vorne, Mitte bei „oben“ */
  x: number;
  y: number;
  /** Kantenlänge des Körpers in px (Standard 30, wie der Läufer in Springen) */
  groesse?: number;
  ansicht?: FigurAnsicht;
  /** Blickrichtung (Seite) bzw. Fahrtrichtung (oben): 1 = rechts, -1 = links */
  blick?: 1 | -1;
  stimmung?: Stimmung;
  teile?: Teile;
  /** Stauchen/Strecken um den Fußpunkt (z. B. aus Feder.quetschung()) */
  sb?: number;
  sh?: number;
  /** 0 = Augen offen, 1 = zu */
  blinzeln?: number;
  deckkraft?: number;
  /** zusätzlicher Versatz (z. B. Hüpfer, Wackeln) */
  dx?: number;
  dy?: number;
}

/** Zeichner für ein Teil: bekommt die Körper-Maße (lokal, Fußpunkt = 0,0, Körper von -g bis 0 in y). */
export type TeilZeichner = (g: Grafik, m: { groesse: number; ansicht: FigurAnsicht; blick: 1 | -1 }) => void;

/**
 * Teile-Katalog: Hier kommen später nur Daten bzw. kleine Zeichner dazu (nach dem Ja des Nutzers).
 * Unbekannte Kennungen werden ignoriert, die Figur sieht dann aus wie Standard.
 */
export const TEILE: Record<TeilPlatz, Record<string, TeilZeichner>> = { kopf: {}, auge: {}, oben: {}, unten: {} };

const ecke = (s: number) => Math.max(4, Math.round(s * 0.15));

/** Auge als Kasten (x, y = links oben), Höhe schrumpft beim Blinzeln bis auf 4 px (Mindest-Linienstärke) */
function auge(g: Grafik, x: number, y: number, b: number, h: number, stimmung: Stimmung, blinzeln: number, blick: number): void {
  if (stimmung === 'freut') {
    // Augen als Striche, leicht nach oben gewölbt
    const sh = 4;
    g.beginPath();
    g.roundRect(x, y + h / 2 - sh / 2, b, sh, 2);
    g.fill();
    return;
  }
  const hh = Math.max(4, h * (1 - klemmen(blinzeln, 0, 1)));
  const yy = y + (h - hh) / 2;
  if (stimmung === 'aergert' && hh > 5) {
    // ärgert sich: obere Kante schräg, zur Mitte (vorne) bzw. nach vorn (Seite) hin tiefer; blick = Richtung der tiefen Seite
    const schraeg = Math.min(hh * 0.45, b * 0.5);
    const innen = blick > 0 ? x + b : x;
    const aussen = blick > 0 ? x : x + b;
    g.beginPath();
    g.moveTo(innen, yy + schraeg);
    g.lineTo(aussen, yy);
    g.lineTo(aussen, yy + hh);
    g.lineTo(innen, yy + hh);
    g.closePath();
    g.fill();
    return;
  }
  kasten(g, x, yy, b, hh, Math.min(3, hh / 2, b / 2));
}

function teileZeichnen(g: Grafik, teile: Teile | undefined, plaetze: TeilPlatz[], m: Parameters<TeilZeichner>[1]): boolean {
  let gezeichnet = false;
  for (const p of plaetze) {
    const id = teile?.[p];
    const z = id && id !== 'keine' ? TEILE[p][id] : undefined;
    if (z) {
      z(g, m);
      gezeichnet = true;
    }
  }
  return gezeichnet;
}

/** kleinste Größe der Figur: darunter passen zwei 4-px-Augen mit Rand nicht mehr hinein */
export const FIGUR_MIN = 14;

/** Rand zwischen Auge und Körperkante (px): mindestens 2, bei großen Figuren 12 % */
export const augenRand = (s: number) => Math.max(2, s * 0.12);

/**
 * Augen der Figur von der Seite bzw. von vorne (Fußpunkt 0,0, Körper -s/2..s/2 × -s..0) als Rechtecke.
 * Augen bleiben immer mit augenRand innerhalb des Körpers und sind mindestens 4 px groß (Mindest-Linienstärke).
 */
export function augenMasse(
  s: number,
  ansicht: 'seite' | 'vorne',
  blick: number,
): { x: number; y: number; b: number; h: number; blick: number }[] {
  const halb = s / 2 - augenRand(s);
  const ay = -s + Math.round(s * 0.27);
  const ah = Math.max(4, Math.round(s * 0.27));
  if (ansicht === 'seite') {
    const ab = Math.max(4, Math.min(Math.round(s * 0.34), Math.floor(halb)));
    const vor = Math.max(0, Math.min(Math.round(s * 0.07), Math.floor(halb - ab)));
    return [{ x: blick > 0 ? vor : -vor - ab, y: ay, b: ab, h: ah, blick }];
  }
  const ab = Math.max(4, Math.min(Math.round(s * 0.22), Math.floor(halb) - 1));
  const abstand = Math.max(1, Math.min(Math.round(s * 0.08), Math.floor(halb - ab)));
  return [
    { x: -abstand - ab, y: ay, b: ab, h: ah, blick: 1 },
    { x: abstand, y: ay, b: ab, h: ah, blick: -1 },
  ];
}

/** Zeichnet die Figur. Nur Palettenfarben, keine Schrift, Linien ab 4 px. */
export function zeichneFigur(g: Grafik, o: FigurOptionen): void {
  const s = o.groesse ?? 30;
  const ansicht = o.ansicht ?? 'seite';
  const blick = o.blick ?? 1;
  const stimmung = o.stimmung ?? 'normal';
  const blinzeln = o.blinzeln ?? 0;
  const r = ecke(s);
  g.save();
  g.translate(o.x + (o.dx ?? 0), o.y + (o.dy ?? 0));
  if (o.deckkraft !== undefined && o.deckkraft < 1) g.globalAlpha *= Math.max(0, o.deckkraft);
  const m = { groesse: s, ansicht, blick };

  if (ansicht === 'oben') {
    // von oben: Mitte (0,0); das Auge sieht man als Streifen an der Vorderkante
    g.scale(o.sb ?? 1, o.sh ?? 1);
    g.fillStyle = PALETTE.spieler;
    kasten(g, -s / 2, -s / 2, s, s, r);
    teileZeichnen(g, o.teile, ['unten', 'oben'], m);
    g.fillStyle = PALETTE.nacht;
    const ab = Math.max(4, Math.round(s * 0.2));
    const ah = Math.max(8, Math.round(s * 0.55));
    const ax = blick > 0 ? s / 2 - ab - Math.max(2, s * 0.08) : -s / 2 + Math.max(2, s * 0.08);
    if (!teileZeichnen(g, o.teile, ['auge'], m)) kasten(g, ax, -ah / 2, ab, ah, Math.min(3, ab / 2));
    teileZeichnen(g, o.teile, ['kopf'], m);
    g.restore();
    return;
  }

  // Seite / vorne: Fußpunkt (0,0), Körper von y = -s bis 0
  g.scale(o.sb ?? 1, o.sh ?? 1);
  g.fillStyle = PALETTE.spieler;
  kasten(g, -s / 2, -s, s, s, r);
  teileZeichnen(g, o.teile, ['unten', 'oben'], m);
  g.fillStyle = PALETTE.nacht;
  if (!teileZeichnen(g, o.teile, ['auge'], m)) {
    for (const a of augenMasse(s, ansicht, blick)) auge(g, a.x, a.y, a.b, a.h, stimmung, blinzeln, a.blick);
  }
  teileZeichnen(g, o.teile, ['kopf'], m);
  g.restore();
}

/**
 * Kleine Animationen der Figur: Feder (Landen, Stauchen), seltenes Blinzeln, Jubel-Hüpfer, Ärger-Wackeln.
 * Ohne Zufall: Blinzeln in festem, leicht wechselndem Takt.
 */
export class FigurBewegung {
  readonly feder = new Feder(0, 320, 13);
  private zeit = 0;
  private naechstes = 2.6;
  private blinzelZeit = -1;
  private jubelZeit = 0;
  private aergerZeit = 0;
  private zaehler = 0;

  /** Landen/Aufprall: staucht (Stärke etwa 1–4) */
  landen(staerke = 2): void {
    this.feder.stoss(staerke);
  }
  /** Jubel-Hüpfer (zwei kleine Sprünge) */
  jubeln(dauer = 0.7): void {
    this.jubelZeit = dauer;
  }
  /** kurz ärgern: Wackeln, böse Augen */
  aergern(dauer = 0.6): void {
    this.aergerZeit = dauer;
  }

  schritt(dt: number): void {
    this.zeit += dt;
    this.feder.schritt(dt);
    this.jubelZeit = Math.max(0, this.jubelZeit - dt);
    this.aergerZeit = Math.max(0, this.aergerZeit - dt);
    if (this.blinzelZeit >= 0) {
      this.blinzelZeit += dt;
      if (this.blinzelZeit > 0.16) this.blinzelZeit = -1;
    } else if (this.zeit >= this.naechstes) {
      this.blinzelZeit = 0;
      this.zaehler++;
      this.naechstes = this.zeit + 2.4 + ((this.zaehler * 7) % 5) * 0.4;
    }
  }

  /** aktuelle Stimmung aus Jubel/Ärger, sonst die Grundstimmung */
  stimmung(grund: Stimmung = 'normal'): Stimmung {
    if (this.aergerZeit > 0) return 'aergert';
    if (this.jubelZeit > 0) return 'freut';
    return grund;
  }

  /** Werte für zeichneFigur: Stauchen, Hüpfer, Wackeln, Blinzeln */
  werte(): Pick<FigurOptionen, 'sb' | 'sh' | 'dx' | 'dy' | 'blinzeln'> {
    const [sb, sh] = this.feder.quetschung();
    const hupf = this.jubelZeit > 0 ? -Math.abs(Math.sin(this.jubelZeit * Math.PI * 2 / 0.35)) * 10 : 0;
    const wackel = this.aergerZeit > 0 ? Math.sin(this.aergerZeit * 60) * 3 * Math.min(1, this.aergerZeit * 4) : 0;
    const b = this.blinzelZeit >= 0 ? Math.sin((this.blinzelZeit / 0.16) * Math.PI) : 0;
    return { sb, sh, dx: wackel, dy: hupf, blinzeln: b };
  }
}

/** Abkürzung: Figur mit Bewegung zeichnen */
export function zeichneBewegteFigur(g: Grafik, o: FigurOptionen, b: FigurBewegung): void {
  const w = b.werte();
  zeichneFigur(g, {
    ...o,
    ...w,
    sb: (o.sb ?? 1) * (w.sb ?? 1),
    sh: (o.sh ?? 1) * (w.sh ?? 1),
    dx: (o.dx ?? 0) + (w.dx ?? 0),
    dy: (o.dy ?? 0) + (w.dy ?? 0),
    stimmung: b.stimmung(o.stimmung),
  });
}

/** halbdurchsichtige Figur (z. B. geschützt nach Treffer) */
export const SCHUTZ_DECKKRAFT = 0.5;

