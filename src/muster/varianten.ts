import type { Grafik } from '../kern/buehne';
import { hintergrund } from '../kern/effekte';
import type { Eingabe } from '../kern/eingabe';
import { AUGEN, type Aussehen, KOEPFE, KOERPER_FARBEN, zeichneFigur } from '../kern/figur';
import { tafel, text } from '../kern/huelle';

/**
 * Variantenbogen v2 (?varianten): alle Teile nach der Nutzer-Rückmeldung vom 31.12.2026
 * (Kopf: Kappe, Stirnband, Antenne, Krone; Auge: rund, Punkt, schmal, groß, Visier; nur Hose; alles einfärbbar).
 */
const NAMEN: Record<string, string> = {
  keine: 'ohne',
  kappe: 'Kappe',
  stirnband: 'Stirnband',
  antenne: 'Antenne',
  krone: 'Krone',
  rund: 'rund',
  punkt: 'Punkt',
  schmal: 'schmal',
  gross: 'groß',
  visier: 'Visier',
};

const KOMBIS: Partial<Aussehen>[] = [
  { koerper: 'orange', kopf: 'krone', kopfFarbe: 'gold', auge: 'visier', augeFarbe: 'nacht' },
  { koerper: 'violett', kopf: 'kappe', kopfFarbe: 'hell', hose: 'hose', hoseFarbe: 'dunkelblau' },
  { koerper: 'gruen', kopf: 'stirnband', kopfFarbe: 'pink', auge: 'schmal' },
  { koerper: 'pink', kopf: 'antenne', kopfFarbe: 'gold', auge: 'gross' },
  { koerper: 'hell', kopf: 'kappe', kopfFarbe: 'cyan', hose: 'hose', hoseFarbe: 'violett', auge: 'punkt' },
  { koerper: 'dunkelblau', kopf: 'krone', kopfFarbe: 'gold', auge: 'rund', augeFarbe: 'hell', hose: 'hose', hoseFarbe: 'orange' },
];

export class Varianten {
  schritt(_e: Eingabe): void {}

  zeichnen(g: Grafik): void {
    hintergrund(g, true);
    tafel(g, 8, 8, 624, 344);
    text(g, 'Spielfigur – Teile und Farben', 320, 28, 15, 'hell', 'center', 0.8);

    // Reihe 1: Kopfbedeckung (vorne) – Reihe 2: Augen (Seite)
    text(g, 'Kopf', 30, 78, 12, 'hell', 'left', 0.6);
    KOEPFE.forEach((k, i) => {
      const x = 110 + i * 70;
      zeichneFigur(g, { x, y: 92, groesse: 32, ansicht: 'vorne', aussehen: { kopf: k } });
      text(g, NAMEN[k], x, 104, 10, 'hell', 'center', 0.7);
    });
    text(g, 'Auge', 30, 146, 12, 'hell', 'left', 0.6);
    AUGEN.forEach((a, i) => {
      const x = 110 + i * 70;
      zeichneFigur(g, { x, y: 160, groesse: 32, ansicht: 'seite', aussehen: { auge: a } });
      text(g, NAMEN[a], x, 172, 10, 'hell', 'center', 0.7);
    });
    zeichneFigur(g, { x: 460, y: 92, groesse: 32, ansicht: 'vorne', aussehen: { hose: 'hose' } });
    text(g, 'Hose', 460, 104, 10, 'hell', 'center', 0.7);
    zeichneFigur(g, { x: 460, y: 160, groesse: 32, ansicht: 'vorne', aussehen: { auge: 'visier' } });
    text(g, 'Visier vorne', 460, 172, 10, 'hell', 'center', 0.7);
    // von oben (Spurwechsel): Kopfbedeckungen
    text(g, 'von oben', 560, 52, 10, 'hell', 'center', 0.6);
    (['kappe', 'stirnband', 'antenne', 'krone'] as const).forEach((k, i) => {
      const x = 540 + (i % 2) * 40;
      const y = 76 + Math.floor(i / 2) * 44;
      zeichneFigur(g, { x, y, groesse: 24, ansicht: 'oben', aussehen: { kopf: k, kopfFarbe: 'gold' } });
    });

    // Reihe 3: Körperfarben
    text(g, 'Körper', 30, 214, 12, 'hell', 'left', 0.6);
    KOERPER_FARBEN.forEach((f, i) => {
      const x = 110 + i * 56;
      zeichneFigur(g, { x, y: 228, groesse: 28, ansicht: 'vorne', aussehen: { koerper: f } });
    });

    // Reihe 4: Kombinationen (Auge passt sich automatisch an, damit es lesbar bleibt)
    text(g, 'Beispiele', 30, 296, 12, 'hell', 'left', 0.6);
    KOMBIS.forEach((a, i) => {
      const x = 110 + i * 80;
      zeichneFigur(g, { x, y: 318, groesse: 34, ansicht: i % 2 ? 'seite' : 'vorne', aussehen: a, stimmung: i === 2 ? 'freut' : 'normal' });
    });
  }
}
