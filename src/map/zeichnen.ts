import type { Grafik } from '../kern/buehne';
import { easing, type Effekte, klemmen, mischen } from '../kern/effekte';
import { kasten, kreis, muenze, stern } from '../kern/formen';
import { tafel, text } from '../kern/huelle';
import { PALETTE } from '../kern/palette';
import { freischaltbar, levelAus, levelFortschritt, type Stand } from '../kern/speicher';
import type { MiniSpiel } from '../kern/spiel';
import { type Ort, punktBei, type Zustand } from './logik';

export const ORT_GROESSE = 30;
const SYMBOL_SKALA = 0.44;
/** Kantenlänge der Silhouetten-Bilder (doppelte Auflösung) */
const SIL = 128;
const silhouetten = new Map<string, HTMLCanvasElement | null>();

/** Symbol eines Spiels einfarbig in „linie“ (für gesperrte Orte), einmal berechnet */
function silhouette(sp: MiniSpiel): HTMLCanvasElement | null {
  if (silhouetten.has(sp.id)) return silhouetten.get(sp.id)!;
  let c: HTMLCanvasElement | null = null;
  if (typeof document !== 'undefined') {
    c = document.createElement('canvas');
    c.width = SIL;
    c.height = SIL;
    const g = c.getContext('2d');
    if (g) {
      g.translate(SIL / 2, SIL / 2);
      g.scale(SYMBOL_SKALA * 2, SYMBOL_SKALA * 2);
      sp.symbol(g);
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.globalCompositeOperation = 'source-in';
      g.fillStyle = PALETTE.linie;
      g.fillRect(0, 0, SIL, SIL);
    } else c = null;
  }
  silhouetten.set(sp.id, c);
  return c;
}

/** Was nur fürs Aussehen zählt */
export interface Ansicht {
  zeit: number;
  /** je Ort: Aufleuchten nach dem Freischalten (s), Wackeln bei „gesperrt“ */
  leuchten: number[];
  wackeln: { wert: number; tempo: number }[];
  /** fliegende Münzen: von oben links zum Ort */
  flug: { ort: number; t: number; verz: number }[];
  /** Münz-Anzeige oben: zählt sichtbar herunter */
  muenzenAnzeige: number;
  /** Figur hüpft beim Ankommen */
  huepf: number;
  /** so schnell zählt die Münz-Anzeige herunter (Münzen/s) */
  zaehlTempo: number;
}

export function neueAnsicht(n: number, muenzen: number): Ansicht {
  return {
    zeit: 0,
    leuchten: Array.from({ length: n }, () => 0),
    wackeln: Array.from({ length: n }, () => ({ wert: 0, tempo: 0 })),
    flug: [],
    muenzenAnzeige: muenzen,
    huepf: 0,
    zaehlTempo: 30,
  };
}

export const MUENZE_OBEN = { x: 36, y: 28 };
export const FLUG_DAUER = 0.55;

/** Ort der fliegenden Münze (Bogen von oben links zum Ort) */
export function flugPunkt(o: Ort, t: number): { x: number; y: number } {
  const k = easing.reinRaus(klemmen(t, 0, 1));
  const x = mischen(MUENZE_OBEN.x, o.x, k);
  const y = mischen(MUENZE_OBEN.y, o.y, k) - Math.sin(k * Math.PI) * 40;
  return { x, y };
}

export function ansichtSchritt(a: Ansicht, dt: number, zielMuenzen: number): void {
  a.zeit += dt;
  a.huepf = Math.max(0, a.huepf - dt * 4);
  for (let i = 0; i < a.leuchten.length; i++) a.leuchten[i] = Math.max(0, a.leuchten[i] - dt);
  for (const w of a.wackeln) {
    w.tempo += (-w.wert * 600 - w.tempo * 14) * dt;
    w.wert += w.tempo * dt;
  }
  for (const f of a.flug) f.t += dt / FLUG_DAUER;
  a.flug = a.flug.filter((f) => f.t - f.verz < 1);
  if (a.muenzenAnzeige > zielMuenzen) a.muenzenAnzeige = Math.max(zielMuenzen, a.muenzenAnzeige - dt * a.zaehlTempo);
  else a.muenzenAnzeige = zielMuenzen;
}

