/**
 * Springen – reine Spielregeln, ohne Zeichnen (testbar mit Vitest). Altes game13 (Steine) + game14 (Löcher).
 * Der Läufer rennt eine feste Strecke. Von rechts kommen Blöcke und Löcher im Boden.
 * Aktion = Sprung; kurz tippen = kleiner Sprung, halten = großer Bogen. Jedes sauber überwundene Hindernis = 1 Punkt.
 * Keine Leben: Ein Treffer oder ein Sturz kostet nur diesen Punkt (und kurz die Kontrolle), die Runde läuft immer bis ins Ziel.
 * Über 6 Hindernissen schwebt hoch oben eine Münze: nur ein großer Sprung holt sie (Währung, keine Punkte).
 */
import type { Zufall } from '../../kern/zufall';

export const HINDERNISSE = 24;
export const LAEUFER_X = 140;
export const LAEUFER = 30;
/** Fußbreite für Löcher: so viel muss über dem Loch stehen, damit er fällt */
export const FUSS = 12;
export const BODEN_Y = 300;
export const TEMPO_START = 250;
export const TEMPO_ENDE = 340;
export const SCHWERKRAFT = 2000;
export const SPRUNG = 660;
/** Loslassen beim Aufsteigen kappt die Geschwindigkeit: kleiner Sprung */
export const KAPPEN = 260;
/** Druck kurz vor der Landung wird gemerkt */
export const PUFFER = 0.12;
/** kurz nach dem Verlassen der Kante darf man noch springen */
export const KANTE = 0.08;
export const SCHUTZ = 1.2;
export const START = 520;
export const ZIEL_ABSTAND = 520;

/** Münzen je Runde, Höhe ihrer Mitte über dem Boden (nur ein großer Sprung reicht hin) */
export const MUENZEN = 6;
export const MUENZ_HOEHE = 108;
export const MUENZ_R = 12;

export type Art = 'klein' | 'hoch' | 'lang' | 'loch' | 'grossesLoch';
export const MASSE: Record<Art, { b: number; h: number }> = {
  klein: { b: 30, h: 30 },
  hoch: { b: 30, h: 60 },
  lang: { b: 80, h: 30 },
  loch: { b: 70, h: 0 },
  grossesLoch: { b: 120, h: 0 },
};

export interface Hindernis {
  art: Art;
  /** linke Kante auf der Strecke */
  x: number;
  b: number;
  h: number;
  ergebnis: 'frei' | 'getroffen' | null;
  /** Münze über der Mitte: 'da', 'geholt' oder keine */
  muenze: 'da' | 'geholt' | null;
}

export type Phase = 'laeuft' | 'ziel';

export interface Zustand {
  phase: Phase;
  /** zurückgelegte Strecke (px), linke Bildkante = strecke */
  strecke: number;
  laenge: number;
  /** Höhe der Füße über dem Boden (px, 0 = am Boden, negativ = im Loch) */
  y: number;
  vy: number;
  amBoden: boolean;
  seitBoden: number;
  puffer: number;
  schutz: number;
  /** gestürzt: fällt ins Loch, bis zum Wiedereinsetzen */
  sturz: number;
  hindernisse: Hindernis[];
  frei: number;
  fehl: number;
  punkte: number;
  zeit: number;
}

export type Ereignis =
  | { art: 'sprung' }
  | { art: 'landung'; tempo: number }
  | { art: 'frei'; h: Hindernis }
  | { art: 'treffer'; h: Hindernis }
  | { art: 'sturz'; h: Hindernis }
  | { art: 'zurueck' }
  | { art: 'muenze'; x: number; hoehe: number }
  | { art: 'ziel'; punkte: number };

export function tempoBei(strecke: number, laenge: number): number {
  const t = Math.max(0, Math.min(1, strecke / laenge));
  return TEMPO_START + (TEMPO_ENDE - TEMPO_START) * t;
}

/** Strecke: 24 Hindernisse, Abstand genug für Landung + Anlauf, je Art etwa gleich oft */
export function neueStrecke(zufall: Pick<Zufall, 'bereich' | 'wahl'>): { hindernisse: Hindernis[]; laenge: number } {
  const arten: Art[] = ['klein', 'hoch', 'lang', 'loch', 'grossesLoch'];
  const liste: Hindernis[] = [];
  let x = START;
  const grob = 24 * 360 + START;
  for (let i = 0; i < HINDERNISSE; i++) {
    // die ersten drei sind leicht
    const art = i < 3 ? (['klein', 'loch', 'klein'] as Art[])[i] : zufall.wahl(arten);
    const m = MASSE[art];
    liste.push({ art, x, b: m.b, h: m.h, ergebnis: null, muenze: null });
    const v = tempoBei(x, grob);
    x += m.b + v * zufall.bereich(0.85, 1.2);
  }
  // Münzen über 6 Hindernissen ab dem vierten, gleichmäßig verteilt (je eines aus 3er-Gruppen)
  for (let i = 0; i < MUENZEN; i++) liste[Math.floor(3 + i * 3 + zufall.bereich(0, 2.99))].muenze = 'da';
  return { hindernisse: liste, laenge: x + ZIEL_ABSTAND };
}

export function neuerZustand(zufall: Pick<Zufall, 'bereich' | 'wahl'>): Zustand {
  const { hindernisse, laenge } = neueStrecke(zufall);
  return {
    phase: 'laeuft',
    strecke: 0,
    laenge,
    y: 0,
    vy: 0,
    amBoden: true,
    seitBoden: 0,
    puffer: 0,
    schutz: 0,
    sturz: 0,
    hindernisse,
    frei: 0,
    fehl: 0,
    punkte: 0,
    zeit: 0,
  };
}

