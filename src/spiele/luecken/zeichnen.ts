import type { Grafik } from '../../kern/buehne';
import { easing, Feder, klemmen, type Effekte } from '../../kern/effekte';
import { dreieck, kasten } from '../../kern/formen';
import { type Farbe, PALETTE } from '../../kern/palette';
import { BAHN_START, BAHN_Y, gewaehlt, START_X, STELLE_B, ZIEL_X, type Zustand } from './logik';

const STRASSE_OBEN = BAHN_Y - 20;
const STRASSE_H = 40;

/** Was nur fürs Aussehen zählt, getrennt von den Regeln. */
export interface Ansicht {
  zeit: number;
  /** je Stelle: Sekunden seit Auftauchen bzw. seit Lösen (-1 = noch nicht) */
  auf: number[];
  geloest: number[];
  kopfFeder: Feder;
}

export function neueAnsicht(): Ansicht {
  return { zeit: 0, auf: [], geloest: [], kopfFeder: new Feder(0, 300, 12) };
}

export function ansichtSchritt(a: Ansicht, dt: number): void {
  a.zeit += dt;
  a.auf = a.auf.map((t) => (t >= 0 ? t + dt : t));
  a.geloest = a.geloest.map((t) => (t >= 0 ? t + dt : t));
  a.kopfFeder.schritt(dt);
}

export function ansichtNeueBahn(a: Ansicht, n: number): void {
  a.auf = Array.from({ length: n }, () => -1);
  a.geloest = Array.from({ length: n }, () => -1);
}

/** Deckel: 40 × 40, Scharnier oben links an der Lücke; winkel 0 = zu (liegt in der Lücke), negativ = aufgeklappt */
function deckel(g: Grafik, x: number, winkel: number, f: Farbe): void {
  g.save();
  g.translate(x, STRASSE_OBEN);
  g.rotate(winkel);
  g.fillStyle = PALETTE[f];
  kasten(g, 0, 0, STELLE_B, STRASSE_H, 4);
  g.fillStyle = PALETTE.nacht;
  kasten(g, 12, 16, 16, 8, 4);
  g.restore();
}

