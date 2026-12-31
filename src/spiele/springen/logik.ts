/**
 * Springen – reine Spielregeln, ohne Zeichnen (testbar mit Vitest). Altes game13 (Steine) + game14 (Löcher).
 * Der Läufer rennt endlos; die Strecke wird nach und nach zufällig (mit Startwert) erzeugt und wird schneller.
 * Von rechts kommen Blöcke und Löcher im Boden. Aktion = Sprung; kurz tippen = kleiner Sprung, halten = großer Bogen.
 * Jedes sauber überwundene Hindernis = 1 Punkt. Treffer oder Sturz kosten ein Leben (zählt die Hülle).
 * Münzen liegen auf Bodenhöhe zwischen den Hindernissen, dort, wo man sowieso läuft (Währung, keine Punkte).
 */
import type { Zufall } from '../../kern/zufall';

export const LAEUFER_X = 140;
export const LAEUFER = 30;
/** Fußbreite für Löcher: so viel muss über dem Loch stehen, damit er fällt */
export const FUSS = 12;
export const BODEN_Y = 300;
/** Tempo steigt mit der Strecke, höchstens TEMPO_MAX */
export const TEMPO_START = 250;
export const TEMPO_PLUS = 0.005;
export const TEMPO_MAX = 430;
export const SCHWERKRAFT = 2000;
export const SPRUNG = 660;
/** Loslassen beim Aufsteigen kappt die Geschwindigkeit: kleiner Sprung */
export const KAPPEN = 260;
/** Druck kurz vor der Landung wird gemerkt */
export const PUFFER = 0.12;
/** kurz nach dem Verlassen der Kante darf man noch springen */
export const KANTE = 0.08;
/** nach einem Fehler kurz geschützt (wie die Schonzeit der Hülle) */
export const SCHUTZ = 1.0;
export const START = 520;
/** Lücken zwischen Hindernissen werden mit der Strecke knapper, bis auf LUECKE_MIN (Anteil) */
export const LUECKE_MINUS = 0.000006;
export const LUECKE_MIN = 0.75;
/** so weit voraus wird die Strecke erzeugt */
export const VORAUS = 900;

/** Münzen: Höhe der Mitte über dem Boden (Läufer am Boden holt sie), jede MUENZ_TAKT-te Lücke, höchstens MUENZEN je Runde */
export const MUENZEN = 6;
export const MUENZ_HOEHE = 18;
export const MUENZ_R = 12;
export const MUENZ_TAKT = 4;

export type Art = 'klein' | 'hoch' | 'lang' | 'loch' | 'grossesLoch';
export const MASSE: Record<Art, { b: number; h: number }> = {
  klein: { b: 30, h: 30 },
  hoch: { b: 30, h: 60 },
  lang: { b: 60, h: 30 },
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
}

export interface Muenze {
  /** Mitte auf der Strecke */
  x: number;
  geholt: boolean;
}

export interface Zustand {
  /** zurückgelegte Strecke (px), linke Bildkante = strecke */
  strecke: number;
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
  muenzen: Muenze[];
  /** Erzeuger: linke Kante des nächsten Hindernisses, Anzahl erzeugt, Münzen gelegt */
  naechstesX: number;
  erzeugt: number;
  gelegt: number;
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
  | { art: 'muenze'; x: number; hoehe: number };

type Quelle = Pick<Zufall, 'bereich' | 'wahl'>;

export function tempoBei(strecke: number): number {
  return Math.min(TEMPO_MAX, TEMPO_START + TEMPO_PLUS * strecke);
}

const ARTEN: Art[] = ['klein', 'hoch', 'lang', 'loch', 'grossesLoch'];

/** Strecke bis `bis` weiterbauen: Abstand genug für Landung und Anlauf, wird mit dem Tempo größer; Münze in jeder 4. Lücke */
export function streckeErzeugen(z: Zustand, bis: number, zufall: Quelle): void {
  while (z.naechstesX < bis) {
    const i = z.erzeugt;
    // die ersten drei sind leicht
    const art = i < 3 ? (['klein', 'loch', 'klein'] as Art[])[i] : zufall.wahl(ARTEN);
    const m = MASSE[art];
    const x = z.naechstesX;
    z.hindernisse.push({ art, x, b: m.b, h: m.h, ergebnis: null });
    // Lücke in Sekunden Laufzeit, wird mit der Strecke knapper (aber nie zu knapp zum Landen und neu Abspringen)
    const luecke = tempoBei(x) * zufall.bereich(0.85, 1.2) * Math.max(LUECKE_MIN, 1 - x * LUECKE_MINUS);
    if (i % MUENZ_TAKT === 2 && z.gelegt < MUENZEN) {
      z.muenzen.push({ x: x + m.b + luecke / 2, geholt: false });
      z.gelegt++;
    }
    z.naechstesX = x + m.b + luecke;
    z.erzeugt++;
  }
}

export function neuerZustand(zufall: Quelle): Zustand {
  const z: Zustand = {
    strecke: 0,
    y: 0,
    vy: 0,
    amBoden: true,
    seitBoden: 0,
    puffer: 0,
    schutz: 0,
    sturz: 0,
    hindernisse: [],
    muenzen: [],
    naechstesX: START,
    erzeugt: 0,
    gelegt: 0,
    frei: 0,
    fehl: 0,
    punkte: 0,
    zeit: 0,
  };
  streckeErzeugen(z, VORAUS, zufall);
  return z;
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
export function schritt(z: Zustand, dt: number, druck: boolean, gehalten: boolean, zufall: Quelle): Ereignis[] {
  const ev: Ereignis[] = [];
  z.zeit += dt;
  z.strecke += tempoBei(z.strecke) * dt;
  streckeErzeugen(z, z.strecke + VORAUS, zufall);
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
    for (const mu of z.muenzen) {
      if (mu.geholt) continue;
      if (Math.abs(mu.x - m) < LAEUFER / 2 + MUENZ_R && z.y + LAEUFER > MUENZ_HOEHE - MUENZ_R && z.y < MUENZ_HOEHE + MUENZ_R) {
        mu.geholt = true;
        ev.push({ art: 'muenze', x: mu.x, hoehe: MUENZ_HOEHE });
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

  // weit hinten Liegendes vergessen (Liste bleibt klein)
  const hinten = z.strecke - 200;
  if (z.hindernisse.length > 40) z.hindernisse = z.hindernisse.filter((h) => h.x + h.b > hinten || !h.ergebnis);
  if (z.muenzen.length > 20) z.muenzen = z.muenzen.filter((m) => m.x > hinten);
  return ev;
}

/**
 * Sterne-Schwellen (endlos, T-104): 1 Stern leicht, 3 Sterne für einen guten Spieler nach etwa 60–90 s.
 * 1 Punkt je Hindernis, etwa 0,85 je Sekunde. Demo: ~23 nach 30 s, ~49 nach 60 s, ~77 nach 90 s.
 */
export const STERNE: [number, number, number] = [12, 35, 65];
