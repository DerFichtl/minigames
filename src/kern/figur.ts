import type { Grafik } from './buehne';
import { Feder, klemmen } from './effekte/federn';
import { kasten, kreis } from './formen';
import { FIGUR_FARBEN, FIGUR_PALETTE, type FigurFarbe, figurHelligkeit } from './palette';

/**
 * Die gemeinsame Spielfigur („Blocky“): abgerundeter Cyan-Block, von der Seite ein Auge, von vorne zwei.
 * Standard: Cyan-Körper, dunkles Auge, nichts an. Personalisiert über den Schrank: Kopfbedeckung, Augenform, Hose
 * und Farben für Körper, Auge, Kopfbedeckung, Hose und Auto (Nutzer 31.12.2026: alles einfärbbar).
 */

export type FigurAnsicht = 'seite' | 'vorne' | 'oben';
export type Stimmung = 'normal' | 'freut' | 'aergert';

/** Kopfbedeckungen (Nutzer 31.12.: Kappe, Stirnband ohne flatternden Teil, Antenne, Krone; Mütze fällt weg) */
export const KOEPFE = ['keine', 'kappe', 'stirnband', 'antenne', 'krone'] as const;
export type Kopf = (typeof KOEPFE)[number];
/** Augenformen (alle vom Nutzer bestätigt) */
export const AUGEN = ['rund', 'punkt', 'schmal', 'gross', 'visier'] as const;
export type Auge = (typeof AUGEN)[number];
/** Ober-/Unterteil: nur noch die Hose */
export const HOSEN = ['keine', 'hose'] as const;
export type Hose = (typeof HOSEN)[number];

/** Wie die Figur aussieht: Teile und Farben (alles einfärbbar, auch Körper und Auge) */
export interface Aussehen {
  koerper: FigurFarbe;
  auge: Auge;
  augeFarbe: FigurFarbe;
  kopf: Kopf;
  kopfFarbe: FigurFarbe;
  hose: Hose;
  hoseFarbe: FigurFarbe;
  /** Farbe des Autos (Spurwechsel) */
  autoFarbe: FigurFarbe;
}

/** Standard: Cyan-Körper, dunkles rundes Auge, nichts an */
export const STANDARD_AUSSEHEN: Aussehen = {
  koerper: 'cyan',
  auge: 'rund',
  augeFarbe: 'nacht',
  kopf: 'keine',
  kopfFarbe: 'hell',
  hose: 'keine',
  hoseFarbe: 'dunkelblau',
  autoFarbe: 'hell',
};

/** Körperfarben: alles außer Nacht (die Figur verschwände im Hintergrund) */
export const KOERPER_FARBEN: FigurFarbe[] = FIGUR_FARBEN.filter((f) => f !== 'nacht');

/**
 * Lesbarkeit: Auge hebt sich immer vom Körper ab (sonst dunkel bzw. hell), Hose und Kopfbedeckung nie in Körperfarbe,
 * Körper nie Nacht. Unbekannte Werte werden zum Standard.
 */
