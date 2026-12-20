"""Reproduce the hand-drawn 64px Mallow proposal and its exact-scale proofs.

Coordinates are on the sprite grid. Each shape is filled with flat colors;
there is no resampling, anti-aliasing, or background removal.
Run with Python 3 from any directory.
"""
from pathlib import Path
import struct
import zlib

ROOT = Path(__file__).resolve().parents[3]
SIZE = 64
PALETTE = {
    "ink": "#533523", "dark": "#89523A", "fur": "#F3D7A6",
    "light": "#FFF0CF", "shade": "#D9AE7B", "stripe": "#C7764E",
    "ear": "#E98E78", "blush": "#F2A17F", "leaf_dark": "#55752F",
    "leaf": "#7FA43F", "leaf_light": "#AACB55", "stem": "#6F6030",
    "bud_dark": "#B85C58", "bud": "#E37C72", "bud_light": "#F3A08A",
    "eye": "#39251C",
}


def color(hex_value):
    return tuple(bytes.fromhex(hex_value.lstrip("#"))) + (255,)


pixels = [(0, 0, 0, 0)] * (SIZE * SIZE)


def polygon_mask(points):
    result = set()
    for y in range(min(y for x, y in points), max(y for x, y in points) + 1):
        for x in range(min(x for x, y in points), max(x for x, y in points) + 1):
            inside = False
            for (ax, ay), (bx, by) in zip(points, points[1:] + points[:1]):
                if (ay > y + 0.5) != (by > y + 0.5):
                    crossing = ax + (y + 0.5 - ay) * (bx - ax) / (by - ay)
                    if x + 0.5 < crossing:
                        inside = not inside
            if inside:
                result.add((x, y))
    return result


def paint(mask, name, clip=None):
    if clip is not None:
        mask = mask & clip
    for x, y in mask:
        assert 0 <= x < SIZE and 0 <= y < SIZE
        pixels[y * SIZE + x] = color(PALETTE[name])


def poly(name, points, clip=None):
    paint(polygon_mask(points), name, clip)


def rect(name, x, y, w, h):
    paint({(a, b) for a in range(x, x + w) for b in range(y, y + h)}, name)


def silhouette(points, fill="fur", border="ink"):
    mask = polygon_mask(points)
    paint(mask, border)
    inner = {(x, y) for x, y in mask
             if all((x + dx, y + dy) in mask for dx, dy in
                    [(0, -1), (0, 1), (-1, 0), (1, 0)])}
    paint(inner, fill)
    return inner


# Tail curves away from the back and rises beside the body.
tail = silhouette([
    (40, 47), (46, 47), (49, 45), (51, 42), (52, 37),
    (51, 32), (51, 27), (53, 24), (57, 24), (59, 27),
    (59, 33), (60, 38), (59, 44), (56, 49), (51, 53),
    (44, 54), (40, 53),
])
poly("shade", [(45, 50), (51, 49), (55, 45), (57, 39),
               (56, 31), (57, 25), (61, 25), (61, 55), (42, 55)], tail)
for stripe in [
    [(49, 29), (60, 27), (60, 34), (50, 36)],
    [(51, 39), (60, 37), (61, 42), (52, 45)],
    [(47, 45), (51, 44), (56, 50), (51, 54)],
    [(39, 48), (44, 46), (46, 54), (40, 55)],
]:
    poly("stripe", stripe, tail)
poly("light", [(52, 35), (54, 35), (55, 38), (54, 40), (52, 39)], tail)

# Flower bud and green sepals.
bud = silhouette([
    (51, 25), (50, 21), (52, 17), (56, 15), (59, 16),
    (61, 19), (61, 23), (59, 27), (56, 29), (53, 28),
], "bud")
poly("bud_dark", [(58, 16), (61, 19), (61, 24), (58, 27), (56, 27),
                  (57, 21)], bud)
poly("bud_light", [(52, 21), (53, 18), (56, 17), (57, 18), (55, 22)], bud)
sepals = silhouette([
    (50, 20), (53, 22), (54, 25), (56, 23), (58, 21), (59, 24),
    (61, 22), (61, 25), (58, 29), (54, 30), (51, 28), (49, 25),
], "leaf", "leaf_dark")
poly("leaf_light", [(50, 22), (53, 24), (54, 27), (55, 28),
                    (52, 27), (50, 25)], sepals)
poly("leaf_dark", [(58, 24), (60, 23), (60, 26), (57, 29), (55, 29)], sepals)

# Rounded torso and back haunch, viewed slightly from the side.
body = silhouette([
    (13, 34), (31, 33), (38, 35), (42, 39), (45, 44),
    (46, 51), (44, 55), (41, 57), (16, 57), (12, 55),
    (11, 51), (12, 45), (11, 40),
])
poly("shade", [(11, 39), (16, 38), (17, 47), (19, 51), (24, 53),
               (31, 53), (36, 55), (42, 53), (46, 48), (48, 57),
               (10, 59)], body)
