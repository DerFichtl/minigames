import type { MiniSpiel } from '../kern/spiel';
import { ausweichen } from './ausweichen';
import { fangmich } from './fangmich';
import { klickjagd } from './klickjagd';
import { merken } from './merken';
import { schnelltaste } from './schnelltaste';
import { springen } from './springen';
import { spurwechsel } from './spurwechsel';
import { stapeln } from './stapeln';
import { stopp } from './stopp';

/** Alle Spiele (Reihenfolge wie in ERHEBUNG.md). */
export const SPIELE: MiniSpiel[] = [stapeln, stopp, schnelltaste, fangmich, klickjagd, springen, ausweichen, spurwechsel, merken];

export function spielMitId(id: string | null): MiniSpiel | undefined {
  return SPIELE.find((s) => s.id === id);
}
