import type { MiniSpiel, Runde } from '../../kern/spiel';
import { formAn, neuerZustand, schritt, STERNE, stufeFuer } from './logik';
import { ansichtSchritt, neueAnsicht, symbol, zeichnen } from './zeichnen';

export const anders: MiniSpiel = {
  id: 'anders',
  titel: 'Das Andere',
  regel: 'Finde schnell die eine Form, die anders ist.',
  leben: 3,
  eingaben: ['richtung', 'zeiger'],
  steuerung: 'Klick · Pfeile/WASD + Leertaste',
  zuschauer: { x: 24, y: 344 },
  sterne: STERNE,
  symbol,
  neu(k): Runde {
    const z = neuerZustand(k.zufall);
    const a = neueAnsicht();
    const fx = k.effekte;
    /** Rahmen nur zeigen, wenn mit Tasten gespielt wird */
    let tastatur = true;
    /** Demo-Spieler: Suchzeit wie ein Mensch, länger bei vielen Formen und feinem Unterschied */
    const demoZeit = () =>
      0.35 + z.orte.length * 0.018 + stufeFuer(z.runde) * 0.12 + k.zufall.bereich(-0.15, 0.3) + (k.zufall.chance(0.06) ? 0.8 : 0);
    let demoReaktion = demoZeit();
    return {
      schritt(dt, e) {
        let wahl: number | null = null;
        if (e.richtungNeu.x || e.richtungNeu.y) tastatur = true;
        if (e.aktion && e.klick) {
          wahl = formAn(z, e.zeiger.x, e.zeiger.y);
          tastatur = false;
        } else if (e.aktion) {
          wahl = z.rahmen;
          tastatur = true;
        }
        if (e.zeiger.aktiv && !e.aktion && !tastatur) {
          const i = formAn(z, e.zeiger.x, e.zeiger.y);
          if (i >= 0) z.rahmen = i;
        }
        const ev = schritt(z, dt, e.richtungNeu, wahl, k.zufall);
        ansichtSchritt(a, z, dt);
        for (const x of ev) {
          const o = 'i' in x ? z.orte[x.i] : null;
          switch (x.art) {
            case 'gefunden':
              fx.welle(o!.x, o!.y, x.punkte >= 3 ? 'gold' : 'gut', 70);
              fx.funken(o!.x, o!.y, [x.punkte >= 3 ? 'gold' : 'gut', 'hell'], { anzahl: 14, tempo: 260 });
              fx.popup(o!.x, o!.y - 40, x.punkte >= 3 ? 'stern' : 'plus', x.punkte >= 3 ? 'gold' : 'hell');
              if (x.punkte >= 3) {
                fx.blitz('gold', 0.08);
                k.zuschauer?.jubeln();
              }
              fx.wackler(1);
              k.ton.spielen(x.punkte >= 3 ? 'perfekt' : 'treffer');
              break;
            case 'falsch':
              a.wackeln.set(x.i, 1);
              fx.popup(o!.x, o!.y - 36, 'minus', 'gefahr');
              k.leben.verlieren(o!.x, o!.y);
              break;
            case 'verpasst':
              fx.welle(o!.x, o!.y, 'gefahr', 60, 0.4);
              k.leben.verlieren(o!.x, o!.y);
              break;
            case 'neu':
              demoReaktion = demoZeit();
              k.ton.spielen('klick');
              break;
          }
        }
      },
      zeichnen(g) {
        zeichnen(g, z, a, fx, tastatur);
      },
      anzeige() {
        return { punkte: z.punkte };
      },
      demo() {
        // guter Spieler mit Tastatur: Rahmen Schritt für Schritt zur Lösung, dann Aktion
        if (z.phase !== 'suchen' || z.phaseZeit < demoReaktion * 0.5) return {};
        const zc = z.anders % z.spalten;
        const zr = Math.floor(z.anders / z.spalten);
        const c = z.rahmen % z.spalten;
        const r = Math.floor(z.rahmen / z.spalten);
        if (Math.round(z.phaseZeit * 60) % 4 !== 0) return {};
        if (c !== zc) return { richtungNeu: { x: Math.sign(zc - c), y: 0 } };
        if (r !== zr) return { richtungNeu: { x: 0, y: Math.sign(zr - r) } };
        return z.phaseZeit >= demoReaktion ? { aktion: true } : {};
      },
      info() {
        return {
          runde: z.runde,
          phase: z.phase,
          anders: z.anders,
          rahmen: z.rahmen,
          spalten: z.spalten,
          merkmal: z.merkmal,
          orte: z.orte,
          ergebnisse: z.ergebnisse.map((r) => r.punkte),
        };
      },
    };
  },
};
