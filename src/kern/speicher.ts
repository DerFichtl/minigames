import { type Aussehen, lesbar, STANDARD_AUSSEHEN } from './figur';

/** Speicherstand im Browser (Konzept Abschnitt 8), Schlüssel minigames.v1, mit Version und Umbau-Funktion. */
export const SCHLUESSEL = 'minigames.v1';
/**
 * Version 2 (31.12.2026): dazu `map.ort` = Ort der Figur auf der Map.
 * Version 3 (31.12.2026): dazu `figur` = angezogenes Aussehen und gekaufte Teile/Farben (Schrank).
 */
export const VERSION = 3;
/** Die ersten zwei Spiele sind von Anfang an offen. */
export const START_FREI = ['stapeln', 'stopp'];

export interface SpielStand {
  best: number;
  sterne: number;
  runden: number;
}

/** Schrank: was die Figur trägt und was gekauft ist (Kennungen wie „kopf:kappe“, „auge:visier“, „hose:hose“, „farbe:violett“) */
export interface FigurStand {
  angezogen: Aussehen;
  gekauft: string[];
}

export interface Stand {
  version: 3;
  muenzen: number;
  xp: number;
  frei: string[];
  spiele: Record<string, SpielStand>;
  einstellungen: { ton: boolean };
  /** Map: an welchem Ort (Spiel-id) die Figur steht; null = am ersten */
  map: { ort: string | null };
  figur: FigurStand;
}

export function neuerStand(): Stand {
  return {
    version: 3,
    muenzen: 0,
    xp: 0,
    frei: [...START_FREI],
    spiele: {},
    einstellungen: { ton: true },
    map: { ort: null },
    figur: { angezogen: { ...STANDARD_AUSSEHEN }, gekauft: [] },
  };
}

const zahl = (v: unknown, ersatz = 0): number =>
  typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.floor(v) : ersatz;

/**
 * Bringt jeden gelesenen Stand (auch alte Versionen oder kaputte Daten) in die aktuelle Form.
 * Neue Versionen bekommen hier je einen Schritt `if (version === n) { …; version = n + 1 }`.
 */
export function umbauen(roh: unknown): Stand {
  if (!roh || typeof roh !== 'object') return neuerStand();
  const r = roh as Record<string, unknown>;
  const version = zahl(r.version, 0);
  // Version 0 = Stand ohne Versionsnummer (gab es nie öffentlich, aber kaputte/teilweise Daten landen hier)
  if (version > VERSION) return neuerStand(); // aus der Zukunft: nicht raten
  const s = neuerStand();
  s.muenzen = zahl(r.muenzen);
  s.xp = zahl(r.xp);
  if (Array.isArray(r.frei)) {
    s.frei = [...new Set([...START_FREI, ...r.frei.filter((x): x is string => typeof x === 'string')])];
  }
  if (r.spiele && typeof r.spiele === 'object') {
    for (const [id, v] of Object.entries(r.spiele as Record<string, unknown>)) {
      if (!v || typeof v !== 'object') continue;
      const e = v as Record<string, unknown>;
      s.spiele[id] = { best: zahl(e.best), sterne: Math.min(3, zahl(e.sterne)), runden: zahl(e.runden) };
    }
  }
  const ein = r.einstellungen as Record<string, unknown> | undefined;
  if (ein && typeof ein.ton === 'boolean') s.einstellungen.ton = ein.ton;
  // Version 1 → 2: Map-Ort kam dazu (fehlt in v1, bleibt dann null)
  const map = r.map as Record<string, unknown> | undefined;
  if (version >= 2 && map && typeof map.ort === 'string') s.map.ort = map.ort;
  // Version 2 → 3: Schrank kam dazu (fehlt in v2: Standard-Aussehen, nichts gekauft); Aussehen immer lesbar machen
  const figur = r.figur as Record<string, unknown> | undefined;
  if (version >= 3 && figur && typeof figur === 'object') {
    if (figur.angezogen && typeof figur.angezogen === 'object') s.figur.angezogen = lesbar(figur.angezogen as Partial<Aussehen>);
    if (Array.isArray(figur.gekauft)) s.figur.gekauft = [...new Set(figur.gekauft.filter((x): x is string => typeof x === 'string'))];
  }
  return s;
}

export interface Ablage {
  getItem(k: string): string | null;
  setItem(k: string, v: string): void;
}

export function laden(ablage: Ablage | null): Stand {
  if (!ablage) return neuerStand();
  try {
    const t = ablage.getItem(SCHLUESSEL);
    return t ? umbauen(JSON.parse(t)) : neuerStand();
  } catch {
    return neuerStand();
  }
}

