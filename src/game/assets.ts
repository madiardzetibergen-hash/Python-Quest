import type { LocationKey } from '../engine/types';

export type SpriteName =
  | 'hero-boy'
  | 'hero-girl'
  | 'wizard'
  | 'merchant'
  | 'dragon'
  | 'crystal'
  | 'coin'
  | 'chest'
  | 'book'
  | 'trophy'
  | 'portal'
  | 'lantern';

export interface SpriteFrameMeta {
  index: number;
  col: number;
  row: number;
  x: number;
  y: number;
  width: number;
  height: number;
}

export const SPRITE_ATLAS_PATH = 'art/04_characters_and_items.png';
export const LOCATION_ATLAS_PATH = 'art/03_locations_atlas.png';
export const WELCOME_BG_PATH = 'art/01_welcome_background.png';
export const WORLD_MAP_PATH = 'art/02_world_map.png';

export const SPRITE_FRAMES: Record<SpriteName, SpriteFrameMeta> = {
  'hero-boy': { index: 0, col: 0, row: 0, x: 0, y: 0, width: 362, height: 362 },
  'hero-girl': { index: 1, col: 1, row: 0, x: 362, y: 0, width: 362, height: 362 },
  wizard: { index: 2, col: 2, row: 0, x: 724, y: 0, width: 362, height: 362 },
  merchant: { index: 3, col: 3, row: 0, x: 1086, y: 0, width: 362, height: 362 },
  dragon: { index: 4, col: 0, row: 1, x: 0, y: 362, width: 362, height: 362 },
  crystal: { index: 5, col: 1, row: 1, x: 362, y: 362, width: 362, height: 362 },
  coin: { index: 6, col: 2, row: 1, x: 724, y: 362, width: 362, height: 362 },
  chest: { index: 7, col: 3, row: 1, x: 1086, y: 362, width: 362, height: 362 },
  book: { index: 8, col: 0, row: 2, x: 0, y: 724, width: 362, height: 362 },
  trophy: { index: 9, col: 1, row: 2, x: 362, y: 724, width: 362, height: 362 },
  portal: { index: 10, col: 2, row: 2, x: 724, y: 724, width: 362, height: 362 },
  lantern: { index: 11, col: 3, row: 2, x: 1086, y: 724, width: 362, height: 362 },
};

export const LOCATION_FRAMES: Record<LocationKey, SpriteFrameMeta> = {
  camp: { index: 0, col: 0, row: 0, x: 0, y: 0, width: 512, height: 512 },
  gate: { index: 1, col: 1, row: 0, x: 512, y: 0, width: 512, height: 512 },
  merchant: { index: 2, col: 2, row: 0, x: 1024, y: 0, width: 512, height: 512 },
  portals: { index: 3, col: 0, row: 1, x: 0, y: 512, width: 512, height: 512 },
  dragon: { index: 4, col: 1, row: 1, x: 512, y: 512, width: 512, height: 512 },
  victory: { index: 5, col: 2, row: 1, x: 1024, y: 512, width: 512, height: 512 },
};

export function assetUrl(relativePath: string): string {
  const base = import.meta.env.BASE_URL || '/';
  return `${base}${relativePath.replace(/^\/+/, '')}`;
}