export function lesbar(roh: Partial<Aussehen>): Aussehen {
  const a: Aussehen = { ...STANDARD_AUSSEHEN };
  const farbe = (v: unknown, ersatz: FigurFarbe) => (FIGUR_FARBEN.includes(v as FigurFarbe) ? (v as FigurFarbe) : ersatz);
  a.koerper = KOERPER_FARBEN.includes(roh.koerper as FigurFarbe) ? (roh.koerper as FigurFarbe) : STANDARD_AUSSEHEN.koerper;
  a.auge = AUGEN.includes(roh.auge as Auge) ? (roh.auge as Auge) : STANDARD_AUSSEHEN.auge;
  a.kopf = KOEPFE.includes(roh.kopf as Kopf) ? (roh.kopf as Kopf) : STANDARD_AUSSEHEN.kopf;
  a.hose = HOSEN.includes(roh.hose as Hose) ? (roh.hose as Hose) : STANDARD_AUSSEHEN.hose;
  a.augeFarbe = farbe(roh.augeFarbe, STANDARD_AUSSEHEN.augeFarbe);
  a.kopfFarbe = farbe(roh.kopfFarbe, STANDARD_AUSSEHEN.kopfFarbe);
  a.hoseFarbe = farbe(roh.hoseFarbe, STANDARD_AUSSEHEN.hoseFarbe);
  a.autoFarbe = farbe(roh.autoFarbe, STANDARD_AUSSEHEN.autoFarbe);
  const kHell = figurHelligkeit(a.koerper);
  const gegen = (): FigurFarbe => (kHell > 0.45 ? 'nacht' : 'hell');
  if (Math.abs(figurHelligkeit(a.augeFarbe) - kHell) < 0.3) a.augeFarbe = gegen();
  if (a.hoseFarbe === a.koerper || Math.abs(figurHelligkeit(a.hoseFarbe) - kHell) < 0.08) a.hoseFarbe = kHell > 0.45 ? 'dunkelblau' : 'hell';
  if (a.kopfFarbe === a.koerper) a.kopfFarbe = gegen() === 'nacht' ? 'dunkelblau' : 'hell';
  return a;
}

/** Das Aussehen, das überall gilt (Spiele, Map, Zuschauer, Leben-Köpfe, Ende-Tafel); setzt die Hülle/Map aus dem Speicherstand. */
let aktuell: Aussehen = STANDARD_AUSSEHEN;
export function setzeAussehen(a: Partial<Aussehen>): void {
  aktuell = lesbar(a);
}
export function aktuellesAussehen(): Aussehen {
  return aktuell;
}
/** Autofarbe (für Spurwechsel) */
export function autoFarbe(): string {
  return FIGUR_PALETTE[aktuell.autoFarbe];
}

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
  /** eigenes Aussehen (Schrank-Vorschau); sonst das aktuelle */
  aussehen?: Partial<Aussehen>;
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

const ecke = (s: number) => Math.max(4, Math.round(s * 0.15));
const F = (f: FigurFarbe) => FIGUR_PALETTE[f];

/** ein Auge, (x, y) = links oben, b × h; Form, Stimmung, Blinzeln */
function auge(g: Grafik, a: Aussehen, x: number, y: number, b: number, h: number, stimmung: Stimmung, blinzeln: number, innen: number): void {
  g.fillStyle = F(a.augeFarbe);
  const zu = klemmen(blinzeln, 0, 1);
  if (stimmung === 'freut' || zu > 0.85) {
    // Augen als Striche
    g.beginPath();
    g.roundRect(x, y + h / 2 - 2, b, 4, 2);
    g.fill();
    return;
  }
  const form = a.auge;
  if (form === 'punkt') {
    const r = Math.max(2.5, Math.min(b, h) * 0.38) * (1 - zu * 0.5);
    kreis(g, x + b / 2, y + h / 2, r);
    return;
  }
  if (form === 'gross') {
    const r = Math.max(3, Math.min(Math.max(b, h) * 0.62, b / 2 + 3, h / 2 + 3));
    const cx = x + b / 2;
    const cy = y + h / 2;
    g.fillStyle = F(a.augeFarbe === 'hell' ? 'nacht' : 'hell');
    kreis(g, cx, cy, r * (1 - zu * 0.6));
    g.fillStyle = F(a.augeFarbe === 'hell' ? 'hell' : a.augeFarbe);
    kreis(g, cx + innen * r * 0.25, cy, Math.max(2, r * 0.48));
    return;
  }
  const hh0 = form === 'schmal' ? Math.max(4, h * 0.42) : h;
  const hh = Math.max(4, hh0 * (1 - zu));
  const yy = y + (h - hh) / 2;
  if (stimmung === 'aergert' && hh > 5) {
    // ärgert sich: obere Kante schräg, zur Mitte (vorne) bzw. nach vorn (Seite) hin tiefer
    const schraeg = Math.min(hh * 0.45, b * 0.5);
    const tief = innen > 0 ? x + b : x;
    const hoch = innen > 0 ? x : x + b;
    g.beginPath();
    g.moveTo(tief, yy + schraeg);
    g.lineTo(hoch, yy);
    g.lineTo(hoch, yy + hh);
    g.lineTo(tief, yy + hh);
    g.closePath();
    g.fill();
    return;
  }
  kasten(g, x, yy, b, hh, Math.min(3, hh / 2, b / 2));
}

