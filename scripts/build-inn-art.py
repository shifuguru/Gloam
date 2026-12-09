#!/usr/bin/env python3
"""Build the common-room pixel tileset. No third-party libraries."""

import json
import struct
import zlib
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1] / "assets" / "inn"
TILE_W, TILE_H, WALL_H = 32, 16, 46
ORIGIN = (304, 112)
ROOM = 8
WIDTH, HEIGHT = 640, 400

OUTLINE = (42, 30, 24, 255)
WOOD = [(122, 84, 52), (138, 96, 60), (108, 74, 46), (146, 104, 66)]
WOOD_DARK = (78, 52, 34, 255)
PLASTER = (228, 214, 190, 255)
PLASTER_SHADE = (206, 190, 164, 255)
TIMBER = (92, 64, 44, 255)
TIMBER_DARK = (62, 42, 30, 255)
RUG = (138, 64, 72, 255)
RUG_DARK = (104, 46, 54, 255)
RUG_GOLD = (196, 154, 90, 255)
SKIN = (228, 185, 155, 255)
SKIN_SHADE = (196, 138, 106, 255)


class Img:
    def __init__(self, w, h):
        self.w, self.h = w, h
        self.px = bytearray(w * h * 4)

    def set(self, x, y, color):
        x, y = int(x), int(y)
        if not (0 <= x < self.w and 0 <= y < self.h):
            return
        i = (y * self.w + x) * 4
        r, g, b = color[:3]
        a = color[3] if len(color) > 3 else 255
        if a < 255 and self.px[i + 3]:
            t = a / 255
            self.px[i] = int(self.px[i] * (1 - t) + r * t)
            self.px[i + 1] = int(self.px[i + 1] * (1 - t) + g * t)
            self.px[i + 2] = int(self.px[i + 2] * (1 - t) + b * t)
            self.px[i + 3] = max(self.px[i + 3], a)
            return
        self.px[i:i + 4] = bytes((r, g, b, a))

    def save(self, path):
        raw = b"".join(b"\x00" + bytes(self.px[y * self.w * 4:(y + 1) * self.w * 4]) for y in range(self.h))

        def chunk(tag, data):
            return struct.pack(">I", len(data)) + tag + data + struct.pack(">I", zlib.crc32(tag + data) & 0xFFFFFFFF)

        png = b"\x89PNG\r\n\x1a\n"
        png += chunk(b"IHDR", struct.pack(">IIBBBBB", self.w, self.h, 8, 6, 0, 0, 0))
        png += chunk(b"IDAT", zlib.compress(raw, 9))
        png += chunk(b"IEND", b"")
        Path(path).write_bytes(png)


def project(x, y):
    return (ORIGIN[0] + (x - y) * TILE_W, ORIGIN[1] + (x + y) * TILE_H)


def shade(color, amount):
    return tuple(max(0, min(255, c + amount)) for c in color[:3]) + ((color[3] if len(color) > 3 else 255),)


def fill_polygon(img, pts, color, grain=0):
    ys = [p[1] for p in pts]
    for y in range(int(min(ys)), int(max(ys)) + 1):
        xs = []
        for i, (x1, y1) in enumerate(pts):
            x2, y2 = pts[(i + 1) % len(pts)]
            if y1 == y2:
                if int(y1) == y:
                    xs.extend((x1, x2))
                continue
            if (y1 <= y <= y2) or (y2 <= y <= y1):
                xs.append(x1 + (y - y1) * (x2 - x1) / (y2 - y1))
        if len(xs) < 2:
            continue
        left, right = int(min(xs)), int(max(xs))
        for x in range(left, right + 1):
            col = color
            if grain and (x * 3 + y * 5) % grain == 0:
                col = shade(color, -14)
            img.set(x, y, col)


def diamond(cx, cy):
    return [(cx, cy - TILE_H), (cx + TILE_W, cy), (cx, cy + TILE_H), (cx - TILE_W, cy)]


