"""Draw the sleep cycle on the same grounded 64px grid as the approved poses."""
import math
import sys

sys.dont_write_bytecode = True
import neutral_front as art
from posture_motion import FRONT, FRONT_HEAD, begin, box, copy_pixels, paw, poly, rect, seated, shape

CLEAR = (0, 0, 0, 0)


def closed_face(offset=0, mouth=0, alert=False):
    """Replace only the eyes and mouth, preserving the cheek highlights."""
    for x, y in ((15, 27 + offset), (31, 28 + offset)):
        rect("fur", x, y, 5, 7)
        if alert:
            rect("eye", x+1, y-1, 3, 8)
            rect("light", x+1, y, 1, 2)
        else:
            rect("eye", x, y+3, 1, 1)
            rect("eye", x+1, y+4, 3, 1)
            rect("eye", x+4, y+3, 1, 1)
    if mouth:
        y = 35 + offset
        rect("fur", 22, y, 7, 2)
        poly("eye", [(22, y-1), (28, y-1), (29, y+1),
                     (28, y+mouth), (26, y+mouth+1), (24, y+mouth+1),
                     (22, y+2)])
        if mouth > 2:
            rect("bud", 24, y+mouth-1, 3, 1)


def sleepy_face(mouth):
    art.pixels[:] = seated(6)
    closed_face(2, mouth)
    return list(art.pixels)


def between(start, end, amount):
    return [(round(x+(u-x)*amount), round(y+(v-y)*amount))
            for (x, y), (u, v) in zip(start, end)]


def posed_head(stage, amount, alert=False):
    """Lower and tilt the intact head about its cheek, without resizing it."""
    art.pixels[:] = FRONT
    closed_face(alert=alert)
    source = list(art.pixels)
    art.pixels[:] = stage
    angle = math.radians(-13*amount)
    c, s = math.cos(angle), math.sin(angle)
    cx, cy = 25-2*amount, 35+13*amount
    for y in range(1, 59):
        for x in range(1, 63):
            ox = round(25+(x-cx)*c+(y-cy)*s)
            oy = round(33-(x-cx)*s+(y-cy)*c)
            if (ox, oy) in FRONT_HEAD:
                p = source[oy*64+ox]
                if p[3]:
                    art.pixels[y*64+x] = p


def curled(amount, breath=0, alert=False):
    """Lower the shoulder, roll the haunch forward and gather the tail."""
    begin()
    start = [(13, 35), (25, 34), (36, 36), (43, 42), (44, 49),
             (43, 54), (39, 58), (17, 58), (12, 55), (11, 48)]
    end = [(15, 40), (29, 33-breath), (41, 28-breath), (50, 31-breath),
           (55, 39-breath), (55, 49), (49, 56), (21, 58), (12, 55), (11, 48)]
    back = shape(between(start, end, amount))
    poly("shade", between(
        [(12, 40), (18, 45), (24, 53), (36, 53), (48, 48), (48, 59), (10, 59)],
        [(12, 44), (19, 51), (32, 54), (45, 50), (57, 42), (57, 59), (10, 59)],
        amount), back)
    poly("light", between(
        [(17, 40), (25, 38), (31, 42), (29, 48), (20, 50), (16, 46)],
        [(31, 39-breath), (36, 32-breath), (45, 31-breath),
         (49, 36-breath), (46, 45), (34, 45)], amount), back)
    for a, b in [
        ([(32, 35), (37, 36), (39, 40), (36, 44), (34, 41)],
         [(36, 29-breath), (41, 28-breath), (44, 34-breath), (43, 41), (40, 36)]),
        ([(40, 40), (45, 42), (45, 46), (41, 49), (39, 48)],
         [(46, 31-breath), (51, 34-breath), (53, 39), (51, 45), (48, 40)]),
    ]:
        poly("stripe", between(a, b, amount), back)

    paw(13, round(46+6*amount), 12, 58)
    paw(round(25+3*amount), round(46+7*amount), 24, 58)

    # A thick curved tail sweeps around the flank. Interpolating a spine
    # rather than its outline keeps the bend rounded throughout the tuck.
    spine = between([(39, 51), (49, 50), (55, 45), (56, 38), (55, 32)],
                    [(52, 43), (54, 49), (51, 53), (46, 54), (41, 52)], amount)
    samples = []
    for index, ((x, y), (u, v)) in enumerate(zip(spine, spine[1:])):
        for step in range(12):
            t = step/12
            samples.append((x+(u-x)*t, y+(v-y)*t, index+t))
    samples.append((*spine[-1], 4))
    coverage = {}
    for y in range(1, 59):
        for x in range(1, 63):
            distance, along = min(((x-u)**2+(y-v)**2, a) for u, v, a in samples)
            if distance <= 4.5**2:
                coverage[(x, y)] = along
    art.paint(set(coverage), "ink")
    inside = {point for point in coverage if all(
        (point[0]+dx, point[1]+dy) in coverage
        for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)))}
    art.paint(inside, "fur")
    for x, y in inside:
        along = coverage[(x, y)]
        if any(abs(along-band) < 0.3 for band in (0.25, 1.55, 2.85)):
            art.paint({(x, y)}, "stripe")
        elif y >= 54 or (x >= 56 and amount < 0.5):
            art.paint({(x, y)}, "shade")
    # The bud travels toward the front of the curl as the tail rotates.
    bx, by = spine[-1]
    rotation = math.radians(-90*amount)
    c, s = math.cos(rotation), math.sin(rotation)
    bud = {}
    for y in range(1, 59):
        for x in range(1, 63):
            ox = round(55+(x-bx)*c+(y-by)*s)
            oy = round(27-(x-bx)*s+(y-by)*c)
            if 48 <= ox < 62 and 14 <= oy < 30:
                p = FRONT[oy*64+ox]
                if p[3]:
                    bud[(x, y)] = p
    if amount < 0.75:
        for (x, y), pixel in bud.items():
            art.pixels[y*64+x] = pixel

    # A glimpse of the chest marking remains until it nestles under the cheek.
    greens = {art.color(art.PALETTE[n]) for n in ("leaf", "leaf_dark", "leaf_light")}
    copy_pixels(FRONT, {p for p in box(19, 43, 28, 49)
                        if FRONT[p[1]*64+p[0]] in greens}, dy=round(amount*7))
    posed_head(list(art.pixels), amount, alert)
    if amount >= 0.75:
        for (x, y), pixel in bud.items():
            art.pixels[y*64+x] = pixel
    return list(art.pixels)


def build_sleep():
    try:
        seat = seated(6)
        closed = sleepy_face(0)
        first_curl = curled(0.90)
        rest = curled(1)
        return {
            "sleepy_yawn": [seat, closed, sleepy_face(3), sleepy_face(5),
                            sleepy_face(2), closed, seat],
            "sleep_prepare": [seat, closed, curled(0.16), curled(0.38),
                              curled(0.56), curled(0.74), first_curl],
            "sleep_curl": [first_curl, curled(0.96, 1), rest],
            "sleep_breathe": [rest, curled(1, 1), curled(1, 2), curled(1, 1)],
            "wake_gentle": [rest, curled(0.94), curled(0.75), curled(0.48),
                            curled(0.21), closed, seat],
            "wake_startled": [rest, curled(0.88, alert=True),
                              curled(0.48, alert=True), curled(0.12, alert=True), seat],
        }
    finally:
        art.pixels[:] = FRONT
