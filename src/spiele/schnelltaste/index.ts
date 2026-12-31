import type { MiniSpiel, Runde } from '../../kern/spiel';
import {
  feldAn,
  FELDER,
  MITTE,
  neuerZustand,
  type Richtung,
  richtungAus,
  schritt,
  STERNE,
  VEKTOR,
} from './logik';
import { ansichtSchritt, artFarbe, neueAnsicht, symbol, zeichnen } from './zeichnen';

export const schnelltaste: MiniSpiel = {
  id: 'schnelltaste',
  titel: 'Schnelltaste',
  regel: 'Drück so schnell wie möglich in die Richtung des Pfeils.',
  eingaben: ['richtung', 'zeiger'],
  sterne: STERNE,
  steuerung: 'Pfeile/WASD oder Feld anklicken',
  zuschauer: {},
  symbol,
  neu(k): Runde {
    const z = neuerZustand(k.zufall);
    const a = neueAnsicht();
    const fx = k.effekte;
    let demoReaktion = k.zufall.bereich(0.3, 0.6);
    return {
      schritt(dt, e) {
        // Tasten (Pfeile/WASD) oder Klick auf ein Feld
        let wahl: Richtung | null = richtungAus(e.richtungNeu);
        if (wahl === null && e.aktion && e.klick) wahl = feldAn(e.zeiger.x, e.zeiger.y);
        a.zeigerFeld = e.zeiger.aktiv ? feldAn(e.zeiger.x, e.zeiger.y) : null;
        if (wahl !== null) {
          a.feldFedern[wahl].stoss(2.5);
          a.feldLicht[wahl] = 1;
          a.feldFarbe[wahl] = 'spieler';
        }
        const ev = schritt(z, dt, wahl, k.zufall);
        ansichtSchritt(a, dt);
        for (const x of ev) {
          switch (x.art) {
            case 'pfeil':
              a.pfeilFeder.stoss(3);
              fx.welle(MITTE.x, MITTE.y, 'spieler', 70, 0.3);
              k.ton.spielen('klick');
              break;
            case 'ergebnis': {
              const r = x.ergebnis;
              const f = artFarbe(r.art);
              if (r.gewaehlt !== null) a.feldFarbe[r.gewaehlt] = f;
              if (r.art === 'schnell' || r.art === 'gut' || r.art === 'langsam') {
                const fe = FELDER[x.richtung];
                const v = VEKTOR[x.richtung];
                a.pfeilFeder.stoss(2);
                // Funken fliegen vom Pfeil in die gedrückte Richtung
                fx.funken(MITTE.x + v.x * 40, MITTE.y + v.y * 40, [f, 'hell'], {
                  anzahl: r.art === 'schnell' ? 14 : 9,
                  winkel: Math.atan2(v.y, v.x),
                  streuung: 0.5,
                  tempo: 320,
                });
                fx.popup(fe.x + fe.b / 2, fe.y + 10, r.art === 'schnell' ? 'stern' : 'plus', r.art === 'schnell' ? 'gold' : f);
                if (r.art === 'schnell') {
                  fx.welle(MITTE.x, MITTE.y, 'gold', 80);
                  fx.blitz('gold', 0.08);
                  k.zuschauer?.jubeln();
                  k.ton.spielen('perfekt');
                } else k.ton.spielen('treffer', r.art === 'gut' ? 1.15 : 1);
                fx.wackler(1);
              } else {
                fx.splitter(MITTE.x, MITTE.y, 'gefahr', { anzahl: 14, tempo: 240 });
                fx.welle(MITTE.x, MITTE.y, 'gefahr', 60, 0.35);
                fx.popup(MITTE.x, MITTE.y - 70, 'minus', 'gefahr');
                fx.wackler(2);
                k.zuschauer?.aergern();
                k.ton.spielen('fehler');
              }
              demoReaktion = k.zufall.bereich(0.3, 0.6);
              break;
            }
            case 'ende':
              if (z.ergebnisse.every((r) => r.art === 'schnell')) fx.konfetti(MITTE.x, MITTE.y, ['gold', 'spieler', 'gut', 'hell']);
              k.ende({ punkte: x.punkte });
              break;
          }
        }
      },
      zeichnen(g) {
        zeichnen(g, z, a, fx);
      },
      anzeige() {
        // Fortschritt zeichnet das Spiel selbst (farbig je Reaktionszeit), darum hier nur die Punkte
        return { punkte: z.punkte };
      },
      info() {
        return { phase: z.phase, richtung: z.phase === 'zeigt' ? z.folge[z.nr] : null, ergebnisse: z.ergebnisse.map((r) => r.art) };
      },
      demo() {
        // guter Spieler: drückt nach 0,3–0,6 s die richtige Richtung
        if (z.phase !== 'zeigt' || z.phaseZeit < demoReaktion) return {};
        return { richtungNeu: { ...VEKTOR[z.folge[z.nr]] } };
      },
    };
  },
};