/** Weltkoordinate der Läufermitte */
export const laeuferWelt = (z: Zustand) => z.strecke + LAEUFER_X;

/** Loch unter den Füßen? */
function lochUnter(z: Zustand): Hindernis | null {
  const m = laeuferWelt(z);
  for (const h of z.hindernisse) {
    if (h.h !== 0) continue;
    if (m - FUSS / 2 >= h.x && m + FUSS / 2 <= h.x + h.b) return h;
  }
  return null;
}

/**
 * Ein fester Schritt. `druck` = Aktion neu gedrückt, `gehalten` = Aktion wird gehalten.
 */
export function schritt(z: Zustand, dt: number, druck: boolean, gehalten: boolean): Ereignis[] {
  const ev: Ereignis[] = [];
  if (z.phase === 'ziel') return ev;
  z.zeit += dt;
  const v = tempoBei(z.strecke, z.laenge);
  z.strecke += v * dt;
  z.schutz = Math.max(0, z.schutz - dt);
  z.puffer = druck ? PUFFER : Math.max(0, z.puffer - dt);

  if (z.sturz > 0) {
    // im Loch: fällt weiter, nach kurzer Zeit wieder oben (geschützt)
    z.sturz -= dt;
    z.vy -= SCHWERKRAFT * dt;
    z.y += z.vy * dt;
    if (z.sturz <= 0) {
      z.y = 0;
      z.vy = 0;
      z.amBoden = true;
      z.schutz = SCHUTZ;
      z.puffer = 0;
      ev.push({ art: 'zurueck' });
    }
  } else {
    // Springen (mit Puffer vor der Landung und kurzer Kanten-Gnade)
    if (z.puffer > 0 && (z.amBoden || z.seitBoden < KANTE) && z.vy <= 0) {
      z.vy = SPRUNG;
      z.amBoden = false;
      z.seitBoden = KANTE;
      z.puffer = 0;
      ev.push({ art: 'sprung' });
    }
    // Loslassen beim Aufsteigen: kleiner Sprung
    if (!gehalten && !z.amBoden && z.vy > KAPPEN) z.vy = KAPPEN;

    const loch = lochUnter(z);
    if (loch && z.schutz > 0 && z.y <= 0 && !loch.ergebnis) {
      // geschützt nach einem Fehler: läuft über das Loch, zählt aber nicht als überwunden
      loch.ergebnis = 'getroffen';
    }
    const fallen = loch !== null && z.schutz <= 0;
    if (z.amBoden) {
      z.seitBoden = 0;
      if (fallen) z.amBoden = false;
    } else {
      z.seitBoden += dt;
      z.vy -= SCHWERKRAFT * dt;
      z.y += z.vy * dt;
      if (z.y <= 0 && !fallen) {
        ev.push({ art: 'landung', tempo: -z.vy });
        z.y = 0;
        z.vy = 0;
        z.amBoden = true;
      } else if (fallen && z.y < -8) {
        z.sturz = 0.7;
        loch!.ergebnis = 'getroffen';
        z.fehl++;
        ev.push({ art: 'sturz', h: loch! });
      }
    }

    // Blöcke treffen (Rechteck gegen Rechteck, 3 px Kulanz an den Seiten)
    if (z.sturz <= 0) {
      const l = laeuferWelt(z) - LAEUFER / 2 + 3;
      const r = l + LAEUFER - 6;
      for (const h of z.hindernisse) {
        if (h.h === 0 || h.ergebnis) continue;
        if (r > h.x && l < h.x + h.b && z.y < h.h - 2) {
          h.ergebnis = 'getroffen';
          if (z.schutz > 0) continue; // geschützt: kein neuer Fehler, aber auch kein Punkt
          z.fehl++;
          z.schutz = SCHUTZ;
          ev.push({ art: 'treffer', h });
        }
      }
    }
  }

  // Münzen: Rechteck des Läufers gegen den Kreis der Münze (grob als Quadrat)
  if (z.sturz <= 0) {
    const m = laeuferWelt(z);
    for (const h of z.hindernisse) {
      if (h.muenze !== 'da') continue;
      const mx = h.x + h.b / 2;
      if (Math.abs(mx - m) < LAEUFER / 2 + MUENZ_R && z.y + LAEUFER > MUENZ_HOEHE - MUENZ_R && z.y < MUENZ_HOEHE + MUENZ_R) {
        h.muenze = 'geholt';
        ev.push({ art: 'muenze', x: mx, hoehe: MUENZ_HOEHE });
      }
    }
  }

  // überwunden: hintere Kante ist links am Läufer vorbei
  const links = laeuferWelt(z) - LAEUFER / 2;
  for (const h of z.hindernisse) {
    if (!h.ergebnis && h.x + h.b < links) {
      h.ergebnis = 'frei';
      z.frei++;
      z.punkte++;
      ev.push({ art: 'frei', h });
    }
  }

  if (laeuferWelt(z) >= z.laenge - ZIEL_ABSTAND / 2 && z.sturz <= 0) {
    z.phase = 'ziel';
    ev.push({ art: 'ziel', punkte: z.punkte });
  }
  return ev;
}

/**
 * Sterne-Schwellen: 1 Punkt je sauber überwundenem Hindernis, höchstens 24.
 * 12 = die Hälfte, 19 = fünf Fehler, 23 = höchstens ein Fehler.
 */
export const STERNE: [number, number, number] = [12, 19, 23];
