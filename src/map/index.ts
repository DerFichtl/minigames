import { SCHRANK } from '../schrank/symbol';
import { setzeAussehen } from '../kern/figur';
import type { Grafik } from '../kern/buehne';
import { Effekte, hintergrund, KreisBlende } from '../kern/effekte';
import { type Eingabe, leereEingabe } from '../kern/eingabe';
import { DT } from '../kern/schleife';
import { type Ablage, freischaltbar, freischalten, laden, levelAus, speichern, type Stand } from '../kern/speicher';
import type { MiniSpiel } from '../kern/spiel';
import { Ton } from '../kern/ton';
import { neuerZustand, ortHier, orteFuer, punktBei, schritt, type Zustand } from './logik';
import { ansichtSchritt, FLUG_DAUER, flugZeichnen, hinweis, leiste, neueAnsicht, zeichnen, type Ansicht } from './zeichnen';

export interface KartenOptionen {
  effekte: boolean;
  startwert: number;
  ablage: Ablage | null;
  /** Spiel öffnen (nach der Blende) */
  los: (id: string) => void;
  /** Testhilfe ?frei=alle: alles offen (nur Anzeige, wird nicht gespeichert) */
  alleFrei?: boolean;
  /** Testhilfen ?muenzen=N, ?xp=N: setzen den Stand beim Laden (und speichern ihn) */
  muenzen?: number | null;
  xp?: number | null;
}

/** Abstand der fliegenden Münzen */
const FLUG_ABSTAND = 0.09;

/** Die Map (Konzept 9): Insel mit einem Ort je Spiel, Figur, Münzen, Level, Freischalten. */
export class Karte {
  stand: Stand;
  z: Zustand;
  a: Ansicht;
  fx: Effekte;
  ui: Effekte;
  ton: Ton;
  blende = new KreisBlende();
  private spiele: Map<string, MiniSpiel>;
  private ankunft: { ort: number; zeit: number; muenzen: number }[] = [];
  private text = { s: '', zeit: 0 };
  private geoeffnet = false;

  constructor(
    spiele: MiniSpiel[],
    private o: KartenOptionen,
  ) {
    this.spiele = new Map(spiele.map((s) => [s.id, s]));
    this.stand = laden(o.ablage);
    setzeAussehen(this.stand.figur.angezogen);
    if (o.muenzen != null || o.xp != null) {
      if (o.muenzen != null) this.stand.muenzen = Math.max(0, Math.floor(o.muenzen));
      if (o.xp != null) this.stand.xp = Math.max(0, Math.floor(o.xp));
      speichern(o.ablage, this.stand);
    }
    this.ton = new Ton(this.stand.einstellungen.ton);
    this.fx = new Effekte(o.effekte, o.startwert);
    this.ui = new Effekte(o.effekte, o.startwert + 77);
    const orte = orteFuer(spiele.map((s) => s.id));
    this.z = neuerZustand(orte, this.stand.map.ort);
    this.a = neueAnsicht(orte.length, this.stand.muenzen);
    if (o.effekte) this.blende.oeffnen();
  }

  private melden(s: string): void {
    this.text = { s, zeit: 1.6 };
  }

  stummUmschalten(): void {
    const an = this.ton.umschalten();
    this.stand.einstellungen.ton = an;
    speichern(this.o.ablage, this.stand);
    this.melden(an ? 'Ton an' : 'Ton aus');
  }

