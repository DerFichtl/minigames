import type { MiniSpiel, Runde } from '../../kern/spiel';
import { DAUER, neuerZustand, schachtX, schritt, STERNE, STUFEN, stufeY, SCHACHT_O } from './logik';
import { ansichtSchritt, neueAnsicht, symbol, zeichnen } from './zeichnen';

export const schloss: MiniSpiel = {
  id: 'schloss',
  titel: 'Schloss',
  regel: 'Stell jeden Stift genau auf seinen Schlüsselzahn.',
  eingaben: ['richtung', 'zeiger'],
  sterne: STERNE,
  steuerung: '↑ ↓ verstellen · ← → wählen · Klick',
  zuschauer: {},
  symbol,
  neu(k): Runde {
    const r = k.zufall;
    const z = neuerZustand(r);
    const a = neueAnsicht();
    const fx = k.effekte;
    // Demo-Spieler: eine Taste alle 0,25–0,45 s, ab und zu ein Fehlgriff
    let demoWarten = 0.5;
    return {
      schritt(dt, e) {
        const ev = schritt(z, dt, e, r);
        ansichtSchritt(a, z, dt);
        const n = z.stifte.length;
        for (const x of ev) {
          switch (x.art) {
            case 'stellen': {
              a.federn[x.stift].stoss(x.passt ? 10 : 6);
              const px = schachtX(x.stift, n);
              const py = stufeY(x.stufe);
              if (x.passt) {
                fx.funken(px, py, ['gut', 'hell'], { anzahl: 8, tempo: 180, winkel: -Math.PI / 2, streuung: 1.2 });
                k.ton.spielen('treffer', 0.9 + x.stufe * 0.08);
              } else if (x.fehlgriff) {
                k.zuschauer?.aergern();
                fx.staub(px, py, 'gefahr', { anzahl: 6, tempo: 90, streuung: Math.PI });
                k.ton.spielen('fehler', 1.2);
              } else k.ton.spielen('klick', 0.8 + x.stufe * 0.1);
              break;
            }
            case 'wahl':
              k.ton.spielen('klick', 1.3);
              break;
            case 'offen': {
              const mx = 320;
              fx.welle(mx, 190, x.sauber ? 'gold' : 'gut', 140, 0.5);
              fx.funken(mx, SCHACHT_O - 40, x.sauber ? ['gold', 'hell'] : ['gut', 'hell'], { anzahl: 22, tempo: 320, streuung: Math.PI });
              fx.popup(mx, SCHACHT_O - 56, x.sauber ? 'stern' : 'plus', x.sauber ? 'gold' : 'hell');
              fx.wackler(1);
              k.zuschauer?.jubeln();
              if (x.sauber) {
                fx.blitz('gold', 0.08);
                k.ton.spielen('perfekt');
              } else k.ton.spielen('muenze');
              break;
            }
            case 'ende':
              if (z.offen >= 8) fx.konfetti(320, 120, ['gold', 'spieler', 'gut', 'hell']);
              k.ende({ punkte: x.punkte });
              break;
          }
        }
      },
      zeichnen(g) {
        zeichnen(g, z, a, fx);
      },
      anzeige() {
        return { punkte: z.punkte, fortschritt: [Math.min(10, Math.floor((z.zeit / DAUER) * 10)), 10] };
      },
      demo() {
        if (z.phase !== 'stellen') return false;
        demoWarten -= 1 / 60;
        if (demoWarten > 0) return false;
        demoWarten = r.bereich(0.25, 0.45);
        const i = z.auswahl;
        if (z.stifte[i] === z.zaehne[i]) return r.chance(0.15) ? { richtungNeu: { x: 0, y: -1 } } : { richtungNeu: { x: 1, y: 0 } };
        const hoch = (z.zaehne[i] - z.stifte[i] + STUFEN) % STUFEN;
        return { richtungNeu: { x: 0, y: hoch <= STUFEN / 2 ? -1 : 1 } };
      },
      info() {
        return { nr: z.nr, offen: z.offen, phase: z.phase, auswahl: z.auswahl, stifte: [...z.stifte], zaehne: [...z.zaehne], zeit: z.zeit };
      },
    };
  },
};
