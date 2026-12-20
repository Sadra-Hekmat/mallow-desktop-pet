"""Export side views, the approved three-cell atlas, and exact-scale proofs.

The accepted front drawing is imported unchanged. Side geometry uses one
shared silhouette with upper-left lighting drawn for each direction.
"""
import hashlib
from pathlib import Path
import json
import sys
sys.dont_write_bytecode = True
import neutral_front as art

ROOT = art.ROOT
BASELINE = 58
PIVOT = [32, 59]
FRONT_SHA = "563505c8eba300a52317dba25edde03a5574251262694e31b38f7b94c66cb635"


def side_pose(right):
    art.pixels[:] = [(0, 0, 0, 0)] * 4096

    def points(polygon):
        return [(64-x if right else x, y) for x, y in polygon]

    def shape(polygon, fill="fur", border="ink"):
        return art.silhouette(points(polygon), fill, border)

    def poly(name, polygon, clip=None):
        art.poly(name, points(polygon), clip)

    def rect(name, x, y, w, h):
        art.rect(name, 64-x-w if right else x, y, w, h)

    # Same tail curve and four orange bands as the approved front pose.
    tail = shape([(40, 47), (46, 47), (49, 45), (51, 42), (52, 37),
                  (51, 32), (51, 27), (53, 24), (57, 24), (59, 27),
                  (59, 33), (60, 38), (59, 44), (56, 49), (51, 53),
                  (44, 54), (40, 53)])
    for stripe in [
        [(49, 29), (60, 27), (60, 34), (50, 36)],
        [(51, 39), (60, 37), (61, 42), (52, 45)],
        [(47, 45), (51, 44), (56, 50), (51, 54)],
        [(39, 48), (44, 46), (46, 54), (40, 55)],
    ]:
        poly("stripe", stripe, tail)
    # Highlight on the world-left edge, even when facing right.
    poly("light", [(55, 35), (57, 35), (58, 38), (57, 39), (55, 38)] if right
         else [(52, 35), (54, 35), (55, 38), (54, 39), (52, 38)], tail)
    bud = shape([(51, 25), (50, 21), (52, 17), (56, 15), (59, 16),
                 (61, 19), (61, 23), (59, 27), (56, 29), (53, 28)], "bud")
    poly("bud_dark", [(50, 21), (53, 18), (54, 22), (54, 27), (51, 26)] if right
         else [(58, 16), (61, 19), (61, 24), (58, 27), (56, 27)], bud)
    poly("bud_light", [(56, 17), (59, 18), (59, 21), (57, 22), (56, 20)] if right
         else [(52, 21), (53, 18), (56, 17), (57, 18), (55, 22)], bud)
    sepals = shape([(50, 20), (53, 22), (54, 25), (56, 23), (58, 21), (59, 24),
                    (61, 22), (61, 25), (58, 29), (54, 30), (51, 28), (49, 25)],
                   "leaf", "leaf_dark")
    poly("leaf_light", [(58, 23), (60, 23), (59, 26), (57, 27), (56, 26)] if right
         else [(50, 22), (53, 24), (54, 27), (55, 28), (52, 27), (50, 25)], sepals)

    # Full, rounded side body and short overlapping hind/front paws.
    body = shape([(16, 33), (30, 32), (38, 35), (43, 40), (46, 46),
                  (46, 52), (43, 56), (39, 58), (17, 58), (12, 55),
                  (12, 49), (14, 42)])
    poly("shade", [(13, 49), (18, 53), (28, 54), (39, 54), (45, 50),
                   (47, 59), (11, 59)], body)
    poly("light", [(35, 36), (40, 38), (43, 42), (44, 46), (40, 44),
                   (36, 41), (32, 39)] if right
         else [(15, 41), (21, 37), (29, 38), (32, 42), (26, 43), (18, 46)], body)
    poly("stripe", [(32, 34), (37, 35), (39, 40), (38, 44),
                    (35, 40), (32, 38)], body)
    poly("stripe", [(40, 38), (44, 41), (45, 47), (43, 48), (40, 44)], body)
    hind = shape([(30, 50), (34, 47), (39, 47), (44, 50), (44, 55),
                  (41, 59), (31, 59), (28, 56), (28, 53)])
    poly("fur", [(30, 50), (33, 47), (39, 47), (41, 50), (39, 52), (31, 52)])
    poly("shade", [(28, 54), (33, 56), (41, 55), (45, 53), (44, 59), (28, 59)], hind)
    rect("dark", 33, 56, 1, 2)
    rect("dark", 36, 56, 1, 2)
    fore = shape([(15, 46), (22, 46), (25, 50), (24, 55), (22, 59),
                  (14, 59), (11, 57), (12, 54), (14, 51)])
    poly("fur", [(15, 45), (22, 45), (25, 49), (24, 51), (16, 51), (14, 49)])
    poly("shade", [(12, 54), (16, 56), (24, 55), (24, 59), (11, 59)], fore)
    rect("dark", 15, 56, 1, 2)
    rect("dark", 18, 56, 1, 2)
    # Small edge of the chest marking remains in view.
    poly("leaf_dark", [(15, 42), (17, 42), (18, 44), (20, 44), (21, 46),
                       (19, 47), (17, 46), (16, 48), (15, 47)])
    rect("leaf", 16, 43, 1, 2)
    rect("leaf", 18, 45, 2, 1)

    # Far ear sits slightly behind the nearer triangular ear.
    far = shape([(9, 24), (9, 15), (11, 11), (14, 12), (20, 18),
                 (21, 23), (17, 27)], "stripe")
    poly("ear", [(11, 14), (13, 14), (17, 19), (16, 22), (11, 22)], far)
    near = shape([(22, 21), (26, 15), (32, 10), (35, 12), (36, 17),
                  (35, 26), (29, 29), (23, 26)], "stripe")
    poly("ear", [(25, 21), (31, 14), (33, 13), (34, 16), (33, 24),
                 (30, 26)], near)
    poly("dark", [(31, 16), (33, 14), (34, 17), (33, 23), (31, 24)], near)

    # Profile muzzle projects slightly. The big round cheek stays soft.
    head = shape([(11, 20), (17, 17), (25, 16), (31, 18), (36, 22),
                  (39, 27), (40, 33), (37, 38), (33, 41), (23, 42),
                  (15, 40), (10, 37), (6, 34), (5, 30), (8, 27)])
    poly("shade", [(5, 33), (11, 35), (17, 38), (26, 40), (34, 37),
                   (40, 31), (42, 42), (5, 43)], head)
    poly("light", [(34, 20), (37, 24), (37, 29), (35, 27), (32, 22),
                   (26, 20)] if right
         else [(10, 25), (14, 21), (19, 19), (25, 18), (28, 19),
               (21, 21), (15, 22), (12, 26)], head)
    poly("stripe", [(27, 17), (31, 18), (33, 21), (31, 23), (29, 20)], head)
    poly("stripe", [(34, 20), (37, 23), (37, 25), (34, 24)], head)
    poly("eye", [(14, 26), (17, 26), (19, 28), (19, 32),
                 (17, 34), (14, 34), (12, 32), (12, 28)])
    rect("light", 16 if right else 13, 27, 2, 2)
    rect("dark", 14, 32, 3, 1)
    poly("blush", [(20, 32), (24, 32), (26, 34), (24, 36), (20, 36), (18, 34)])
    rect("ink", 5, 30, 3, 2)
    rect("dark", 7, 33, 2, 1)
    rect("ink", 9, 34, 3, 1)
    rect("dark", 6, 35, 4, 1)
    rect("dark", 7, 37, 4, 1)
    # Sprout same three clusters, shifted just slightly rearward.
    shape([(22, 17), (23, 13), (24, 9), (27, 8), (27, 12), (25, 18)],
          "leaf", "stem")
    for leaf in [
        [(23, 10), (20, 11), (17, 9), (17, 6), (19, 5), (22, 6), (25, 8), (25, 11)],
        [(23, 9), (21, 6), (22, 3), (24, 2), (27, 2), (29, 4), (29, 7), (26, 10)],
        [(26, 8), (29, 6), (32, 6), (34, 8), (34, 11), (31, 13), (28, 12), (25, 10)],
    ]:
        shape(leaf, "leaf", "leaf_dark")
    rect("leaf_light", 25 if right else 23, 3, 2, 2)
    rect("leaf_light", 30 if right else 19, 7, 2, 1)
    rect("leaf_light", 20 if right else 29, 8, 2, 1)
    return list(art.pixels)



