import type { MiniSpiel, Runde } from '../../kern/spiel';
import { DT } from '../../kern/schleife';
import { BLOCK_H, MUENZEN, neuerZustand, schritt, STERNE, vorhersage, WAGEN_MAX, WAGEN_MIN } from './logik';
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
        ansichtSchritt(a, z, dt);
        // Ereignisse kommen in Welt-Koordinaten; Effekte zeichnet die Hülle auf dem Bildschirm
        const k0 = a.kamera;
        for (const x0 of ev) {
          const x = 'y' in x0 ? { ...x0, y: x0.y + k0 } : x0;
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
              // Block zerplatzt; Leben, Ton, Wackeln und Zuschauer macht die Hülle
              fx.splitter(x.x, x.y - 4, 'gefahr', { anzahl: 16, tempo: 260 });
              fx.funken(x.x, x.y - 4, 'gefahr', { anzahl: 8 });
              k.leben.verlieren(x.x, x.y - 4);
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
      info() {
        return { gelandet: z.gelandet, perfekt: z.perfekt, fehl: z.fehl, phase: z.phase, kamera: a.kamera, hoehe: z.stapel.length };
      },
      anzeige() {
        return { punkte: z.punkte };
      },
      demo() {
        const v = vorhersage(z, DT);
        // nach 35 Landungen wird der Demo-Spieler müde und verfehlt (damit die Runde endet)
        if (z.gelandet >= 35) return v?.art === 'fehlwurf';
        if (!v || v.art !== 'landung') return false;
        // guter, aber nicht perfekter Spieler: drückt, wenn die Landung nahe am gewählten Ziel liegt
        return Math.abs(v.abstand - demoZiel) < 3;
      },
    };
  },
};
