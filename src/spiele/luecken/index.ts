import type { MiniSpiel, Runde } from '../../kern/spiel';
import { BAHN_Y, gewaehlt, neuerZustand, schritt, STELLE_B, stelleAn, STERNE } from './logik';
import { ansichtNeueBahn, ansichtSchritt, neueAnsicht, symbol, zeichnen } from './zeichnen';

export const luecken: MiniSpiel = {
  id: 'luecken',
  titel: 'Lücken stopfen',
  regel: 'Schließ die Lücken, bevor der Balken ankommt.',
  leben: 3,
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
    /** Demo-Spieler: Reaktionszeit wie ein Mensch, ab und zu abgelenkt */
    const demoZeit = () => (k.zufall.chance(0.08) ? k.zufall.bereich(0.7, 1.1) : k.zufall.bereich(0.25, 0.55));
    let demoReaktion = demoZeit();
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
              k.ton.spielen('klick', 0.8);
              break;
            case 'geloest':
              a.geloest[x.i] = 0;
              demoReaktion = demoZeit();
              fx.funken(mx, BAHN_Y - 18, ['gut', 'hell'], { anzahl: 10, winkel: -Math.PI / 2, streuung: 1.2, tempo: 220 });
              fx.wackler(1);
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
              a.rot = 1;
              k.leben.verlieren(mx, BAHN_Y);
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
          }
        }
      },
      zeichnen(g) {
        zeichnen(g, z, a, fx);
      },
      anzeige() {
        return { punkte: z.punkte };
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
          stellen: z.stellen.map((s) => ({ x: s.x, zustand: s.zustand })),
          gewaehlt: gewaehlt(z),
          sperre: z.sperre,
        };
      },
    };
  },
};
