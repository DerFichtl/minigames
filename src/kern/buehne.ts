import { PALETTE } from './palette';

/** Logische Bühne 640 × 360, Maßeinheit 20 px (Konzept Abschnitt 3; das Raster wird nicht gezeichnet). */
export const BREITE = 640;
export const HOEHE = 360;
export const RASTER = 20;

/** Das Zeichen-Werkzeug der Spiele: Canvas 2D in Bühnen-Koordinaten. */
export type Grafik = CanvasRenderingContext2D;

export interface Abbildung {
  /** Bühnen-Pixel je CSS-Pixel */
  massstab: number;
  /** linker/oberer Rand der Bühne im Fenster (CSS-Pixel) */
  x: number;
  y: number;
}

/** Wie die Bühne in ein Fenster passt (größtmöglich, Seitenverhältnis bleibt, Rest ist Rand). */
export function einpassen(fensterB: number, fensterH: number): Abbildung {
  const massstab = Math.max(0.1, Math.min(fensterB / BREITE, fensterH / HOEHE));
  return {
    massstab,
    x: Math.round((fensterB - BREITE * massstab) / 2),
    y: Math.round((fensterH - HOEHE * massstab) / 2),
  };
}

/** Fenster-Koordinaten (CSS-Pixel, relativ zur Leinwand) in Bühnen-Koordinaten. */
export function fensterZuBuehne(px: number, py: number, a: Abbildung): { x: number; y: number } {
  return { x: (px - a.x) / a.massstab, y: (py - a.y) / a.massstab };
}

export interface Buehne {
  leinwand: HTMLCanvasElement;
  g: Grafik;
  abbildung: Abbildung;
  /** setzt die Transformation für einen neuen Frame (Rand in Grundfarbe, Bühne skaliert) */
  beginnen(): void;
}

/**
 * Legt die Leinwand an. `fest` = genau 640 × 360 CSS-Pixel (für Prüfbilder),
 * sonst füllt sie das Fenster und wird mit der Pixeldichte des Geräts scharf gezeichnet.
 */
export function neueBuehne(eltern: HTMLElement, fest = false): Buehne {
  const leinwand = document.createElement('canvas');
  leinwand.style.display = 'block';
  leinwand.style.touchAction = 'none';
  eltern.appendChild(leinwand);
  const g = leinwand.getContext('2d', { alpha: false })!;
  let breiteCss = BREITE;
  let hoeheCss = HOEHE;
  let dichte = 1;

  const b: Buehne = {
    leinwand,
    g,
    abbildung: einpassen(BREITE, HOEHE),
    beginnen() {
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.globalAlpha = 1;
      g.globalCompositeOperation = 'source-over';
      g.fillStyle = PALETTE.nacht;
      g.fillRect(0, 0, leinwand.width, leinwand.height);
      const a = b.abbildung;
      g.setTransform(a.massstab * dichte, 0, 0, a.massstab * dichte, a.x * dichte, a.y * dichte);
      g.save();
      g.beginPath();
      g.rect(0, 0, BREITE, HOEHE);
      g.clip();
    },
  };

  const anpassen = () => {
    dichte = Math.min(3, window.devicePixelRatio || 1);
    breiteCss = fest ? BREITE : window.innerWidth;
    hoeheCss = fest ? HOEHE : window.innerHeight;
    leinwand.style.width = `${breiteCss}px`;
    leinwand.style.height = `${hoeheCss}px`;
    leinwand.width = Math.round(breiteCss * dichte);
    leinwand.height = Math.round(hoeheCss * dichte);
    b.abbildung = einpassen(breiteCss, hoeheCss);
  };
  anpassen();
  if (!fest) window.addEventListener('resize', anpassen);
  return b;
}