export function zeichnen(g: Grafik, z: Zustand, a: Ansicht, fx: Effekte): void {
  // Einblenden einer neuen Bahn: Straße wächst von links
  const ein = z.phase === 'start' ? easing.raus(klemmen(z.phaseZeit / (BAHN_START * 0.8), 0, 1)) : 1;
  const ende = START_X - 20 + (ZIEL_X + 40 - (START_X - 20)) * ein;

  // Brücke über einer Grube: Stacheln unten, Pfeiler unter der Straße
  g.fillStyle = PALETTE.gefahr;
  // Grube beginnt bei x 70: links unten steht der Zuschauer
  for (let sx = 70; sx <= 610; sx += 20) dreieck(g, sx, 344, 10);
  g.fillStyle = PALETTE.linie;
  for (let px = START_X + 40; px <= ZIEL_X; px += 120) {
    if (px - 20 > ende) break;
    kasten(g, px - 10, STRASSE_OBEN + STRASSE_H, 20, 340 - STRASSE_OBEN - STRASSE_H - 14, 4);
  }

  // Straße mit Lücken
  const luecken = z.stellen
    .map((s, i) => ({ s, i }))
    .filter(({ s }) => s.art === 'luecke' && s.zustand !== 'versteckt');
  let x0 = START_X - 20;
  const stueck = (von: number, bis: number) => {
    const b = Math.min(bis, ende) - von;
    if (b <= 0) return;
    g.fillStyle = PALETTE.tiefe;
    g.fillRect(von, STRASSE_OBEN, b, STRASSE_H);
    g.fillStyle = PALETTE.linie;
    g.fillRect(von, STRASSE_OBEN, b, 4);
    g.fillRect(von, STRASSE_OBEN + STRASSE_H - 4, b, 4);
  };
  for (const { s } of luecken) {
    stueck(x0, s.x);
    x0 = s.x + STELLE_B;
  }
  stueck(x0, ende);
  // Enden abrunden: Start-Kappe und Ziel
  g.fillStyle = PALETTE.linie;
  kasten(g, START_X - 28, STRASSE_OBEN - 4, 12, STRASSE_H + 8, 4);
  if (ein >= 1) {
    fx.leuchten(g, ZIEL_X + 30, BAHN_Y, 40, 'gut', 0.5);
    g.fillStyle = PALETTE.gut;
    kasten(g, ZIEL_X + 20, STRASSE_OBEN - 4, 20, STRASSE_H + 8, 4);
  }

  // geschlossene Deckel liegen in der Straße, der Balken fährt darüber
  z.stellen.forEach((s, i) => {
    if (s.art === 'luecke' && s.zustand === 'geloest' && (a.geloest[i] ?? 1) >= 0.2) deckel(g, s.x, 0, 'gut');
  });

  // Balken (vor offenen Deckeln und Hindernissen gezeichnet, die liegen darüber)
  const kaputt = z.phase === 'kaputt';
  const sauber = z.phase === 'fertig' && z.stellen.every((s) => s.zustand === 'geloest');
  const balkenFarbe: Farbe = kaputt ? 'gefahr' : sauber ? 'gut' : 'spieler';
  if (z.phase !== 'start' || z.phaseZeit > 0.3) {
    const kopf = z.kopf;
    const [qb] = a.kopfFeder.quetschung();
    fx.leuchten(g, kopf, BAHN_Y, 36, balkenFarbe, 0.6);
    g.fillStyle = PALETTE[balkenFarbe];
    kasten(g, START_X - 10, BAHN_Y - 10, Math.max(20, kopf - START_X + 10), 20, 4);
    // Kopf: etwas dicker, federt
    const kh = 28 * qb;
    kasten(g, kopf - 14, BAHN_Y - kh / 2, 16, kh, 4);
    g.fillStyle = PALETTE.hell;
    kasten(g, kopf - 6, BAHN_Y - 4, 6, 8, 2);
  }

  // Stellen
  const wahl = gewaehlt(z);
  z.stellen.forEach((s, i) => {
    if (s.zustand === 'versteckt') return;
    const tAuf = a.auf[i] ?? 1;
    const tLos = a.geloest[i] ?? -1;
    if (s.art === 'luecke') {
      // Grube und Deckel
      if (s.zustand === 'geloest') {
        const t = easing.zurueck(klemmen(tLos / 0.2, 0, 1));
        if (tLos < 0.2) deckel(g, s.x, -Math.PI * 0.62 * (1 - t), 'hell');
      } else {
        const auf = easing.raus(klemmen(tAuf / 0.15, 0, 1));
        deckel(g, s.x, -Math.PI * 0.62 * auf, s.zustand === 'kaputt' ? 'gefahr' : 'hell');
      }
    } else {
      // Hindernis: fällt von oben auf die Bahn, beim Lösen fliegt es weg
      if (s.zustand === 'geloest') {
        const t = klemmen(tLos / 0.35, 0, 1);
        if (t < 1) {
          g.save();
          g.translate(s.x + STELLE_B / 2 + 80 * t, STRASSE_OBEN - STELLE_B / 2 - 140 * t + 60 * t * t);
          g.rotate(t * 2.5);
          const k = 1 - easing.rein(t);
          g.scale(k, k);
          g.fillStyle = PALETTE.gefahr;
          kasten(g, -STELLE_B / 2, -STELLE_B / 2, STELLE_B, STELLE_B, 4);
          g.restore();
        }
      } else {
        const t = easing.raus(klemmen(tAuf / 0.15, 0, 1));
        const y = STRASSE_OBEN - STELLE_B - 90 * (1 - t);
        fx.leuchten(g, s.x + STELLE_B / 2, y + STELLE_B / 2, 40, 'gefahr', 0.4);
        g.fillStyle = PALETTE.gefahr;
        kasten(g, s.x, y, STELLE_B, STELLE_B, 4);
        g.fillStyle = PALETTE.nacht;
        kasten(g, s.x + 10, y + 16, 20, 8, 4);
      }
    }
    // Rahmen um die Stelle, die die Aktion jetzt löst
    if (i === wahl) {
      const puls = 0.5 + 0.5 * Math.sin(a.zeit * 10);
      g.strokeStyle = PALETTE.spieler;
      g.lineWidth = 4;
      const r = 6 + 2 * puls;
      g.beginPath();
      g.roundRect(s.x - r, STRASSE_OBEN - STELLE_B - r - 4, STELLE_B + 2 * r, STELLE_B + STRASSE_H + 2 * r + 4, 8);
      g.stroke();
    }
  });
}

/** Symbol für Titel-Tafel und Map: Bahn mit Deckel und Hindernis, Balken davor (etwa 80 × 80) */
export function symbol(g: Grafik): void {
  // Bahn mit Lücke (Deckel offen) und Hindernis, Balken kommt von links
  g.fillStyle = PALETTE.linie;
  kasten(g, -46, 10, 42, 20, 4);
  kasten(g, 16, 10, 30, 20, 4);
  g.fillStyle = PALETTE.spieler;
  kasten(g, -46, 14, 30, 12, 4);
  g.save();
  g.translate(-4, 10);
  g.rotate(-Math.PI * 0.62);
  g.fillStyle = PALETTE.hell;
  kasten(g, 0, 0, 20, 20, 4);
  g.restore();
  g.fillStyle = PALETTE.gefahr;
  kasten(g, 20, -14, 22, 22, 4);
}