  schritt(e: Eingabe): void {
    this.blende.schritt(DT);
    this.fx.schritt(DT);
    this.ui.schritt(DT);
    this.text.zeit = Math.max(0, this.text.zeit - DT);
    if (e.aktion) this.ton.wecken();
    // nach „öffnen“ keine Eingabe mehr; die Blende beim Laden sperrt nichts
    const gesperrt = this.geoeffnet;
    const ev = schritt(this.z, DT, gesperrt ? leereEingabe() : e, this.stand, this.o.alleFrei);
    ansichtSchritt(this.a, DT, this.stand.muenzen);

    for (const x of ev) {
      const ort = this.z.orte[x.ort];
      switch (x.art) {
        case 'los':
          this.ton.spielen('klick', 0.8);
          break;
        case 'angekommen':
          this.a.huepf = 1;
          this.stand.map.ort = x.id;
          speichern(this.o.ablage, this.stand);
          this.ton.spielen('klick', 1.2);
          break;
        case 'oeffnen':
          this.geoeffnet = true;
          this.stand.map.ort = x.id;
          speichern(this.o.ablage, this.stand);
          this.ton.spielen('start');
          this.fx.welle(ort.x, ort.y, 'spieler', 50, 0.3);
          this.blende.uebergang(() => this.o.los(x.id), ort.x, ort.y, !this.o.effekte);
          break;
        case 'freischalten': {
          const neu = freischalten(this.stand, ort.preis);
          if (!neu) break;
          this.stand = neu;
          speichern(this.o.ablage, this.stand);
          const n = Math.max(1, Math.min(8, ort.preis.preis));
          for (let i = 0; i < n; i++) this.a.flug.push({ ort: x.ort, t: 0, verz: i * FLUG_ABSTAND });
          // Anzeige zählt herunter, während die Münzen abfliegen
          this.a.zaehlTempo = ort.preis.preis / Math.max(0.2, n * FLUG_ABSTAND);
          this.ankunft.push({ ort: x.ort, zeit: FLUG_DAUER + (n - 1) * FLUG_ABSTAND, muenzen: n });
          this.ton.spielen('muenze');
          break;
        }
        case 'gesperrt': {
          this.a.wackeln[x.ort].tempo += 18;
          this.ton.spielen('fehler', 1.4);
          if (x.grund === 'levelZuNiedrig') this.melden(`Ab Level ${ort.preis.minLevel}`);
          else this.melden(`Noch ${ort.preis.preis - this.stand.muenzen} Münzen`);
          break;
        }
      }
    }

    // Münzen kommen am Ort an: Ort leuchtet auf
    for (const k of this.ankunft) k.zeit -= DT;
    for (const k of this.ankunft.filter((k) => k.zeit <= 0)) {
      const ort = this.z.orte[k.ort];
      this.a.leuchten[k.ort] = 1.2;
      this.fx.welle(ort.x, ort.y, 'gold', 80, 0.5);
      this.fx.funken(ort.x, ort.y, ['gold', 'hell', 'gut'], { anzahl: 26, tempo: 320, streuung: Math.PI });
      this.fx.konfetti(ort.x, ort.y - 20, ['gold', 'spieler', 'gut', 'hell'], { anzahl: 30 });
      this.fx.popup(ort.x, ort.y - 50, 'stern', 'gold');
      this.fx.blitz('gold', 0.08);
      this.fx.wackler(1);
      this.ton.spielen('perfekt');
      this.melden(this.spiele.get(ort.id)?.titel ?? '');
    }
    this.ankunft = this.ankunft.filter((k) => k.zeit > 0);
    // jede Münze klingt beim Ankommen leise
    for (const f of this.a.flug) {
      const t = f.t - f.verz;
      if (t >= 1 - DT / FLUG_DAUER && t < 1) this.ton.spielen('muenze', 1.3);
    }
  }

  zeichnen(g: Grafik): void {
    hintergrund(g, this.o.effekte);
    this.fx.weltBeginnen(g);
    zeichnen(g, this.z, this.a, this.fx, this.stand, this.spiele, !!this.o.alleFrei);
    this.fx.weltBeenden(g);
    leiste(g, this.stand, this.a.muenzenAnzeige);
    flugZeichnen(g, this.z, this.a, this.fx);
    hinweis(g, this.text.s, this.text.zeit);
    this.ui.weltBeginnen(g);
    this.ui.weltBeenden(g);
    this.blende.zeichnen(g);
  }

  /** Zustand für Tests */
  info() {
    const hier = ortHier(this.z);
    const p = punktBei(this.z.orte, this.z.s);
    return {
      szene: 'map',
      phase: 'map',
      figur: { s: this.z.s, x: p.x, y: p.y, ort: hier, id: hier >= 0 ? this.z.orte[hier].id : null },
      ziel: this.z.ziel,
      orte: this.z.orte.map((o) => ({
        id: o.id,
        x: o.x,
        y: o.y,
        status: this.o.alleFrei || o.id === SCHRANK ? 'offen' : freischaltbar(this.stand, o.preis),
      })),
      muenzen: this.stand.muenzen,
      level: levelAus(this.stand.xp),
      flug: this.a.flug.length + this.ankunft.length,
      stand: this.stand,
    };
  }
}
