import type { MiniSpiel, Runde } from '../../kern/spiel';
import { DT } from '../../kern/schleife';
import { BLOCK_H, BLOECKE, MUENZEN, neuerZustand, schritt, STERNE, vorhersage, WAGEN_MAX, WAGEN_MIN } from './logik';
import { ansichtSchritt, neueAnsicht, symbol, zeichnen } from './zeichnen';

export const stapeln: MiniSpiel = {
  id: 'stapeln',
  titel: 'Stapeln',
  regel: 'Lass die Blöcke auf den fahrenden Wagen fallen.',
  eingaben: ['aktion'],
  sterne: STERNE,
  muenzen: MUENZEN,
  steuerung: 'Leertaste oder Klick: fallen lassen',
  zuschauer: { x: 44, y: 352 },
  symbol,
  neu(k): Runde {
    const z = neuerZustand(k.zufall.bereich(WAGEN_MIN, WAGEN_MAX), k.zufall.chance(0.5) ? 1 : -1);
    const a = neueAnsicht();
    const fx = k.effekte;
    let demoZiel = 0;
    return {
      schritt(dt, e) {
        const ev = schritt(z, dt, e.aktion);
        ansichtSchritt(a, dt);
        for (const x of ev) {
          switch (x.art) {
            case 'abwurf':
              a.greifer.stoss(8);
              k.ton.spielen('klick');
              break;
            case 'landung': {
              a.zuletzt = z.stapel.length - 1;
              a.stapelFeder.stoss(x.perfekt ? 2.2 : 1.6);
              a.blockFeder.stoss(3);
              // Aufprall: Funken fliegen an beiden Kanten seitlich weg, flacher Ring an der Auflage
              const farben: ('gold' | 'hell' | 'spieler')[] = x.perfekt ? ['gold', 'hell'] : ['hell', 'spieler'];
              const n = x.perfekt ? 10 : 7;
              fx.funken(x.x - 20, x.y, farben, { anzahl: n, winkel: Math.PI + 0.35, streuung: 0.45, tempo: 300 });
              fx.funken(x.x + 20, x.y, farben, { anzahl: n, winkel: -0.35, streuung: 0.45, tempo: 300 });
              fx.wackler(1);
              fx.popup(x.x, x.y - BLOCK_H - 16, x.perfekt ? 'stern' : 'plus', x.perfekt ? 'gold' : 'hell');
              if (x.perfekt) {
                // perfekte Landung bringt eine Münze (höchstens MUENZEN je Runde)
                if (z.perfekt <= MUENZEN) k.muenze(x.x, x.y - BLOCK_H - 30);
                fx.welle(x.x, x.y - BLOCK_H / 2, 'gold', 70);
                fx.blitz('gold', 0.08);
                k.zuschauer?.jubeln();
                k.ton.spielen('perfekt');
              } else k.ton.spielen('treffer', 1 + z.gelandet * 0.04);
              break;
            }
            case 'fehlwurf':
              k.zuschauer?.aergern();
              fx.splitter(x.x, x.y - 4, 'gefahr', { anzahl: 16, tempo: 260 });
              fx.funken(x.x, x.y - 4, 'gefahr', { anzahl: 8 });
              fx.welle(x.x, x.y - 4, 'gefahr', 50, 0.35);
              fx.wackler(2);
              k.ton.spielen('fehler');
              break;
            case 'ende':
              if (z.gelandet === BLOECKE) fx.konfetti(z.wagenX, 160, ['gold', 'spieler', 'gut', 'hell']);
              k.ende({ punkte: x.punkte });
              break;
            case 'neu':
              demoZiel = k.zufall.bereich(-9, 9);
              break;
          }
        }
      },
      zeichnen(g) {
        zeichnen(g, z, a, fx);
      },
      anzeige() {
        return { punkte: z.punkte, fortschritt: [z.geworfen, BLOECKE] };
      },
      demo() {
        const v = vorhersage(z, DT);
        if (!v || v.art !== 'landung') return false;
        // guter, aber nicht perfekter Spieler: drückt, wenn die Landung nahe am gewählten Ziel liegt
        return Math.abs(v.abstand - demoZiel) < 3;
      },
    };
  },
};