/** Insel: breites Band entlang des Weges, erst der Rand („linie“), dann die Fläche („tiefe“) */
function insel(g: Grafik, orte: Ort[]): void {
  if (!orte.length) return;
  g.lineCap = 'round';
  g.lineJoin = 'round';
  for (const [f, b] of [
    [PALETTE.linie, 136],
    [PALETTE.tiefe, 120],
  ] as const) {
    g.strokeStyle = f;
    g.lineWidth = b;
    g.beginPath();
    orte.forEach((o, i) => (i ? g.lineTo(o.x, o.y) : g.moveTo(o.x, o.y)));
    if (orte.length === 1) g.lineTo(orte[0].x + 0.01, orte[0].y);
    g.stroke();
  }
}

function weg(g: Grafik, orte: Ort[]): void {
  if (orte.length < 2) return;
  g.strokeStyle = PALETTE.linie;
  g.lineWidth = 12;
  g.lineCap = 'round';
  g.lineJoin = 'round';
  g.beginPath();
  orte.forEach((o, i) => (i ? g.lineTo(o.x, o.y) : g.moveTo(o.x, o.y)));
  g.stroke();
}

/** Schloss: Bügel (4 px) und Körper */
export function schloss(g: Grafik, x: number, y: number, f: string): void {
  g.strokeStyle = f;
  g.lineWidth = 4;
  g.beginPath();
  g.arc(x, y - 4, 6, Math.PI, 0);
  g.lineTo(x + 6, y);
  g.moveTo(x - 6, y - 4);
  g.lineTo(x - 6, y);
  g.stroke();
  g.fillStyle = f;
  kasten(g, x - 10, y - 1, 20, 14, 4);
}