def paint_floor(img, x, y):
    cx, cy = project(x, y)
    rug = 2 <= x <= 5 and 2 <= y <= 4
    front = y == ROOM - 1
    for dy in range(-TILE_H, TILE_H + 1):
        span = TILE_W * (TILE_H - abs(dy)) // TILE_H
        for dx in range(-span, span + 1):
            if rug:
                edge = abs(dy) > TILE_H - 3 or abs(dx) > span - 4
                col = RUG_GOLD if edge else RUG
                if not edge and (dx // 4 + dy // 3) % 2 == 0:
                    col = RUG_DARK
            else:
                along = dx - dy
                plank = (along // 8 + x) % 4
                col = WOOD[plank]
                if along % 8 == 0:
                    col = WOOD_DARK
                elif (dx + dy) % 17 == 0:
                    col = shade(col, -22)
                elif (dx * 3 + dy + x) % 19 == 0:
                    col = shade(col, 16)
                if front and dy > TILE_H - 4:
                    col = shade(col, -28)
            if abs(dy) >= TILE_H - 1 or abs(dx) >= span - 1:
                col = shade(col, -30)
            img.set(cx + dx, cy + dy, col)


def paint_wall(img, pts, window=False):
    fill_polygon(img, pts, PLASTER, grain=11)
    ys = [p[1] for p in pts]
    top = min(ys)
    for i in range(len(pts)):
        x1, y1 = pts[i]
        x2, y2 = pts[(i + 1) % len(pts)]
        if abs(y1 - top) < 2 and abs(y2 - top) < 2:
            continue
    # timber band near the top and a baseboard along the bottom edge
    for y in range(int(min(ys)), int(max(ys)) + 1):
        xs = []
        for i, (x1, y1) in enumerate(pts):
            x2, y2 = pts[(i + 1) % len(pts)]
            if y1 == y2:
                continue
            if (y1 <= y <= y2) or (y2 <= y <= y1):
                xs.append(x1 + (y - y1) * (x2 - x1) / (y2 - y1))
        if len(xs) < 2:
            continue
        left, right = int(min(xs)), int(max(xs))
        if y < top + 7:
            for x in range(left, right + 1):
                img.set(x, y, TIMBER if y > top + 1 else TIMBER_DARK)
        if y > max(ys) - 5:
            for x in range(left, right + 1):
                img.set(x, y, TIMBER_DARK)
        if (y - int(top)) % 16 == 9:
            img.set(left + 3, y, TIMBER)
            img.set(left + 4, y, TIMBER)
    if window:
        # inset opening on the north-wall face
        cx = sum(p[0] for p in pts) / 4
        cy = sum(p[1] for p in pts) / 4 - 4
        glass = [(cx - 14, cy - 14), (cx + 16, cy - 2), (cx + 16, cy + 14), (cx - 14, cy + 2)]
        fill_polygon(img, glass, (186, 214, 206, 255))
        for i, a in enumerate(glass):
            b = glass[(i + 1) % 4]
            steps = int(max(abs(b[0] - a[0]), abs(b[1] - a[1]))) + 1
            for s in range(steps):
                t = s / max(1, steps - 1)
                img.set(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, TIMBER_DARK)
        img.set(cx, cy - 2, (244, 248, 244, 255))
        img.set(cx + 1, cy + 2, (244, 248, 244, 255))
        return {"x": cx, "y": cy}


def rect(img, x, y, w, h, color):
    for yy in range(h):
        for xx in range(w):
            img.set(x + xx, y + yy, color)


def disc(img, cx, cy, rx, ry, color, outline=True):
    for y in range(-ry - 1, ry + 2):
        for x in range(-rx - 1, rx + 2):
            if ry == 0:
                continue
            n = (x / max(1, rx)) ** 2 + (y / max(1, ry)) ** 2
            if outline and n <= 1.25:
                img.set(cx + x, cy + y, OUTLINE)
            if n <= 1:
                img.set(cx + x, cy + y, color)


def save(img, name):
    img.save(ROOT / name)
    return name


def make_bed(blanket, pillow):
    img = Img(88, 64)
    disc(img, 44, 56, 28, 6, (40, 28, 20, 70), outline=False)
    fill_polygon(img, [(28, 16), (48, 8), (52, 34), (30, 40)], (74, 50, 34, 255))
    fill_polygon(img, [(30, 18), (44, 12), (46, 30), (32, 34)], (108, 76, 50, 255))
    fill_polygon(img, [(44, 24), (74, 38), (44, 52), (14, 38)], (214, 196, 168, 255))
    fill_polygon(img, [(44, 34), (68, 44), (44, 54), (20, 44)], blanket)
    fill_polygon(img, [(44, 38), (58, 44), (44, 50), (30, 44)], shade(blanket, 28))
    fill_polygon(img, [(26, 22), (44, 16), (48, 28), (28, 34)], pillow)
    img.set(34, 22, shade(pillow, -24))
    rect(img, 16, 36, 5, 16, (62, 42, 30, 255))
    rect(img, 66, 40, 5, 12, (62, 42, 30, 255))
    rect(img, 24, 14, 4, 18, (92, 64, 44, 255))
    return img


def make_cupboard():
    img = Img(48, 84)
    disc(img, 24, 78, 16, 5, (40, 28, 20, 90), outline=False)
    rect(img, 8, 18, 32, 58, (74, 52, 36, 255))
    rect(img, 6, 16, 36, 6, (62, 42, 30, 255))
    rect(img, 10, 24, 13, 46, (96, 70, 46, 255))
    rect(img, 25, 24, 13, 46, (88, 64, 42, 255))
    rect(img, 12, 28, 9, 12, (214, 186, 130, 255))
    rect(img, 27, 28, 9, 12, (214, 186, 130, 255))
    for i, col in enumerate(((176, 64, 58), (78, 140, 96), (212, 176, 72), (86, 124, 168), (150, 86, 120))):
        rect(img, 11 + (i % 5) * 6, 8 + (i // 5) * 6, 4, 7, col + (255,))
        img.set(12 + (i % 5) * 6, 8, (244, 236, 214, 255))
    img.set(21, 46, (212, 176, 84, 255))
    img.set(27, 46, (212, 176, 84, 255))
    return img


def make_barrel():
    img = Img(40, 46)
    disc(img, 20, 40, 12, 4, (40, 28, 20, 80), outline=False)
    disc(img, 20, 24, 12, 16, (122, 78, 44, 255))
    disc(img, 20, 12, 10, 5, (150, 104, 62, 255))
    for y in (18, 28):
        for x in range(10, 31):
            if ((x - 20) / 12) ** 2 + ((y - 24) / 16) ** 2 <= 1:
                img.set(x, y, (58, 42, 32, 255))
                img.set(x, y + 1, (58, 42, 32, 255))
    img.set(16, 14, (228, 206, 160, 255))
    return img


def make_hearth(frame):
    img = Img(64, 78)
    disc(img, 32, 72, 22, 6, (30, 24, 20, 90), outline=False)
    rect(img, 8, 20, 48, 46, (124, 118, 108, 255))
    rect(img, 6, 16, 52, 8, (86, 80, 74, 255))
    for y in (28, 40, 52):
        for x in range(8, 56):
            img.set(x, y, (72, 68, 62, 255))
            if x % 9 == 0:
                img.set(x, y - 4, (168, 162, 150, 255))
    rect(img, 18, 34, 28, 28, (36, 30, 28, 255))
    fill_polygon(img, [(32, 38 + frame), (42, 54), (32, 60), (22, 54)], (220, 108, 40, 255))
    fill_polygon(img, [(32, 46 + frame), (37, 56), (32, 58), (27, 56)], (255, 214, 120, 255))
    img.set(32, 52, (255, 246, 220, 255))
    rect(img, 30, 8, 4, 8, (48, 40, 36, 255))
    disc(img, 32, 8, 6, 6, (240, 197, 106, 255))
    img.set(31, 7, (255, 246, 220, 255))
    return img


def make_table():
    img = Img(52, 36)
    disc(img, 26, 30, 16, 5, (40, 28, 20, 70), outline=False)
    fill_polygon(img, [(26, 14), (44, 22), (26, 30), (8, 22)], (116, 78, 48, 255))
    fill_polygon(img, [(26, 16), (40, 22), (26, 28), (12, 22)], (150, 108, 68, 255))
    rect(img, 24, 8, 4, 8, (232, 210, 160, 255))
    img.set(25, 7, (255, 236, 170, 255))
    img.set(26, 6, (255, 180, 70, 255))
    return img


def make_plant():
    img = Img(36, 44)
    disc(img, 18, 38, 8, 4, (62, 44, 32, 255))
    rect(img, 14, 28, 8, 10, (92, 64, 44, 255))
    disc(img, 12, 20, 7, 6, (78, 122, 78, 255))
    disc(img, 22, 16, 8, 7, (96, 140, 86, 255))
    disc(img, 16, 12, 6, 5, (124, 158, 96, 255))
    img.set(15, 11, (210, 226, 170, 255))
    return img


def make_shutter():
    img = Img(52, 42)
    fill_polygon(img, [(1, 12), (46, 1), (51, 28), (6, 39)], (42, 30, 22, 255))
    fill_polygon(img, [(6, 14), (42, 6), (46, 26), (10, 34)], (138, 92, 52, 255))
    for x in (14, 24, 34):
        fill_polygon(img, [(x, 8), (x + 3, 7), (x + 7, 30), (x + 4, 31)], (78, 50, 30, 255))
    img.set(18, 16, (244, 220, 160, 255))
    img.set(30, 14, (244, 220, 160, 255))
    img.set(40, 18, (244, 220, 160, 255))
    return img


def make_glass():
    img = Img(36, 36)
    fill_polygon(img, [(4, 14), (30, 6), (32, 24), (6, 32)], (255, 255, 255, 220))
    img.set(16, 14, (255, 255, 255, 255))
    img.set(20, 18, (255, 255, 255, 255))
    return img


def person(step, coat, hair, apron=False, gown=False, lantern=False, bun=False):
    img = Img(36, 52)
    disc(img, 18, 48, 10, 3, (30, 22, 18, 80), outline=False)
    left = 9 if step else 7
    right = 7 if step else 9
    rect(img, 12, 36, 5, left, (48, 36, 28, 255))
    rect(img, 19, 36, 5, right, (48, 36, 28, 255))
    rect(img, 12, 36 + left - 2, 5, 3, (36, 28, 22, 255))
    rect(img, 19, 36 + right - 2, 5, 3, (36, 28, 22, 255))
    if gown:
        fill_polygon(img, [(11, 24), (25, 24), (28, 42), (8, 42)], coat)
        img.set(12, 26, shade(coat, 28))
    else:
        rect(img, 10, 24, 16, 16, coat)
        rect(img, 10, 24, 16, 2, TIMBER_DARK)
    if apron:
        rect(img, 13, 26, 10, 13, (244, 234, 214, 255))
        img.set(15, 28, (212, 176, 96, 255))
    disc(img, 18, 16, 7, 7, SKIN)
    if bun:
        disc(img, 18, 8, 6, 4, hair)
        disc(img, 24, 12, 3, 3, hair)
    else:
        rect(img, 11, 8, 14, 7, hair)
        disc(img, 18, 10, 7, 4, hair, outline=False)
    img.set(15, 16, (42, 30, 24, 255))
    img.set(21, 16, (42, 30, 24, 255))
    img.set(16, 15, (255, 248, 236, 255))
    img.set(22, 15, (255, 248, 236, 255))
    img.set(18, 19, SKIN_SHADE)
    if lantern:
        disc(img, 29, 32, 4, 4, (240, 197, 106, 255))
        img.set(29, 31, (255, 244, 214, 255))
        rect(img, 28, 27, 2, 3, TIMBER_DARK)
    if step:
        img.set(14, 25, shade(coat, 20))
    return img


def paint_fog(img, cx, cy, rx, ry, color):
    for y in range(cy - ry, cy + ry + 1):
        for x in range(cx - rx, cx + rx + 1):
            nx = (x - cx) / max(1, rx)
            ny = (y - cy) / max(1, ry)
            if nx * nx + ny * ny < 1:
                img.set(x, y, color)


def paint_world(img):
    """Headland, sea fret, and a stone pad. Not a flat green field."""
    for y in range(HEIGHT):
        for x in range(WIDTH):
            n = (x * 17 + y * 43) & 15
            patch = ((x // 10) * 3 + (y // 8) * 5) & 7
            sea = y > 328 or (y > 292 and abs(x - 304) > 196)
            if y < 86:
                col = (58, 78, 86) if n > 6 else (44, 62, 72)
            elif sea:
                col = (14, 36, 44) if n > 5 else (20, 46, 52)
                if (y // 3 + x // 9) % 5 == 0:
                    col = (36, 68, 70)
            else:
                earth = [(46, 58, 40), (58, 62, 42), (38, 48, 34), (62, 56, 44), (34, 44, 32)]
                col = earth[patch % len(earth)]
                if n == 0:
                    col = (78, 72, 60)
                elif n == 1:
                    col = (28, 40, 30)
            img.set(x, y, col + (255,))
    # cliff lip where the grass drops to the sea
    for x in range(WIDTH):
        lip = 312 + ((x * 5) % 9) - 4
        for y in range(lip, lip + 8):
            img.set(x, y, (72, 66, 58, 255) if y < lip + 2 else (42, 40, 38, 255))
    for band_y, rx in ((24, 90), (52, 140), (300, 160), (348, 200), (376, 120)):
        paint_fog(img, 80, band_y, rx, 10, (186, 198, 192, 55))
        paint_fog(img, 420, band_y + 8, rx + 40, 12, (198, 208, 202, 48))
    for trunk, top in ((22, 128), (54, 104), (92, 142), (546, 116), (582, 96), (614, 134)):
        rect(img, trunk, top, 4, 30, (48, 36, 26, 255))
        fill_polygon(img, [(trunk + 2, top - 40), (trunk - 14, top + 2), (trunk + 18, top + 2)], (22, 40, 30, 255))
        fill_polygon(img, [(trunk + 2, top - 20), (trunk - 18, top + 16), (trunk + 22, top + 16)], (16, 32, 26, 255))
    for rx, ry in ((16, 248), (78, 292), (552, 236), (608, 286), (36, 352), (590, 340)):
        disc(img, rx, ry, 11, 6, (58, 54, 48, 255))
        disc(img, rx - 3, ry - 2, 6, 3, (96, 90, 78, 255), outline=False)
    for post in range(8, 70, 14):
        rect(img, post, 188, 3, 16, (62, 46, 32, 255))
        rect(img, post, 192, 14, 2, (78, 58, 40, 255))
    # warm lantern on the right yard, outside the walls
    rect(img, 598, 168, 3, 22, (54, 40, 28, 255))
    disc(img, 599, 164, 4, 4, (240, 197, 106, 255))
    img.set(598, 163, (255, 244, 210, 255))
    cx, cy, hw, hh = 304, 226, 276, 142
    for y in range(cy - hh, cy + hh + 1):
        span = hw * (hh - abs(y - cy)) // hh
        edge = abs(y - cy) > hh - 7
        for x in range(cx - span, cx + span + 1):
            rim = edge or abs(x - cx) > span - 8
            col = (92, 82, 68) if rim else (68, 60, 50)
            if (x // 4 + y // 3) % 5 == 0:
                col = (110, 100, 84) if rim else (82, 74, 62)
            img.set(x, y, col + (255,))
    fill_polygon(img, [(304, 358), (340, 376), (304, 394), (268, 376)], (84, 74, 60, 255))
    fill_polygon(img, [(304, 346), (324, 356), (304, 366), (284, 356)], (108, 96, 78, 255))


def paint_eaves(img):
    shingle = (78, 52, 36, 255)
    dark = (48, 32, 24, 255)
    for y in range(ROOM):
        p = project(0, y)
        a = (p[0] - TILE_W, p[1] - WALL_H)
        b = (p[0], p[1] - TILE_H - WALL_H)
        fill_polygon(img, [a, b, (b[0] - 2, b[1] - 16), (a[0] - 2, a[1] - 16)], shingle)
        fill_polygon(img, [a, (a[0], a[1] - 3), (b[0], b[1] - 3), b], dark)
    for x in range(ROOM):
        p = project(x, 0)
        a = (p[0], p[1] - TILE_H - WALL_H)
        b = (p[0] + TILE_W, p[1] - WALL_H)
        fill_polygon(img, [a, b, (b[0] + 2, b[1] - 16), (a[0] + 2, a[1] - 16)], shingle)
        fill_polygon(img, [a, (a[0], a[1] - 3), (b[0], b[1] - 3), b], dark)


def paint_chimney(img):
    rect(img, 286, 8, 18, 42, (96, 90, 82, 255))
    rect(img, 284, 6, 22, 6, (58, 52, 46, 255))
    for i, (sx, sy) in enumerate(((294, 2), (300, -4), (306, -10))):
        disc(img, sx, sy, 4 + i, 3, (196, 204, 200, 120), outline=False)


def build():
    ROOT.mkdir(parents=True, exist_ok=True)
    room = Img(WIDTH, HEIGHT)
    disc = None
    paint_world(room)
    paint_eaves(room)
    for x in range(ROOM):
        for y in range(ROOM):
            paint_floor(room, x, y)
    window = None
    for y in range(ROOM):
        p = project(0, y)
        pts = [
            (p[0] - TILE_W, p[1]),
            (p[0], p[1] - TILE_H),
            (p[0], p[1] - TILE_H - WALL_H),
            (p[0] - TILE_W, p[1] - WALL_H),
        ]
        paint_wall(room, pts)
    for x in range(ROOM):
        p = project(x, 0)
        pts = [
            (p[0], p[1] - TILE_H),
            (p[0] + TILE_W, p[1]),
            (p[0] + TILE_W, p[1] - WALL_H),
            (p[0], p[1] - TILE_H - WALL_H),
        ]
        found = paint_wall(room, pts, window=(x == 3))
        if found:
            window = found
    corner = project(0, 0)
    rect(room, corner[0] - 4, corner[1] - TILE_H - WALL_H, 8, WALL_H + 6, TIMBER_DARK)
    paint_chimney(room)
    for tile_x, colors in (
        (1, ((176, 64, 58), (78, 140, 96), (212, 176, 72))),
        (6, ((150, 86, 120), (86, 124, 168), (214, 186, 130))),
    ):
        cx, cy = project(tile_x, 0)
        sx, sy = cx + 14, cy - 30
        fill_polygon(room, [(sx - 12, sy), (sx + 14, sy + 7), (sx + 14, sy + 10), (sx - 12, sy + 3)], TIMBER)
        for i, col in enumerate(colors):
            rect(room, sx - 8 + i * 8, sy - 9, 4, 8, col + (255,))
            room.set(sx - 7 + i * 8, sy - 9, (244, 236, 214, 255))
    save(room, "room.png")

    specs = {
        "bed-mabel": (make_bed((214, 142, 146, 255), (248, 240, 228, 255)), 1, 1, 44, 56),
        "bed-finn": (make_bed((132, 156, 184, 255), (248, 240, 228, 255)), 5, 1, 44, 56),
        "bed-elowen": (make_bed((150, 176, 142, 255), (248, 240, 228, 255)), 5, 5, 44, 56),
        "cupboard": (make_cupboard(), 6, 6, 24, 78),
        "barrel": (make_barrel(), 0, 6, 20, 40),
        "table": (make_table(), 3, 3, 26, 30),
        "plant": (make_plant(), 6, 2, 18, 40),
    }
    for name, (image, x, y, ax, ay) in list(specs.items()):
        save(image, f"{name}.png")
        specs[name] = {"x": x, "y": y, "ax": ax, "ay": ay, "w": image.w, "h": image.h}
    for frame in (0, 1):
        save(make_hearth(frame), f"hearth-{frame}.png")
    save(make_shutter(), "shutter.png")
    save(make_glass(), "glass.png")
    people = {
        "player": dict(coat=(44, 74, 64, 255), hair=(58, 42, 34, 255), apron=True, lantern=True),
        "fern": dict(coat=(104, 138, 96, 255), hair=(92, 64, 40, 255)),
        "moss": dict(coat=(184, 140, 96, 255), hair=(62, 42, 32, 255)),
        "pip": dict(coat=(142, 156, 184, 255), hair=(212, 186, 140, 255)),
        "mabel": dict(coat=(214, 160, 164, 255), hair=(168, 164, 158, 255), gown=True, bun=True),
        "finn": dict(coat=(150, 170, 196, 255), hair=(92, 64, 44, 255), gown=True),
        "elowen": dict(coat=(168, 186, 154, 255), hair=(48, 40, 36, 255), gown=True),
    }
    for name, style in people.items():
        for step in (0, 1):
            save(person(step, **style), f"{name}-{step}.png")
    layout = {
        "width": WIDTH,
        "height": HEIGHT,
        "tileW": TILE_W,
        "tileH": TILE_H,
        "origin": {"x": ORIGIN[0], "y": ORIGIN[1]},
        "window": window,
        "furniture": specs,
        "hearth": {"x": 1, "y": 5, "ax": 32, "ay": 72, "w": 64, "h": 78},
    }
    (ROOT / "layout.json").write_text(json.dumps(layout, indent=2))
    print(f"wrote tileset to {ROOT}")
    print("window", window)


if __name__ == "__main__":
    build()