export function speichern(ablage: Ablage | null, s: Stand): void {
  try {
    ablage?.setItem(SCHLUESSEL, JSON.stringify(s));
  } catch {
    /* voller oder gesperrter Speicher: Spiel läuft trotzdem weiter */
  }
}

// ——— Rechnungen ———

/** Sterne aus Punkten und den drei Schwellen des Spiels (0–3). */
export function sterneFuer(punkte: number, schwellen: readonly [number, number, number]): number {
  return schwellen.filter((s) => punkte >= s).length;
}

/** Level-Schwellen: 0, 30, 80, 150, 250, 400, 600, danach je Stufe 50 mehr Abstand (850, 1150, 1500 …). */
export function levelSchwelle(level: number): number {
  const fest = [0, 30, 80, 150, 250, 400, 600];
  if (level <= 1) return 0;
  if (level - 1 < fest.length) return fest[level - 1];
  let schwelle = fest[fest.length - 1];
  let abstand = 200;
  for (let l = fest.length + 1; l <= level; l++) {
    abstand += 50;
    schwelle += abstand;
  }
  return schwelle;
}

export function levelAus(xp: number): number {
  let l = 1;
  while (xp >= levelSchwelle(l + 1)) l++;
  return l;
}

/** Fortschritt im aktuellen Level, 0–1 (für den Level-Balken). */
export function levelFortschritt(xp: number): number {
  const l = levelAus(xp);
  const a = levelSchwelle(l);
  const b = levelSchwelle(l + 1);
  return (xp - a) / (b - a);
}

export interface Abrechnung {
  stand: Stand;
  punkte: number;
  sterne: number;
  /** Münzen der Runde gesamt = sternMuenzen + gesammelt */
  muenzen: number;
  /** für Sterne (inkl. +5 beim ersten Mal 3 Sterne) */
  sternMuenzen: number;
  /** in der Spielwelt eingesammelt */
  gesammelt: number;
  xp: number;
  /** Bestwert übertroffen; nie bei der allerersten Runde eines Spiels */
  neuerBest: boolean;
  bestVorher: number;
  levelVorher: number;
  levelNachher: number;
}

/**
 * Rechnet eine Runde ab (Konzept 8): Münzen = Sterne, beim ersten Erreichen von 3 Sternen +5 extra,
 * dazu die in der Runde eingesammelten Münzen; XP = 5 + 5 × Sterne.
 * Gibt einen neuen Stand zurück (der alte bleibt unverändert).
 */
export function rundeAbrechnen(
  alt: Stand,
  spielId: string,
  punkte: number,
  schwellen: readonly [number, number, number],
  gesammelt = 0,
): Abrechnung {
  const stand: Stand = structuredClone(alt);
  const sterne = sterneFuer(punkte, schwellen);
  const vorher = stand.spiele[spielId] ?? { best: 0, sterne: 0, runden: 0 };
  const ersteDrei = sterne === 3 && vorher.sterne < 3;
  const sternMuenzen = sterne + (ersteDrei ? 5 : 0);
  const eingesammelt = Math.max(0, Math.floor(gesammelt));
  const muenzen = sternMuenzen + eingesammelt;
  const xp = 5 + 5 * sterne;
  const levelVorher = levelAus(stand.xp);
  stand.muenzen += muenzen;
  stand.xp += xp;
  stand.spiele[spielId] = {
    best: Math.max(vorher.best, punkte),
    sterne: Math.max(vorher.sterne, sterne),
    runden: vorher.runden + 1,
  };
  return {
    stand,
    punkte,
    sterne,
    muenzen,
    sternMuenzen,
    gesammelt: eingesammelt,
    xp,
    neuerBest: vorher.runden > 0 && punkte > vorher.best,
    bestVorher: vorher.best,
    levelVorher,
    levelNachher: levelAus(stand.xp),
  };
}

export interface Preis {
  id: string;
  /** Münzen */
  preis: number;
  minLevel: number;
}

export type Freischaltbar = 'offen' | 'ja' | 'zuWenigMuenzen' | 'levelZuNiedrig';

export function freischaltbar(s: Stand, p: Preis): Freischaltbar {
  if (s.frei.includes(p.id)) return 'offen';
  if (levelAus(s.xp) < p.minLevel) return 'levelZuNiedrig';
  if (s.muenzen < p.preis) return 'zuWenigMuenzen';
  return 'ja';
}

/** Schaltet frei, wenn möglich; sonst null. */
export function freischalten(alt: Stand, p: Preis): Stand | null {
  if (freischaltbar(alt, p) !== 'ja') return null;
  const s: Stand = structuredClone(alt);
  s.muenzen -= p.preis;
  s.frei.push(p.id);
  return s;
}