/** Kopfbedeckung (Seite/vorne), Körper von y = -s bis 0 */
function kopfZeichnen(g: Grafik, a: Aussehen, s: number, ansicht: FigurAnsicht, blick: number): void {
  if (a.kopf === 'keine') return;
  const dick = Math.max(4, Math.round(s * 0.14));
  g.fillStyle = F(a.kopfFarbe);
  if (a.kopf === 'kappe') {
    // Kappe: Haube auf dem Kopf, Schirm nach vorn (Seite) bzw. quer (vorne)
    const h = Math.max(5, Math.round(s * 0.26));
    kasten(g, -s / 2 - 1, -s - h + Math.round(s * 0.08), s + 2, h, Math.min(ecke(s) + 2, h));
    if (ansicht === 'seite') kasten(g, blick > 0 ? s / 2 - 2 : -s / 2 - Math.round(s * 0.32) + 2, -s + Math.round(s * 0.04), Math.round(s * 0.32), dick * 0.8, 2);
    else kasten(g, -s / 2 - 3, -s + Math.round(s * 0.04), s + 6, Math.max(4, dick * 0.7), 2);
  } else if (a.kopf === 'stirnband') {
    // Stirnband: nur das Band (ohne flatterndes Ende), über die Stirn
    kasten(g, -s / 2 - 1, -s + Math.round(s * 0.1), s + 2, dick, 2);
  } else if (a.kopf === 'antenne') {
    const hoch = Math.max(8, Math.round(s * 0.4));
    kasten(g, -2, -s - hoch, 4, hoch + 2, 2);
    kreis(g, 0, -s - hoch, Math.max(3, s * 0.11));
  } else if (a.kopf === 'krone') {
    // Krone: drei Zacken auf einem Reif
    const b = s * 0.8;
    const h = Math.max(6, s * 0.3);
    const y0 = -s + 2;
    g.beginPath();
    g.moveTo(-b / 2, y0);
    g.lineTo(-b / 2, y0 - h);
    g.lineTo(-b / 4, y0 - h * 0.5);
    g.lineTo(0, y0 - h);
    g.lineTo(b / 4, y0 - h * 0.5);
    g.lineTo(b / 2, y0 - h);
    g.lineTo(b / 2, y0);
    g.closePath();
    g.fill();
  }
}