poly("light", [(17, 41), (25, 39), (31, 42), (30, 48), (26, 51),
               (19, 50), (16, 46)], body)
poly("stripe", [(35, 35), (40, 36), (40, 40), (37, 44),
                (36, 44), (36, 40), (34, 39)], body)
poly("stripe", [(41, 39), (45, 42), (44, 45), (41, 48), (39, 48),
                (40, 44)], body)

# Front paws blend into the torso, with a tucked rear paw on the right.
hind = silhouette([(34, 50), (40, 49), (44, 51), (44, 55),
                   (42, 58), (34, 58), (32, 56), (32, 53)])
poly("shade", [(32, 55), (36, 56), (44, 54), (44, 59), (32, 59)], hind)
poly("fur", [(34, 50), (36, 49), (40, 49), (42, 51), (41, 52), (35, 53)])
rect("dark", 36, 55, 1, 2)
rect("dark", 39, 55, 1, 2)

left_paw = silhouette([(13, 46), (18, 46), (21, 49), (20, 54),
                       (21, 56), (19, 59), (12, 59), (10, 57), (10, 54),
                       (12, 51)])
poly("shade", [(11, 53), (14, 56), (20, 55), (20, 59), (10, 59)], left_paw)
poly("fur", [(13, 45), (18, 45), (21, 48), (20, 51), (17, 51), (13, 50)])
rect("dark", 13, 56, 1, 2)
rect("dark", 16, 56, 1, 2)

right_paw = silhouette([(24, 46), (29, 46), (32, 49), (32, 54),
                        (31, 57), (29, 59), (23, 59), (21, 57),
                        (22, 53), (23, 50)])
poly("shade", [(22, 54), (25, 56), (31, 55), (31, 59), (21, 59)], right_paw)
poly("fur", [(24, 45), (29, 45), (32, 48), (31, 51), (24, 51), (23, 50)])
rect("dark", 24, 56, 1, 2)
rect("dark", 27, 56, 1, 2)
rect("light", 24, 52, 2, 1)

# The upper chest carries a small flat clover marking.
# Three rounded lobes and a short stem on the chest.
rect("leaf_dark", 23, 45, 1, 4)
poly("leaf_dark", [(22, 43), (24, 43), (25, 45), (24, 46), (22, 46), (21, 44)])
poly("leaf_dark", [(20, 45), (22, 45), (23, 46), (22, 48), (20, 48), (19, 47)])
poly("leaf_dark", [(24, 45), (27, 45), (28, 47), (27, 48), (25, 48), (24, 47)])
rect("leaf", 22, 43, 2, 2)
rect("leaf", 20, 45, 2, 2)
rect("leaf", 25, 45, 2, 2)
rect("leaf_light", 22, 43, 1, 1)
rect("leaf_light", 20, 45, 1, 1)
rect("leaf_light", 25, 45, 1, 1)

# Two cat ears, outlined with warm brown and pink interiors.
left_ear = silhouette([(8, 24), (8, 15), (10, 10), (13, 11),
                       (17, 14), (22, 21), (20, 26), (10, 27)], "stripe")
poly("ear", [(10, 23), (10, 14), (12, 12), (16, 16), (19, 22),
             (17, 24)], left_ear)
poly("dark", [(11, 16), (13, 18), (14, 22), (12, 24),
              (10, 24), (10, 18)], left_ear)
right_ear = silhouette([(30, 21), (36, 15), (42, 12), (44, 12),
                        (45, 17), (44, 26), (39, 29), (32, 26)], "stripe")
poly("ear", [(34, 21), (38, 16), (42, 14), (43, 16), (42, 24),
             (39, 26)], right_ear)
poly("dark", [(41, 16), (43, 15), (43, 23), (41, 25), (39, 23)], right_ear)

# Soft head, cheeks and chin. Outline is continuous at the silhouette.
head = silhouette([
    (10, 20), (15, 17), (21, 16), (29, 16), (35, 18),
    (40, 21), (43, 25), (45, 30), (45, 34), (42, 38),
    (37, 40), (30, 42), (20, 42), (13, 39), (8, 36),
    (6, 32), (6, 28), (8, 24),
])
poly("shade", [(5, 33), (10, 34), (14, 37), (23, 40), (33, 39),
               (40, 36), (43, 32), (45, 26), (47, 41),
               (6, 43)], head)
poly("light", [(10, 27), (13, 22), (18, 19), (24, 18), (29, 19),
               (24, 21), (17, 22), (14, 26)], head)
poly("light", [(9, 29), (12, 28), (13, 29), (12, 31), (9, 31)], head)
# Soft orange tabby accents on the forehead and side.
poly("stripe", [(30, 17), (34, 17), (36, 20), (35, 22), (33, 20)], head)
poly("stripe", [(38, 20), (41, 22), (41, 25), (39, 24)], head)
poly("stripe", [(8, 22), (11, 20), (12, 21), (10, 25), (8, 25)], head)

