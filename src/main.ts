import '@fontsource/space-grotesk/latin-700.css';
import { neueBuehne } from './kern/buehne';
import { EingabeSammler, eingabeVerbinden } from './kern/eingabe';
import { Huelle } from './kern/huelle';
import { PALETTE } from './kern/palette';
import { DT, starteSchleife } from './kern/schleife';
import { startwertAus } from './kern/zufall';
import { FigurBogen } from './muster/figurbogen';
import { Varianten } from './muster/varianten';
import { Autos } from './muster/autos';
import { Schrank } from './schrank';
import { Muster } from './muster/muster';
import { Auswahl } from './auswahl';
import { Karte } from './map';
import { spielMitId, SPIELE } from './spiele';

/**
 * Eine Seite für alles: ?spiel=stapeln startet ein Spiel, ?muster die Musterszene, ohne Parameter die Map,
 * ?auswahl die alte Liste (für Tests). Map-Testhilfen: ?frei=alle, ?muenzen=N, ?xp=N.
 * Für Tests und Prüfbilder: ?seed=123, ?effekte=aus, ?standbild (keine Schleife, Schritte über window.__mg),
 * ?auto=demo|zufall (Spieler ersetzt die Eingabe), ?leer (Speicherstand nicht lesen/schreiben).
 */

interface Szene {
  schritt(e: ReturnType<EingabeSammler['lesen']>): void;
  zeichnen(g: CanvasRenderingContext2D): void;
  fokusVerloren?(): void;
  pauseUmschalten?(): void;
  stummUmschalten?(): void;
  info?(): unknown;
}

async function start(): Promise<void> {
  const p = new URLSearchParams(location.search);
  document.body.style.background = PALETTE.nacht;
  const standbild = p.has('standbild');
  const effekte = p.get('effekte') !== 'aus';
  const startwert = startwertAus(p.get('seed'), standbild ? 1 : (Date.now() & 0xffffff));
  const ablage = p.has('leer') ? null : (() => {
    try {
      return window.localStorage;
    } catch {
      return null;
    }
  })();

  try {
    await document.fonts.load(`700 20px "Space Grotesk"`);
  } catch {
    /* Ersatzschrift */
  }

  const app = document.getElementById('app')!;
  const buehne = neueBuehne(app, standbild);
  const sammler = new EingabeSammler();
  const basis = import.meta.env.BASE_URL;
  // Testhilfen, die beim Wechsel zwischen Map und Spiel mitgehen
  const mit = ['frei', 'leer', 'effekte']
    .filter((k) => p.has(k))
    .map((k) => (p.get(k) ? `${k}=${encodeURIComponent(p.get(k)!)}` : k));
  const geheZu = (q: string) => {
    const teile = [q.replace(/^\?/, ''), ...mit].filter(Boolean);
    location.href = `${basis}${teile.length ? `?${teile.join('&')}` : ''}`;
  };
  const zahlParam = (k: string): number | null => {
    const v = p.get(k);
    return v !== null && v !== '' && Number.isFinite(Number(v)) ? Number(v) : null;
  };

  let szene: Szene;
  const spiel = spielMitId(p.get('spiel'));
  if (p.has('muster')) {
    szene = new Muster(effekte, startwert);
  } else if (p.has('figur')) {
    szene = new FigurBogen(effekte, startwert);
  } else if (p.has('varianten')) {
    szene = new Varianten();
  } else if (p.has('autos')) {
    szene = new Autos();
  } else if (p.has('schrank')) {
    szene = new Schrank({ effekte, startwert, ablage, zurMap: () => geheZu(''), spielIds: SPIELE.map((s) => s.id) });
  } else if (spiel) {
    const auto = p.get('auto');
    szene = new Huelle(spiel, {
      effekte,
      startwert,
      ablage,
      zurMap: () => geheZu(''),
      autospiel: auto === 'demo' || auto === 'zufall' ? auto : null,
    });
  } else if (p.has('auswahl')) {
    szene = new Auswahl(SPIELE, (id) => geheZu(id === 'muster' ? '?muster' : `?spiel=${id}`));
  } else {
    szene = new Karte(SPIELE, {
      effekte,
      startwert,
      ablage,
      los: (id) => geheZu(id === 'schrank' ? '?schrank' : `?spiel=${id}`),
      alleFrei: p.get('frei') === 'alle',
      muenzen: zahlParam('muenzen'),
      xp: zahlParam('xp'),
    });
    // ?muenzen/?xp nur einmal anwenden (sonst setzt jedes Neuladen den Stand zurück)
    if (p.has('muenzen') || p.has('xp')) {
      p.delete('muenzen');
      p.delete('xp');
      const q = p.toString();
      history.replaceState(null, '', `${location.pathname}${q ? `?${q}` : ''}`);
    }
  }

  eingabeVerbinden(sammler, buehne.leinwand, () => buehne.abbildung, () => szene.fokusVerloren?.());

  const schritt = () => {
    if (sammler.pauseGedrueckt) {
      sammler.pauseGedrueckt = false;
      szene.pauseUmschalten?.();
    }
    if (sammler.stummGedrueckt) {
      sammler.stummGedrueckt = false;
      szene.stummUmschalten?.();
    }
    szene.schritt(sammler.lesen());
  };
  const zeichnen = () => {
    buehne.beginnen();
    szene.zeichnen(buehne.g);
    buehne.g.restore();
  };

  const fehler: string[] = [];
  window.addEventListener('error', (e) => fehler.push(String(e.message)));
  const mg = {
    bereit: true,
    dt: DT,
    /** n Schritte rechnen, dann einmal zeichnen */
    schritte(n: number) {
      for (let i = 0; i < n; i++) schritt();
      zeichnen();
    },
    /** Aktion für den nächsten Schritt drücken */
    drueck() {
      sammler.taste('Space', true);
      sammler.taste('Space', false);
    },
    info: () => szene.info?.() ?? null,
    fehler,
  };
  (window as unknown as { __mg: typeof mg }).__mg = mg;

  if (standbild) zeichnen();
  else starteSchleife(schritt, zeichnen);
}

void start();
