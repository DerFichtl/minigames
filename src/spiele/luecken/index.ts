import type { MiniSpiel, Runde } from '../../kern/spiel';
import { BAHN_Y, BAHNEN, gewaehlt, neuerZustand, schritt, STELLE_B, stelleAn, STERNE } from './logik';
import { ansichtNeueBahn, ansichtSchritt, neueAnsicht, symbol, zeichnen } from './zeichnen';

export const luecken: MiniSpiel = {
  id: 'luecken',
  titel: 'Lücken stopfen',
  regel: 'Mach die Bahn frei, bevor der Balken ankommt.',
  eingaben: ['aktion', 'zeiger'],
  steuerung: 'Leertaste oder Stelle anklicken',
  zuschauer: { x: 34, y: 344 },
  sterne: STERNE,
  symbol,
  neu(k): Runde {
    const z = neuerZustand(k.zufall);
    const a = neueAnsicht();
    ansichtNeueBahn(a, z.stellen.length);
    const fx = k.effekte;
    let demoReaktion = k.zufall.bereich(0.18, 0.4);
    let offenSeit = 0;
    return {
      schritt(dt, e) {
        const ziel = e.aktion && e.klick ? stelleAn(z, e.zeiger.x, e.zeiger.y) : null;
        const ev = schritt(z, dt, e.aktion, ziel, k.zufall);
        ansichtSchritt(a, dt);
        offenSeit = gewaehlt(z) >= 0 ? offenSeit + dt : 0;
        for (const x of ev) {
          const mx = x.art === 'geloest' || x.art === 'kaputt' || x.art === 'auftauchen' ? x.stelle.x + STELLE_B / 2 : 0;
          switch (x.art) {
            case 'auftauchen':
              a.auf[x.i] = 0;
              k.ton.spielen('klick', x.stelle.art === 'luecke' ? 0.8 : 1.2);
              break;
            case 'geloest':
              a.geloest[x.i] = 0;
              demoReaktion = k.zufall.bereich(0.18, 0.4);
              if (x.stelle.art === 'luecke') {
                fx.funken(mx, BAHN_Y - 18, ['gut', 'hell'], { anzahl: 10, winkel: -Math.PI / 2, streuung: 1.2, tempo: 220 });
                fx.wackler(1);
              } else {
                fx.splitter(mx, BAHN_Y - 40, ['gefahr', 'hell'], { anzahl: 10, tempo: 220 });
              }
              fx.popup(mx, BAHN_Y - 80, x.knapp ? 'stern' : 'plus', x.knapp ? 'gold' : 'hell');
              k.ton.spielen(x.knapp ? 'perfekt' : 'treffer', 1 + z.geloest * 0.02);
              break;
            case 'leer':
              k.zuschauer?.aergern();
              fx.popup(x.x, x.y - 70, 'minus', 'gefahr');
              k.ton.spielen('fehler', 1.4);
              break;
            case 'kaputt':
              a.kopfFeder.stoss(-3);
              fx.splitter(mx - 20, BAHN_Y, ['spieler', 'gefahr'], { anzahl: 18, tempo: 280 });
              fx.welle(mx - 20, BAHN_Y, 'gefahr', 60, 0.35);
              fx.wackler(3);
              k.zuschauer?.aergern();
              k.ton.spielen('fehler');
              break;
            case 'bahnFertig':
              a.kopfFeder.stoss(2);
              if (x.sauber) k.zuschauer?.jubeln();
              if (x.sauber) {
                fx.konfetti(560, BAHN_Y - 30, ['gold', 'spieler', 'gut', 'hell'], { anzahl: 26 });
                fx.welle(600, BAHN_Y, 'gut', 70);
                fx.popup(600, BAHN_Y - 60, 'stern', 'gold');
                k.ton.spielen('muenze');
              }
              break;
            case 'neueBahn':
              ansichtNeueBahn(a, z.stellen.length);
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
        return { punkte: z.punkte, fortschritt: [z.bahn, BAHNEN] };
      },
      demo() {
        // guter Spieler: löst jede Stelle nach kurzer Reaktionszeit
        return gewaehlt(z) >= 0 && offenSeit >= demoReaktion;
      },
      info() {
        return {
          bahn: z.bahn,
          phase: z.phase,
          kopf: z.kopf,
          stellen: z.stellen.map((s) => ({ art: s.art, x: s.x, zustand: s.zustand })),
          gewaehlt: gewaehlt(z),
          sperre: z.sperre,
        };
      },
    };
  },
};
