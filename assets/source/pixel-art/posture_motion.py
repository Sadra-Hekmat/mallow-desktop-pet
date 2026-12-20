"""Hand-drawn seated, looking and walking poses on Mallow's 64px grid."""
import sys

sys.dont_write_bytecode = True
import neutral_front as art
from directional_master import side_pose

CLEAR = (0, 0, 0, 0)
FRONT = list(art.pixels)
LEFT = side_pose(False)
RIGHT = side_pose(True)
art.pixels[:] = FRONT


def begin():
    art.pixels[:] = [CLEAR] * 4096


def shape(points, fill="fur"):
    return art.silhouette(points, fill)


def poly(name, points, clip=None):
    art.poly(name, points, clip)


def rect(name, x, y, w, h):
    art.rect(name, x, y, w, h)


def copy_pixels(source, mask, dx=0, dy=0):
    for x, y in mask:
        pixel = source[y * 64 + x]
        if pixel[3]:
            art.pixels[(y + dy) * 64 + x + dx] = pixel


def box(x0, y0, x1, y1):
    return {(x, y) for x in range(x0, x1) for y in range(y0, y1)}


# Isolate the head from the original torso using the original drawn silhouette.
FRONT_HEAD = art.polygon_mask([
    (10, 20), (15, 17), (21, 16), (29, 16), (35, 18),
    (40, 21), (43, 25), (45, 30), (45, 34), (42, 38),
    (37, 40), (30, 42), (20, 42), (13, 39), (8, 36),
    (6, 32), (6, 28), (8, 24),
]) | box(4, 1, 48, 34) | box(4, 34, 8, 35) | box(42, 35, 46, 36)
LEFT_HEAD = art.polygon_mask([
    (11, 20), (17, 17), (25, 16), (31, 18), (36, 22),
    (39, 27), (40, 33), (37, 38), (33, 41), (23, 42),
    (15, 40), (10, 37), (6, 34), (5, 30), (8, 27),
]) | box(4, 1, 41, 32) | box(5, 33, 12, 38)
RIGHT_HEAD = {(63 - x, y) for x, y in LEFT_HEAD}


def copy_head(source, mask, dx=0, dy=0, sway=0):
    # The leaves flex at the stem; the face and ears retain their pixel detail.
    leaves = mask & box(15, 1, 49, 13)
    leaves = {point for point in leaves if source[point[1]*64+point[0]] in {
        art.color(art.PALETTE[name]) for name in ("leaf", "leaf_dark", "leaf_light", "stem")
    }}
    copy_pixels(source, mask - leaves, dx, dy)
    copy_pixels(source, leaves, dx + sway, dy)


