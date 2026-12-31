import { type Abbildung, fensterZuBuehne } from './buehne';

/** Was ein Spiel pro Schritt über die Eingabe erfährt (Konzept Abschnitt 6). Spiele lesen nie selbst Ereignisse. */
export interface Eingabe {
  /** Aktion wurde in diesem Schritt neu gedrückt (Leertaste, Enter, Klick, Tippen) */
  aktion: boolean;
  /** Aktion wird gehalten */
  aktionGehalten: boolean;
  /** Richtung aus Pfeilen/WASD, je -1, 0 oder 1 */
  richtung: { x: number; y: number };
  /** Richtung wurde in diesem Schritt neu gedrückt (für Menüs) */
  richtungNeu: { x: number; y: number };
  /** Mausposition in Bühnen-Koordinaten; aktiv = Zeiger ist über der Bühne */
  zeiger: { x: number; y: number; aktiv: boolean };
  /** Aktion kam in diesem Schritt von Maus/Touch (dann gilt zeiger als Ort) */
  klick: boolean;
  /**
   * Feld 1–9 eines 3×3-Rasters in Lesereihenfolge (1 = links oben), in diesem Schritt neu gewählt; 0 = keins.
   * Zifferntasten oben: Taste = Feld. Ziffernblock nach Lage: 7 = links oben, 3 = rechts unten.
   */
  ziffer?: number;
}

export type Befehl =
  | { art: 'aktion' }
  | { art: 'richtung'; x: number; y: number }
  | { art: 'ziffer'; feld: number }
  | { art: 'pause' }
  | { art: 'stumm' };

/** Tasten-Belegung: KeyboardEvent.code → Befehl. Eine Stelle für alle Spiele. */
export function tasteZuBefehl(code: string): Befehl | null {
  switch (code) {
    case 'Space':
    case 'Enter':
    case 'NumpadEnter':
      return { art: 'aktion' };
    case 'ArrowLeft':
    case 'KeyA':
      return { art: 'richtung', x: -1, y: 0 };
    case 'ArrowRight':
    case 'KeyD':
      return { art: 'richtung', x: 1, y: 0 };
    case 'ArrowUp':
    case 'KeyW':
      return { art: 'richtung', x: 0, y: -1 };
    case 'ArrowDown':
    case 'KeyS':
      return { art: 'richtung', x: 0, y: 1 };
    case 'KeyP':
    case 'Escape':
      return { art: 'pause' };
    case 'KeyM':
      return { art: 'stumm' };
    default: {
      const oben = /^Digit([1-9])$/.exec(code);
      if (oben) return { art: 'ziffer', feld: Number(oben[1]) };
      const block = /^Numpad([1-9])$/.exec(code);
      if (block) {
        const n = Number(block[1]);
        // Ziffernblock: 7 8 9 oben, 1 2 3 unten → Lesereihenfolge
        return { art: 'ziffer', feld: (2 - Math.floor((n - 1) / 3)) * 3 + ((n - 1) % 3) + 1 };
      }
      return null;
    }
  }
}

export function leereEingabe(): Eingabe {
  return {
    aktion: false,
    aktionGehalten: false,
    richtung: { x: 0, y: 0 },
    richtungNeu: { x: 0, y: 0 },
    zeiger: { x: 0, y: 0, aktiv: false },
    klick: false,
    ziffer: 0,
  };
}

/**
 * Sammelt Ereignisse zwischen zwei Schritten. `lesen()` liefert den Stand für genau einen Schritt
 * und vergisst danach die „neu gedrückt“-Werte, damit kein Druck verloren geht oder doppelt zählt.
 */
export class EingabeSammler {
  private gehalten = new Set<string>();
  private aktionNeu = false;
  private klickNeu = false;
  private richtungNeu = { x: 0, y: 0 };
  private zifferNeu = 0;
  private zeigerGedrueckt = false;
  private zeiger = { x: 0, y: 0, aktiv: false };
  pauseGedrueckt = false;
  stummGedrueckt = false;

