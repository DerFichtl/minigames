/**
 * Schrank – Katalog und Regeln ohne Zeichnen (testbar): Teile und Farben, Preise, Kaufen, Anziehen.
 * Entscheidung Nutzer 31.12.2026: Kopf (Kappe, Stirnband, Antenne, Krone), Auge (rund, Punkt, schmal, groß, Visier),
 * nur Hose; alles einfärbbar (Körper, Auge, Kopf, Hose, Auto). Preise: Teile 3–8, Farben je 2, Krone nur mit
 * 3 Sternen in allen Spielen.
 */
import { type Aussehen, lesbar } from '../kern/figur';
import { FIGUR_FARBEN, type FigurFarbe } from '../kern/palette';
import type { Stand } from '../kern/speicher';

export type Reiter = 'kopf' | 'auge' | 'hose' | 'farben' | 'auto';
export const REITER: { id: Reiter; name: string }[] = [
  { id: 'kopf', name: 'Kopf' },
  { id: 'auge', name: 'Auge' },
  { id: 'hose', name: 'Hose' },
  { id: 'farben', name: 'Farbe' },
  { id: 'auto', name: 'Auto' },
];

/** Wohin eine Farbe im Reiter „Farben“ geht */
export type Farbplatz = 'koerper' | 'augeFarbe' | 'kopfFarbe' | 'hoseFarbe';
export const FARBPLAETZE: { id: Farbplatz; name: string }[] = [
  { id: 'koerper', name: 'Körper' },
  { id: 'augeFarbe', name: 'Auge' },
  { id: 'kopfFarbe', name: 'Kopf' },
  { id: 'hoseFarbe', name: 'Hose' },
];

export interface Teil {
  /** Kennung im Speicherstand, z. B. „kopf:kappe“ */
  id: string;
  reiter: 'kopf' | 'auge' | 'hose';
  name: string;
  preis: number;
  aussehen: Partial<Aussehen>;
  /** nur Krone: 3 Sterne in allen Spielen */
  nurMitAllenSternen?: boolean;
}

export const TEILE: Teil[] = [
  { id: 'kopf:keine', reiter: 'kopf', name: 'ohne', preis: 0, aussehen: { kopf: 'keine' } },
  { id: 'kopf:kappe', reiter: 'kopf', name: 'Kappe', preis: 3, aussehen: { kopf: 'kappe' } },
  { id: 'kopf:stirnband', reiter: 'kopf', name: 'Stirnband', preis: 3, aussehen: { kopf: 'stirnband' } },
  { id: 'kopf:antenne', reiter: 'kopf', name: 'Antenne', preis: 5, aussehen: { kopf: 'antenne' } },
  { id: 'kopf:krone', reiter: 'kopf', name: 'Krone', preis: 8, aussehen: { kopf: 'krone' }, nurMitAllenSternen: true },
  { id: 'auge:rund', reiter: 'auge', name: 'rund', preis: 0, aussehen: { auge: 'rund' } },
  { id: 'auge:punkt', reiter: 'auge', name: 'Punkt', preis: 3, aussehen: { auge: 'punkt' } },
  { id: 'auge:schmal', reiter: 'auge', name: 'schmal', preis: 3, aussehen: { auge: 'schmal' } },
  { id: 'auge:gross', reiter: 'auge', name: 'groß', preis: 4, aussehen: { auge: 'gross' } },
  { id: 'auge:visier', reiter: 'auge', name: 'Visier', preis: 6, aussehen: { auge: 'visier' } },
  { id: 'hose:keine', reiter: 'hose', name: 'ohne', preis: 0, aussehen: { hose: 'keine' } },
  { id: 'hose:hose', reiter: 'hose', name: 'Hose', preis: 4, aussehen: { hose: 'hose' } },
];

/** Farben, die man von Anfang an hat (Standard-Aussehen braucht sie); alle anderen kosten je 2 */
export const FREIE_FARBEN: FigurFarbe[] = ['cyan', 'hell', 'nacht', 'dunkelblau'];
export const FARB_PREIS = 2;
export const farbId = (f: FigurFarbe) => `farbe:${f}`;
export const farbPreis = (f: FigurFarbe) => (FREIE_FARBEN.includes(f) ? 0 : FARB_PREIS);
export const ALLE_FARBEN = FIGUR_FARBEN;

export function teilMitId(id: string): Teil | undefined {
  return TEILE.find((t) => t.id === id);
}

/** Preis eines Angebots (Teil oder Farbe) */
export function preisVon(id: string): number {
  const t = teilMitId(id);
  if (t) return t.preis;
  const f = id.startsWith('farbe:') ? (id.slice(6) as FigurFarbe) : null;
  return f && FIGUR_FARBEN.includes(f) ? farbPreis(f) : Infinity;
}

export function besitzt(s: Stand, id: string): boolean {
  return preisVon(id) === 0 || s.figur.gekauft.includes(id);
}

/** 3 Sterne in allen Spielen (die es gibt) */
export function alleSterne(s: Stand, spielIds: string[]): boolean {
  return spielIds.length > 0 && spielIds.every((id) => (s.spiele[id]?.sterne ?? 0) >= 3);
}

export type KaufErgebnis = 'gekauft' | 'besitzt' | 'zuWenigMuenzen' | 'gesperrt' | 'unbekannt';

/** Kaufen (ändert den Stand nicht, gibt einen neuen zurück) */
export function kaufen(alt: Stand, id: string, spielIds: string[]): { stand: Stand; ergebnis: KaufErgebnis } {
  const preis = preisVon(id);
  if (!Number.isFinite(preis)) return { stand: alt, ergebnis: 'unbekannt' };
  if (besitzt(alt, id)) return { stand: alt, ergebnis: 'besitzt' };
  if (teilMitId(id)?.nurMitAllenSternen && !alleSterne(alt, spielIds)) return { stand: alt, ergebnis: 'gesperrt' };
  if (alt.muenzen < preis) return { stand: alt, ergebnis: 'zuWenigMuenzen' };
  const s: Stand = structuredClone(alt);
  s.muenzen -= preis;
  s.figur.gekauft.push(id);
  return { stand: s, ergebnis: 'gekauft' };
}

/** Anziehen bzw. einfärben (nur Gekauftes); das Ergebnis ist immer lesbar */
export function anziehen(alt: Stand, aenderung: Partial<Aussehen>): Stand {
  const s: Stand = structuredClone(alt);
  s.figur.angezogen = lesbar({ ...s.figur.angezogen, ...aenderung });
  return s;
}
