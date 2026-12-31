import type { MiniSpiel } from '../kern/spiel';
import { fangmich } from './fangmich';
import { klickjagd } from './klickjagd';
import { stapeln } from './stapeln';
import { schnelltaste } from './schnelltaste';
import { stopp } from './stopp';

/** Alle Spiele (Reihenfolge wie in ERHEBUNG.md). */
export const SPIELE: MiniSpiel[] = [stapeln, stopp, schnelltaste, fangmich, klickjagd];

export function spielMitId(id: string | null): MiniSpiel | undefined {
  return SPIELE.find((s) => s.id === id);
}