  taste(code: string, runter: boolean, wiederholung = false): boolean {
    const b = tasteZuBefehl(code);
    if (!b) return false;
    if (runter) {
      if (!wiederholung) {
        if (b.art === 'aktion') this.aktionNeu = true;
        if (b.art === 'richtung') this.richtungNeu = { x: b.x, y: b.y };
        if (b.art === 'pause') this.pauseGedrueckt = true;
        if (b.art === 'stumm') this.stummGedrueckt = true;
        if (b.art === 'ziffer') this.zifferNeu = b.feld;
      }
      this.gehalten.add(code);
    } else {
      this.gehalten.delete(code);
    }
    return true;
  }

  zeigerBewegt(x: number, y: number, aktiv: boolean): void {
    this.zeiger = { x, y, aktiv };
  }

  zeigerRunter(x: number, y: number): void {
    this.zeiger = { x, y, aktiv: true };
    this.zeigerGedrueckt = true;
    this.aktionNeu = true;
    this.klickNeu = true;
  }

  zeigerHoch(): void {
    this.zeigerGedrueckt = false;
  }

  /** alles loslassen (z. B. wenn das Fenster den Fokus verliert) */
  loslassen(): void {
    this.gehalten.clear();
    this.zeigerGedrueckt = false;
  }

  lesen(): Eingabe {
    const h = (c: string) => this.gehalten.has(c);
    let rx = 0;
    let ry = 0;
    if (h('ArrowLeft') || h('KeyA')) rx -= 1;
    if (h('ArrowRight') || h('KeyD')) rx += 1;
    if (h('ArrowUp') || h('KeyW')) ry -= 1;
    if (h('ArrowDown') || h('KeyS')) ry += 1;
    const e: Eingabe = {
      aktion: this.aktionNeu,
      aktionGehalten: this.aktionNeu || this.zeigerGedrueckt || h('Space') || h('Enter') || h('NumpadEnter'),
      richtung: { x: rx, y: ry },
      richtungNeu: this.richtungNeu,
      zeiger: { ...this.zeiger },
      klick: this.klickNeu,
      ziffer: this.zifferNeu,
    };
    this.aktionNeu = false;
    this.klickNeu = false;
    this.richtungNeu = { x: 0, y: 0 };
    this.zifferNeu = 0;
    return e;
  }
}

/** Verbindet den Sammler mit Fenster und Leinwand. Gibt eine Aufräum-Funktion zurück. */
export function eingabeVerbinden(
  s: EingabeSammler,
  leinwand: HTMLCanvasElement,
  abbildung: () => Abbildung,
  fokusVerloren: () => void,
): () => void {
  const runter = (ev: KeyboardEvent) => {
    if (ev.ctrlKey || ev.metaKey || ev.altKey) return;
    if (s.taste(ev.code, true, ev.repeat)) ev.preventDefault();
  };
  const hoch = (ev: KeyboardEvent) => {
    s.taste(ev.code, false);
  };
  const ort = (ev: PointerEvent) => {
    const r = leinwand.getBoundingClientRect();
    return fensterZuBuehne(ev.clientX - r.left, ev.clientY - r.top, abbildung());
  };
  const zRunter = (ev: PointerEvent) => {
    if (ev.button !== 0) return;
    const p = ort(ev);
    s.zeigerRunter(p.x, p.y);
    ev.preventDefault();
  };
  const zBewegt = (ev: PointerEvent) => {
    const p = ort(ev);
    s.zeigerBewegt(p.x, p.y, true);
  };
  const zHoch = () => s.zeigerHoch();
  const zWeg = () => s.zeigerBewegt(0, 0, false);
  const blur = () => {
    s.loslassen();
    fokusVerloren();
  };
  const sichtbar = () => {
    if (document.hidden) blur();
  };
  window.addEventListener('keydown', runter);
  window.addEventListener('keyup', hoch);
  leinwand.addEventListener('pointerdown', zRunter);
  window.addEventListener('pointermove', zBewegt);
  window.addEventListener('pointerup', zHoch);
  leinwand.addEventListener('pointerleave', zWeg);
  window.addEventListener('blur', blur);
  document.addEventListener('visibilitychange', sichtbar);
  return () => {
    window.removeEventListener('keydown', runter);
    window.removeEventListener('keyup', hoch);
    leinwand.removeEventListener('pointerdown', zRunter);
    window.removeEventListener('pointermove', zBewegt);
    window.removeEventListener('pointerup', zHoch);
    leinwand.removeEventListener('pointerleave', zWeg);
    window.removeEventListener('blur', blur);
    document.removeEventListener('visibilitychange', sichtbar);
  };
}