def tail(sink, curl=0):
    # Lower the flower in successive poses and let the tail curl into the haunch.
    outline = shape([(39, 48), (46, 48), (50, 45), (52, 40 + sink//2),
                     (52-curl, 34+sink), (52-curl, 28+sink), (55-curl, 25+sink),
                     (59-curl, 26+sink), (60-curl, 31+sink), (60, 40+sink//2),
                     (58, 48), (53, 53), (46, 56), (39, 54)])
    poly("shade", [(45, 52), (53, 49), (57, 43), (57-curl, 29+sink),
                   (61, 29+sink), (61, 57), (42, 57)], outline)
    for stripe in [
        [(50, 30+sink), (61, 28+sink), (61, 34+sink), (51, 36+sink)],
        [(50, 41+sink//2), (60, 39+sink//2), (61, 44+sink//2), (51, 46+sink//2)],
        [(46, 47), (51, 45), (57, 51), (52, 55)],
        [(39, 48), (44, 47), (47, 56), (39, 56)],
    ]:
        poly("stripe", stripe, outline)
    poly("light", [(52, 36+sink), (54, 35+sink), (55, 39+sink), (53, 40+sink)], outline)
    # Original flower clusters stay together when the bud follows the tail.
    copy_pixels(FRONT, box(48, 14, 62, 30), -curl, sink+1)


def paw(top_x, top_y, foot_x, ground, width=8, far=False):
    """Draw one short bent leg. Foot is a discrete cluster with toe marks."""
    silhouette = shape([(top_x, top_y), (top_x+width, top_y),
                        (top_x+width+1, top_y+4), (foot_x+width, ground-4),
                        (foot_x+width+1, ground-1), (foot_x+width-1, ground+1),
                        (foot_x+1, ground+1), (foot_x-1, ground-1),
                        (foot_x, ground-4), (top_x-1, top_y+4)],
                       "shade" if far else "fur")
    if not far:
        poly("shade", [(foot_x-1, ground-3), (foot_x+3, ground-2),
                       (foot_x+width+1, ground-3), (foot_x+width+1, ground+1),
                       (foot_x-1, ground+1)], silhouette)
        poly("fur", [(top_x, top_y-1), (top_x+width, top_y-1),
                     (top_x+width, top_y+3), (top_x, top_y+3)])
    for x in (foot_x+2, foot_x+5):
        if (x, ground-2) in silhouette:
            rect("dark", x, ground-2, 1, 2)


def seated(stage, breath=0, sway=0):
    # Lower the hindquarters and bring the hind paw forward under the belly.
    begin()
    tail(stage+breath, stage//3)
    back = 39 - stage//2
    body = shape([(13, 34), (30, 33), (back, 36+stage//2),
                  (43, 42+stage), (45-stage//3, 49+stage//2),
                  (43-stage//3, 55), (40, 58), (16, 58),
                  (12, 55), (11, 50), (12, 40)])
    poly("shade", [(11, 39), (16, 40), (17, 48), (21, 53), (31, 54),
                   (37, 52), (46, 48), (46, 59), (10, 59)], body)
    poly("light", [(17, 41), (25, 39), (31, 42), (30, 48-breath),
                   (26, 51-breath), (19, 50), (16, 46)], body)
    poly("stripe", [(back-4, 35+stage//2), (back+1, 37+stage//2),
                    (40, 42+stage), (37, 45+stage), (36, 40+stage)], body)
    poly("stripe", [(41, 40+stage), (45, 43+stage), (44, 47+stage),
                    (40, 49+stage)], body)
    # Hind paw rotates outward and settles against the ground.
    hind = shape([(30, 51-stage//4), (36, 48+stage//3), (42, 50+stage//4),
                  (44-stage//3, 54), (42-stage//3, 58), (32-stage//3, 59),
                  (29-stage//3, 57), (29, 54)])
    poly("shade", [(28, 55), (35, 56), (44, 54), (44, 59), (28, 59)], hind)
    rect("dark", 33-stage//3, 56, 1, 2)
    rect("dark", 36-stage//3, 56, 1, 2)
    paw(13, 46, 11+stage//4, 58)
    paw(24, 46, 23-stage//4, 58)
    # Retain exact chest clover colors and pose.
    copy_pixels(FRONT, {p for p in box(19, 43, 28, 49)
                        if FRONT[p[1]*64+p[0]] in {art.color(art.PALETTE[n])
                                                  for n in ("leaf", "leaf_dark", "leaf_light")}})
    copy_head(FRONT, FRONT_HEAD, dy=min(stage//3, 2), sway=sway)
    return list(art.pixels)


def look(source, mask, offset):
    art.pixels[:] = FRONT
    # Remove the old face with exact mask; leave torso, tail and markings intact.
    for x, y in FRONT_HEAD:
        art.pixels[y*64+x] = CLEAR
    # Neck below the cheek is visible if the head turns far to either side.
    neck = art.polygon_mask([(13, 34), (30, 34), (38, 37), (40, 42),
                             (30, 44), (16, 43), (12, 40)])
    art.paint(neck, "fur")
    poly("shade", [(13, 40), (24, 42), (39, 39), (40, 44), (12, 44)], neck)
    copy_head(source, mask, dx=offset)
    return list(art.pixels)


def glance(direction):
    """The eyes lead a head turn, one pixel toward the point of interest."""
    art.pixels[:] = FRONT
    for x, y in ((15, 27), (31, 28)):
        eye = art.polygon_mask([(x+1, y), (x+4, y), (x+5, y+2),
                                (x+5, y+5), (x+4, y+7), (x+1, y+7),
                                (x, y+5), (x, y+2)])
        art.paint(eye, "fur")
        copy_pixels(FRONT, eye, dx=direction)
    return list(art.pixels)


def turn_quarter(right):
    """Head swings first, while the hindquarters and tail follow its pivot."""
    source = RIGHT if right else LEFT
    mask = RIGHT_HEAD if right else LEFT_HEAD
    art.pixels[:] = source
    for x, y in mask:
        art.pixels[y*64+x] = CLEAR
    # The front head overlaps the side shoulders; preserve their clover edge.
    copy_head(FRONT, FRONT_HEAD, dx=8 if right else -1)
    return list(art.pixels)


def walking(right, step):
    source = RIGHT if right else LEFT
    direction = -1 if right else 1
    head_mask = RIGHT_HEAD if right else LEFT_HEAD
    # Build the exposed shoulders and belly from the side master; keep the
    # original light clusters and all four tail stripes.
    begin()
    tail_mask = box(47, 14, 62, 54) | box(40, 45, 48, 54)
    if right:
        tail_mask = {(63-x, y) for x, y in tail_mask}
    bounce = (0, 0, -1, -1, 0, 0, -1, -1)[step]
    bud_lift = (0, 1, 1, 0, -1, 0, 1, 0)[step]
    copy_pixels(source, tail_mask & box(0, 30, 64, 64))
    copy_pixels(source, tail_mask & box(0, 14, 64, 30), dy=bud_lift)
    if bud_lift < 0:
        copy_pixels(source, tail_mask & box(0, 30, 64, 31), dy=-1)

    def reflect(points):
        return [(64-x if right else x, y) for x, y in points]

    def leg(top, foot, height, far=False):
        # Reflect each geometric leg, keeping the near paw lighter.
        if right:
            top, foot = 64-top-7, 64-foot-7
        paw(top, 47+bounce, foot, height, 7, far)

    # One diagonal pair plants while the other lifts and passes underneath.
    contacts = [(12, 58), (15, 58), (19, 58), (21, 56),
                (20, 54), (16, 53), (12, 55), (10, 57)]
    fore = contacts[step]
    hind = contacts[(step+4)%8]
    leg(17, hind[0]+3, hind[1], True)
    leg(34, fore[0]+21, fore[1], True)

    body = shape(reflect([(16, 33+bounce), (30, 32+bounce), (38, 35+bounce),
                          (43, 40+bounce), (46, 46+bounce), (45, 50+bounce),
                          (40, 53+bounce), (17, 53+bounce), (12, 50+bounce),
                          (12, 45+bounce)]))
    # Copy the master shoulder/belly pixels through the revised outline to
    # maintain directional highlights and stripe order without a flipped light.
    for x, y in body:
        original = source[(y-bounce)*64+x]
        if original[3] and original != art.color(art.PALETTE["ink"]):
            art.pixels[y*64+x] = original
    # Near diagonal pair steps out in front of the belly.
    leg(15, fore[0], fore[1])
    leg(33, hind[0]+19, hind[1])
    copy_head(source, head_mask, dy=bounce+1, sway=direction*((step//2)%2))
    # Keep one grounded paw in every pose, including passing frames.
    if not any(pixel[3] for pixel in art.pixels[58*64:59*64]):
        leg(33, hind[0]+19, 58)
    return list(art.pixels)


def build_posture_motion():
    try:
        sit = seated(6)
        transitions = [list(FRONT)] + [seated(i) for i in (1, 2, 4, 5)] + [sit]
        look_left = look(LEFT, LEFT_HEAD, 2)
        look_right = look(RIGHT, RIGHT_HEAD, -9)
        # A small head turn without a body turn leads the gaze and the full turn.
        return {
            "idle_sit": [sit, seated(6, 1, 1), seated(6, 1), seated(6, 0, -1)],
            "stand_to_sit": transitions,
            "sit_to_stand": list(reversed(transitions)),
            "idle_look_around": [list(FRONT), glance(-1), look_left, glance(-1),
                                 glance(1), look_right, glance(1), list(FRONT)],
            "walk_left": [walking(False, i) for i in range(8)],
            "walk_right": [walking(True, i) for i in range(8)],
            "turn_left": [list(RIGHT), turn_quarter(True), list(FRONT), turn_quarter(False), list(LEFT)],
            "turn_right": [list(LEFT), turn_quarter(False), list(FRONT), turn_quarter(True), list(RIGHT)],
        }
    finally:
        art.pixels[:] = FRONT