/** Kopfbedeckung von oben, Mitte (0, 0) */
function kopfOben(g: Grafik, a: Aussehen, s: number, blick: number): void {
  if (a.kopf === 'keine') return;
  g.fillStyle = F(a.kopfFarbe);
  if (a.kopf === 'kappe') {
    kasten(g, -s * 0.4, -s * 0.4, s * 0.8, s * 0.8, Math.max(3, s * 0.2));
    kasten(g, blick > 0 ? s * 0.35 : -s * 0.65, -s * 0.3, s * 0.3, s * 0.6, 3);
  } else if (a.kopf === 'stirnband') {
    g.strokeStyle = F(a.kopfFarbe);
    g.lineWidth = 4;
    g.beginPath();
    g.roundRect(-s / 2 + 2, -s / 2 + 2, s - 4, s - 4, Math.max(3, ecke(s) - 1));
    g.stroke();
  } else if (a.kopf === 'antenne') {
    kreis(g, 0, 0, Math.max(3, s * 0.16));
  } else if (a.kopf === 'krone') {
    g.strokeStyle = F(a.kopfFarbe);
    g.lineWidth = 4;
    g.beginPath();
    g.roundRect(-s * 0.32, -s * 0.32, s * 0.64, s * 0.64, 2);
    g.stroke();
    for (const [dx, dy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) kreis(g, dx * s * 0.32, dy * s * 0.32, 2.5);
  }
}

/** Zeichnet die Figur. Nur Palettenfarben und die zwei Figur-Töne, keine Schrift, Linien ab 4 px. */
export function zeichneFigur(g: Grafik, o: FigurOptionen): void {
  const s = o.groesse ?? 30;
  const ansicht = o.ansicht ?? 'seite';
  const blick = o.blick ?? 1;
  const stimmung = o.stimmung ?? 'normal';
  const blinzeln = o.blinzeln ?? 0;
  const a = o.aussehen ? lesbar({ ...aktuell, ...o.aussehen }) : aktuell;
  const r = ecke(s);
  g.save();
  g.translate(o.x + (o.dx ?? 0), o.y + (o.dy ?? 0));
  if (o.deckkraft !== undefined && o.deckkraft < 1) g.globalAlpha *= Math.max(0, o.deckkraft);
  g.scale(o.sb ?? 1, o.sh ?? 1);

  if (ansicht === 'oben') {
    // von oben: Mitte (0,0); das Auge sieht man als Streifen an der Vorderkante, dazu die Kopfbedeckung
    g.fillStyle = F(a.koerper);
    kasten(g, -s / 2, -s / 2, s, s, r);
    g.fillStyle = F(a.augeFarbe);
    const ab = Math.max(4, Math.round(s * 0.2));
    const ah = Math.max(8, Math.round(s * 0.55));
    const ax = blick > 0 ? s / 2 - ab - Math.max(2, s * 0.08) : -s / 2 + Math.max(2, s * 0.08);
    kasten(g, ax, -ah / 2, ab, ah, Math.min(3, ab / 2));
    kopfOben(g, a, s, blick);
    g.restore();
    return;
  }

  // Seite / vorne: Fußpunkt (0,0), Körper von y = -s bis 0
  g.fillStyle = F(a.koerper);
  kasten(g, -s / 2, -s, s, s, r);
  if (a.hose === 'hose') {
    // Hose: unteres Drittel; von vorne mit Spalt zwischen den Beinen
    const hh = Math.max(6, Math.round(s * 0.34));
    g.fillStyle = F(a.hoseFarbe);
    g.save();
    g.beginPath();
    g.roundRect(-s / 2, -s, s, s, r);
    g.clip();
    g.fillRect(-s / 2, -hh, s, hh);
    g.restore();
    if (ansicht === 'vorne' && s >= 20) {
      g.fillStyle = F(a.koerper);
      kasten(g, -2, -Math.round(hh * 0.55), 4, Math.round(hh * 0.55) + 1, 1);
    }
  }
  const augen = augenMasse(s, ansicht, blick);
  const halb = Math.floor(s / 2 - augenRand(s));
  if (a.auge === 'visier') {
    // Visier: ein breiter Balken (vorne über beide Augen, von der Seite etwas breiter), bleibt im Körper
    const e = augen[0];
    const ab = ansicht === 'seite' ? Math.max(e.b, Math.min(Math.round(s * 0.4), halb)) : Math.max(4, 2 * halb);
    const ax = ansicht === 'seite' ? (blick > 0 ? Math.min(e.x, halb - ab) : Math.max(e.x - (ab - e.b), -halb)) : -halb;
    auge(g, a, ax, e.y, ab, e.h, stimmung === 'aergert' ? 'normal' : stimmung, blinzeln, blick);
  } else for (const e of augen) auge(g, a, e.x, e.y, e.b, e.h, stimmung, blinzeln, e.blick);
  kopfZeichnen(g, a, s, ansicht, blick);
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

