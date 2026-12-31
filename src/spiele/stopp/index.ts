import type { MiniSpiel, Runde } from '../../kern/spiel';
import { DT } from '../../kern/schleife';
import { BLOCK, BLOECKE, neuerZustand, schritt, SPALTEN, STERNE, TREFFER, vorhersage, ZONE_Y } from './logik';
import { ansichtSchritt, ergebnisFarbe, neueAnsicht, symbol, zeichnen } from './zeichnen';

export const stopp: MiniSpiel = {
  id: 'stopp',
  titel: 'Stopp!',
  regel: 'Halte die Blöcke nacheinander in der grünen Zone an.',
  eingaben: ['aktion'],
  sterne: STERNE,
  steuerung: 'Leertaste oder Klick: anhalten',
  zuschauer: {},
  symbol,
  neu(k): Runde {
    const z = neuerZustand(k.zufall);
    const a = neueAnsicht();
    const fx = k.effekte;
    let demoZiel = k.zufall.bereich(-TREFFER + 2, TREFFER - 2);
    return {
      schritt(dt, e) {
        const ev = schritt(z, dt, e.aktion, k.zufall);
        ansichtSchritt(a, dt);
        for (const x of ev) {
          switch (x.art) {
            case 'stopp': {
              demoZiel = k.zufall.bereich(-TREFFER + 2, TREFFER - 2);
              a.aufleuchten[x.spalte] = 1;
              a.federn[x.spalte].stoss(x.ergebnis === 'daneben' ? 2 : 3);
              const f = ergebnisFarbe(x.ergebnis);
              if (x.ergebnis === 'daneben') {
                fx.splitter(x.x, x.y, 'gefahr', { anzahl: 14, tempo: 240 });
                fx.welle(x.x, x.y, 'gefahr', 46, 0.35);
                fx.popup(x.x, x.y - BLOCK / 2 - 14, 'minus', 'gefahr');
                fx.wackler(2);
                k.zuschauer?.aergern();
                k.ton.spielen('fehler');
              } else {
                // Bremsfunken nach oben und unten aus der Schiene
                fx.funken(x.x, x.y - BLOCK / 2, [f, 'hell'], { anzahl: 7, winkel: -Math.PI / 2, streuung: 0.6, tempo: 260 });
                fx.funken(x.x, x.y + BLOCK / 2, [f, 'hell'], { anzahl: 7, winkel: Math.PI / 2, streuung: 0.6, tempo: 260 });
                fx.popup(x.x, x.y - BLOCK / 2 - 14, x.ergebnis === 'perfekt' ? 'stern' : 'plus', x.ergebnis === 'perfekt' ? 'gold' : 'hell');
                fx.wackler(1);
                if (x.ergebnis === 'perfekt') {
                  fx.welle(x.x, ZONE_Y, 'gold', 70);
                  fx.blitz('gold', 0.08);
                  k.zuschauer?.jubeln();
                  k.ton.spielen('perfekt');
                } else k.ton.spielen('treffer', 1 + x.spalte * 0.12);
              }
              break;
            }
            case 'zeit':
              k.zuschauer?.aergern();
              for (const s of x.spalten) {
                const b = z.bloecke[s];
                fx.splitter(SPALTEN[s], b.y, 'gefahr', { anzahl: 12, tempo: 220 });
                a.federn[s].stoss(2);
              }
              fx.wackler(2);
              k.ton.spielen('fehler');
              break;
            case 'durchgang':
              if (x.alleGetroffen) {
                fx.konfetti(320, ZONE_Y - 40, ['gold', 'spieler', 'gut', 'hell'], { anzahl: 28 });
                k.ton.spielen('muenze');
              }
              break;
            case 'neu':
              k.ton.spielen('klick');
              break;
            case 'ende':
              k.ende({ punkte: x.punkte });
              break;
          }
        }
      },
      zeichnen(g) {
        zeichnen(g, z, a, fx);
      },
      anzeige() {
        return { punkte: z.punkte, fortschritt: [z.gestoppt, BLOECKE] };
      },
      demo() {
        const v = vorhersage(z, DT);
        // guter, aber nicht perfekter Spieler: drückt, wenn der Block nahe am gewählten Ziel steht
        return v !== null && Math.abs(v.abstand - demoZiel) < Math.max(3, v.schrittweite / 2 + 0.5);
      },
    };
  },
};
