// Isometric layout shared by the baker and the live scene.
// Tile coordinates match inn-sim: playable interior is x,y in [0, 7].
// Screen y grows downward; +x is down-right, +y is down-left.

export const TILE_HW = 32;
export const TILE_HH = 16;
export const ORIGIN = { x: 520, y: 236 };
export const VIEW_W = 1040;
export const VIEW_H = 720;
export const FLOOR_Z = 10;
// Integer zoom keeps pixels sharp. At 2× the view is about four tiles each side of the player.
export const CAMERA_ZOOM = 2;
export const ROOM = 8;

export function project(x, y, z = 0) {
  return {
    x: ORIGIN.x + (x - y) * TILE_HW,
    y: ORIGIN.y + (x + y) * TILE_HH - z,
  };
}

export function unproject(sx, sy, z = 0) {
  const a = (sx - ORIGIN.x) / TILE_HW;
  const b = (sy - ORIGIN.y + z) / TILE_HH;
  return { x: (a + b) / 2, y: (b - a) / 2 };
}