export function zeichnen(
  g: Grafik,
  z: Zustand,
  a: Ansicht,
  fx: Effekte,
  stand: Stand,
  spiele: Map<string, MiniSpiel>,
  alleFrei: boolean,
): void {
  const orte = z.orte;
  insel(g, orte);
  weg(g, orte);

  orte.forEach((o, i) => {
    const frei = alleFrei || stand.frei.includes(o.id);
    const f = freischaltbar(stand, o.preis);
    const x = o.x + a.wackeln[i].wert * 6;
    const y = o.y;
    const r = ORT_GROESSE;
    const l = a.leuchten[i];
    const zeiger = z.zeigerOrt === i;
    // Rand: offen „hell“, kann freigeschaltet werden „gold“ (pulsiert), sonst „linie“
    let rand: string = PALETTE.linie;
    if (frei) rand = PALETTE.hell;
    else if (f === 'ja') {
      const p = 0.5 + 0.5 * Math.sin(a.zeit * 5);
      fx.leuchten(g, x, y, 54, 'gold', 0.3 + 0.4 * p);
      rand = PALETTE.gold;
    }
    if (l > 0) fx.leuchten(g, x, y, 90, 'gold', Math.min(1, l));
    if (zeiger) rand = PALETTE.spieler;
    g.fillStyle = rand;
    kreis(g, x, y, r + 4 + l * 6);
    g.fillStyle = PALETTE.tiefe;
    kreis(g, x, y, r + l * 6);

    // Symbol des Spiels, gesperrt gedimmt
    const sp = spiele.get(o.id);
    if (sp) {
      g.save();
      g.translate(x, y);
      if (frei) {
        g.scale(SYMBOL_SKALA, SYMBOL_SKALA);
        sp.symbol(g);
      } else {
        // gesperrt: Symbol als Silhouette in „linie“ (gedimmt, nur zwei Palettenfarben im Bild)
        const b = silhouette(sp);
        if (b) g.drawImage(b, -SIL / 4, -SIL / 4, SIL / 2, SIL / 2);
      }
      g.restore();
    }

    // darunter: Sterne (offen) oder Preis / Level (gesperrt)
    const uy = y + r + 18;
    if (frei) {
      const st = stand.spiele[o.id]?.sterne ?? 0;
      for (let k = 0; k < 3; k++) {
        g.fillStyle = k < st ? PALETTE.gold : PALETTE.linie;
        stern(g, x - 16 + k * 16, uy, 7);
      }
    } else {
      schloss(g, x, y, PALETTE.hell);
      if (f === 'levelZuNiedrig') text(g, `Level ${o.preis.minLevel}`, x, uy, 13, 'spieler');
      else {
        const genug = f === 'ja';
        const b = String(o.preis.preis).length * 9 + 18;
        muenze(g, x - b / 2 + 7, uy, 7, genug ? PALETTE.gold : PALETTE.linie, PALETTE.tiefe);
        text(g, String(o.preis.preis), x - b / 2 + 18, uy + 1, 14, genug ? 'gold' : 'hell', 'left', genug ? 1 : 0.6);
      }
    }
  });

  // Figur: Cyan-Kreis; am Ort wird er zum Ring um den Ort
  const p = punktBei(orte, z.s);
  let naehe = 0;
  for (const o of orte) naehe = Math.max(naehe, 1 - Math.abs(o.s - z.s) / 24);
  naehe = easing.reinRaus(klemmen(naehe, 0, 1));
  const ring = mischen(6, ORT_GROESSE + 8, naehe) + Math.sin(a.huepf * Math.PI) * 4;
  const breite = mischen(12, 4, naehe);
  fx.leuchten(g, p.x, p.y, 40 + naehe * 20, 'spieler', 0.7);
  g.strokeStyle = PALETTE.spieler;
  g.lineWidth = breite;
  g.beginPath();
  g.arc(p.x, p.y, ring, 0, Math.PI * 2);
  g.stroke();
}

/** fliegende Münzen (über der Leiste, weil sie dort starten) */
export function flugZeichnen(g: Grafik, z: Zustand, a: Ansicht, fx: Effekte): void {
  for (const fl of a.flug) {
    const t = fl.t - fl.verz;
    if (t <= 0) continue;
    const q = flugPunkt(z.orte[fl.ort], t);
    fx.leuchten(g, q.x, q.y, 22, 'gold', 0.6);
    muenze(g, q.x, q.y, 10, PALETTE.gold, PALETTE.tiefe);
  }
}

/** Leiste oben (Oberfläche, Hülle-Stil): Münzen links, Level und Balken rechts */
export function leiste(g: Grafik, stand: Stand, muenzenAnzeige: number): void {
  tafel(g, 10, 6, 120, 44);
  tafel(g, 370, 6, 260, 44);
  muenze(g, MUENZE_OBEN.x, MUENZE_OBEN.y, 12, PALETTE.gold, PALETTE.tiefe);
  text(g, String(Math.round(muenzenAnzeige)), 56, 29, 22, 'gold', 'left');
  const lv = levelAus(stand.xp);
  text(g, `Level ${lv}`, 450, 29, 18, 'hell', 'right');
  g.fillStyle = PALETTE.linie;
  kasten(g, 466, 24, 150, 10, 5);
  const f = levelFortschritt(stand.xp);
  if (f > 0) {
    g.fillStyle = PALETTE.spieler;
    kasten(g, 466, 24, Math.max(10, 150 * f), 10, 5);
  }
}

/** Kleiner Hinweis oben in der Mitte der Leiste (z. B. „Level 3 nötig“), Oberfläche */
export function hinweis(g: Grafik, s: string, zeit: number): void {
  if (zeit <= 0) return;
  text(g, s, 260, 29, 15, 'hell', 'center', Math.min(1, zeit * 3));
}

