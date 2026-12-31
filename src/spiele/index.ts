import type { MiniSpiel } from '../kern/spiel';
import { fangmich } from './fangmich';
import { stapeln } from './stapeln';
import { stopp } from './stopp';

/** Alle Spiele (Reihenfolge wie in ERHEBUNG.md). */
export const SPIELE: MiniSpiel[] = [stapeln, stopp, fangmich];

export function spielMitId(id: string | null): MiniSpiel | undefined {
  return SPIELE.find((s) => s.id === id);
}