# Readable rounded oval eyes with one small catchlight each.
for x, y in [(15, 27), (31, 28)]:
    poly("eye", [(x+1, y), (x+4, y), (x+5, y+2), (x+5, y+5),
                 (x+4, y+7), (x+1, y+7), (x, y+5), (x, y+2)])
    rect("light", x+1, y+1, 2, 2)
    rect("dark", x+2, y+6, 2, 1)
poly("blush", [(9, 32), (13, 32), (15, 34), (13, 36), (10, 36),
               (8, 34)], head)
poly("blush", [(36, 33), (40, 33), (42, 35), (40, 37), (36, 37),
               (35, 35)], head)
# Tiny nose and omega-shaped relaxed smile.
rect("dark", 24, 33, 3, 1)
rect("ink", 25, 34, 1, 2)
rect("ink", 22, 35, 1, 1)
rect("ink", 23, 36, 2, 1)
rect("ink", 26, 36, 2, 1)
rect("ink", 28, 35, 1, 1)
# Short whiskers on both sides.
rect("dark", 4, 30, 5, 1)
rect("dark", 4, 34, 4, 1)
rect("dark", 42, 31, 5, 1)
rect("dark", 42, 35, 4, 1)

# Three distinct leaf clusters on a short, tilted sprout.
silhouette([(23, 17), (24, 13), (25, 9), (28, 8), (28, 12),
            (26, 18)], "leaf", "stem")
for leaf in [
    [(24, 10), (21, 11), (18, 9), (18, 6), (20, 5), (23, 6),
     (26, 8), (26, 11)],
    [(24, 9), (22, 6), (23, 3), (25, 2), (28, 2), (30, 4),
     (30, 7), (27, 10)],
    [(27, 8), (30, 6), (33, 6), (35, 8), (35, 11), (32, 13),
     (29, 12), (26, 10)],
]:
    silhouette(leaf, "leaf", "leaf_dark")
poly("leaf_light", [(23, 5), (25, 3), (27, 3), (28, 4), (27, 7), (25, 7)])
rect("leaf_light", 20, 7, 2, 1)
rect("leaf_light", 30, 8, 2, 1)
rect("leaf_dark", 26, 9, 1, 1)


def png(path, width, height, rgba):
    def chunk(name, data):
        return struct.pack(">I", len(data)) + name + data + struct.pack(
            ">I", zlib.crc32(name + data) & 0xFFFFFFFF)
    rows = bytearray()
    for y in range(height):
        rows.append(0)
        rows.extend(v for pixel in rgba[y * width:(y + 1) * width] for v in pixel)
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(b"\x89PNG\r\n\x1a\n" + chunk(
        b"IHDR", struct.pack(">IIBBBBB", width, height, 8, 6, 0, 0, 0)
    ) + chunk(b"IDAT", zlib.compress(rows, 9)) + chunk(b"IEND", b""))


def background_sample(style, x, y):
    if style == "checker":
        return color("#D5D1C9" if ((x // 8) + (y // 8)) % 2 else "#F4F1EB")
    return color("#FCF8F0" if style == "light" else "#252B32")


def proof(scale):
    # Three exact-size cells in the order checkerboard, light, dark.
    cell = SIZE * scale
    margin = 12
    width, height = 3 * cell + 4 * margin, cell + 2 * margin
    sheet = [color("#85847F")] * (width * height)
    for index, style in enumerate(["checker", "light", "dark"]):
        left = margin + index * (cell + margin)
        for y in range(cell):
            for x in range(cell):
                sx, sy = x // scale, y // scale
                foreground = pixels[sy * SIZE + sx]
                sheet[(y + margin) * width + left + x] = (
                    foreground if foreground[3] else background_sample(style, sx, sy)
                )
    return width, height, sheet


def main():
    sprite = ROOT / "assets/sprites/neutral-front-proposal.png"
    png(sprite, SIZE, SIZE, pixels)
    for scale in [1, 3, 6]:
        png(ROOT / f"docs/evidence/phase-1-neutral-front-{scale}x.png", *proof(scale))
    opaque = [(i % SIZE, i // SIZE) for i, pixel in enumerate(pixels) if pixel[3]]
    assert all(pixel[3] in [0, 255] for pixel in pixels)
    assert all(0 < x < 63 and 0 < y < 63 for x, y in opaque)
    left, top = min(x for x, y in opaque), min(y for x, y in opaque)
    right, baseline = max(x for x, y in opaque), max(y for x, y in opaque)
    print(f"64x64 RGBA, opaque bounds: ({left}, {top}) to ({right}, {baseline})")
    print(f"{len(set(pixels)) - 1} opaque colors. All edges transparent. Binary alpha.")


if __name__ == "__main__":
    main()