def make_tray_icon():
    """A compact clover icon drawn on a 16px grid."""
    rows = [
        "................",
        "......ggg.......",
        ".....gLLLg......",
        "....gLLmmg......",
        ".....gmmg.......",
        "..ggg.gmg.ggg...",
        ".gLLLggmggLLLg..",
        ".gLmmmmmmmmLmg..",
        "..gmmmgmgmmmg...",
        "...ggggmgggg....",
        "......gmg.......",
        "......gmg.......",
        ".....gmg........",
        ".....gg.........",
        "................",
        "................",
    ]
    colors = {"g": "leaf_dark", "L": "leaf_light", "m": "leaf"}
    icon = [art.color(art.PALETTE[colors[ch]]) if ch != "." else (0, 0, 0, 0)
            for row in rows for ch in row]
    assert len(icon) == 16*16
    art.png(ROOT / "assets/desktop/tray.png", 16, 16, icon)


def main():
    front_path = ROOT / "assets/sprites/neutral-front-proposal.png"
    front = list(art.pixels)
    assert hashlib.sha256(front_path.read_bytes()).hexdigest() == FRONT_SHA
    # Compare source drawing against the approved PNG, without rewriting it.
    import tempfile
    with tempfile.TemporaryDirectory() as temp:
        path = Path(temp) / "front.png"
        art.png(path, 64, 64, front)
        assert path.read_bytes() == front_path.read_bytes()

    poses = [front, side_pose(False), side_pose(True)]
    names = ["front", "left", "right"]
    for name, pixels in zip(names, poses):
        opaque = [(i % 64, i // 64) for i, pixel in enumerate(pixels) if pixel[3]]
        assert max(y for x, y in opaque) == BASELINE
        assert all(0 < x < 63 and 0 < y < 63 for x, y in opaque)
        assert all(pixel[3] in [0, 255] for pixel in pixels)
        if name != "front":
            art.png(ROOT / f"assets/sprites/neutral-{name}.png", 64, 64, pixels)
    atlas = [pixel for y in range(64) for pose in poses for pixel in pose[y*64:(y+1)*64]]
    art.png(ROOT / "assets/atlases/master.png", 192, 64, atlas)
    manifest = {"version": 1, "image": "master.png", "cell": 64,
                "frames": [{"id": f"idle_stand_{name}", "x": i*64, "y": 0,
                            "pivot": PIVOT, "baseline": BASELINE}
                           for i, name in enumerate(names)]}
    (ROOT / "assets/atlases/master.json").write_text(json.dumps(manifest, indent=2)+"\n")

    # Three poses at actual desktop size on light and dark backgrounds.
    scale, margin = 3, 12
    size = scale*64
    w, h = 3*size+4*margin, 2*size+3*margin
    sheet = [art.color("#85847F")]*w*h
    for row, background in enumerate(["light", "dark"]):
        for column, pose in enumerate(poses):
            for y in range(size):
                for x in range(size):
                    sx, sy = x//scale, y//scale
                    pixel = pose[sy*64+sx]
                    sheet[(margin+row*(size+margin)+y)*w+margin+column*(size+margin)+x] = (
                        pixel if pixel[3] else art.background_sample(background,sx,sy))
    art.png(ROOT / "docs/evidence/phase-1-directional-3x.png",w,h,sheet)
    make_tray_icon()


if __name__ == "__main__":
    main()
