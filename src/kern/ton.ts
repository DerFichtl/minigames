/** Kleine erzeugte Töne über Web Audio (keine Dateien, keine Musik). M schaltet stumm. */
export type Klang = 'klick' | 'treffer' | 'perfekt' | 'fehler' | 'muenze' | 'start' | 'ende';

interface Note {
  /** Frequenz am Anfang und Ende (Hz) */
  von: number;
  bis: number;
  dauer: number;
  welle: OscillatorType;
  laut: number;
  /** Verzögerung (s) */
  ab?: number;
}

const KLAENGE: Record<Klang, Note[]> = {
  klick: [{ von: 660, bis: 520, dauer: 0.05, welle: 'square', laut: 0.08 }],
  treffer: [{ von: 300, bis: 140, dauer: 0.12, welle: 'triangle', laut: 0.35 }],
  perfekt: [
    { von: 660, bis: 660, dauer: 0.08, welle: 'square', laut: 0.1 },
    { von: 990, bis: 990, dauer: 0.14, welle: 'square', laut: 0.1, ab: 0.07 },
  ],
  fehler: [{ von: 220, bis: 70, dauer: 0.28, welle: 'sawtooth', laut: 0.12 }],
  muenze: [
    { von: 988, bis: 988, dauer: 0.06, welle: 'square', laut: 0.08 },
    { von: 1319, bis: 1319, dauer: 0.16, welle: 'square', laut: 0.08, ab: 0.06 },
  ],
  start: [
    { von: 440, bis: 440, dauer: 0.07, welle: 'triangle', laut: 0.2 },
    { von: 660, bis: 660, dauer: 0.1, welle: 'triangle', laut: 0.2, ab: 0.08 },
  ],
  ende: [
    { von: 523, bis: 523, dauer: 0.1, welle: 'triangle', laut: 0.2 },
    { von: 659, bis: 659, dauer: 0.1, welle: 'triangle', laut: 0.2, ab: 0.1 },
    { von: 784, bis: 784, dauer: 0.2, welle: 'triangle', laut: 0.2, ab: 0.2 },
  ],
};

export class Ton {
  private ctx: AudioContext | null = null;
  constructor(public an = true) {}

  /** nach der ersten Nutzer-Geste aufrufen (Browser erlauben Ton erst dann) */
  wecken(): void {
    if (typeof window === 'undefined' || !('AudioContext' in window)) return;
    if (!this.ctx) {
      try {
        this.ctx = new AudioContext();
      } catch {
        this.ctx = null;
      }
    }
    if (this.ctx?.state === 'suspended') void this.ctx.resume();
  }

  umschalten(): boolean {
    this.an = !this.an;
    return this.an;
  }

  spielen(k: Klang, hoehe = 1): void {
    const c = this.ctx;
    if (!this.an || !c || c.state !== 'running') return;
    const t0 = c.currentTime + 0.005;
    for (const n of KLAENGE[k]) {
      const o = c.createOscillator();
      const v = c.createGain();
      const start = t0 + (n.ab ?? 0);
      o.type = n.welle;
      o.frequency.setValueAtTime(n.von * hoehe, start);
      o.frequency.exponentialRampToValueAtTime(Math.max(30, n.bis * hoehe), start + n.dauer);
      v.gain.setValueAtTime(0.0001, start);
      v.gain.exponentialRampToValueAtTime(n.laut, start + 0.008);
      v.gain.exponentialRampToValueAtTime(0.0001, start + n.dauer);
      o.connect(v).connect(c.destination);
      o.start(start);
      o.stop(start + n.dauer + 0.02);
    }
  }
}
