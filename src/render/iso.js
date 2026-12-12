// Shared projection for Gloam's three-quarter top-down world.
//
// The camera sits high above a medieval headland: ground tiles are wide
// diamonds, vertical faces are foreshortened, and the whole world lives on a
// canvas larger than the viewport so the camera can follow the keeper.
//
// Tile coordinates match inn-sim: the playable interior is x,y in [0, 7].
// Screen y grows downward; +x is down-right, +y is down-left.

export const TILE_HW = 40;
export const TILE_HH = 26;
export const Z_SCALE = 1.35;
export const ORIGIN = { x: 840, y: 520 };
export const VIEW_W = 1280;
export const VIEW_H = 760;
export const WORLD_W = 1680;
export const WORLD_H = 1280;
export const FLOOR_Z = 12;
export const ROOM = 8;

export function project(x, y, z = 0) {
  return {
    x: ORIGIN.x + (x - y) * TILE_HW,
    y: ORIGIN.y + (x + y) * TILE_HH - z * Z_SCALE,
  };
}

export function unproject(sx, sy, z = 0) {
  const a = (sx - ORIGIN.x) / TILE_HW;
  const b = (sy - ORIGIN.y + z * Z_SCALE) / TILE_HH;
  return { x: (a + b) / 2, y: (b - a) / 2 };
}
