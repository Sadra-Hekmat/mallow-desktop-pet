"""Six-pose bound and five-pose soft landing for the locked Mallow design."""
import sys

sys.dont_write_bytecode = True
import neutral_front as art
from posture_motion import FRONT, LEFT, RIGHT, LEFT_HEAD, RIGHT_HEAD, begin, box, copy_pixels, copy_head, paw, shape, poly, seated


def running(right, step):
    source = RIGHT if right else LEFT
    head = RIGHT_HEAD if right else LEFT_HEAD
    # Contact, push, extension, suspended recovery, reach, contact.
    lift = (0, 0, 3, 5, 2, 0)[step]
    legs = (
        (10, 58, 42, 55),
        (18, 54, 43, 58),
        (8, 55, 45, 54),
        (18, 53, 29, 53),
        (9, 56, 35, 54),
        (12, 58, 32, 54),
    )
    fore, fy, hind, hy = legs[step]
    begin()
    tail_mask = box(47, 14, 62, 54) | box(40, 45, 48, 54)
    if right:
        tail_mask = {(63-x, y) for x, y in tail_mask}
    copy_pixels(source, tail_mask, dy=-lift)

    def reflect(points):
        return [(64-x if right else x, y) for x, y in points]

    def leg(top, foot, height, far=False):
        if right:
            top, foot = 64-top-7, 64-foot-7
        paw(top, 46-lift, foot, height, 7, far)

    leg(17, fore+4, min(fy-2, 53), True)
    leg(34, hind-4, min(hy-2, 53), True)
    body = shape(reflect([(15, 33-lift), (31, 33-lift), (40, 36-lift),
                          (46, 42-lift), (45, 49-lift), (39, 52-lift),
                          (16, 52-lift), (11, 48-lift), (12, 40-lift)]))
    for x, y in body:
        pixel = source[(y+lift)*64+x]
        if pixel[3] and pixel != art.color(art.PALETTE["ink"]):
            art.pixels[y*64+x] = pixel
    leg(15, fore, fy)
    leg(33, hind, hy)
    copy_head(source, head, dy=-min(lift,1), sway=(-1 if right else 1)*(step%2))
    return list(art.pixels)


def landing():
    begin()
    for y in range(64):
        for x in range(64):
            pixel = FRONT[y*64+x]
            if pixel[3]:
                art.pixels[(y-round(4*y/58))*64+x] = pixel
    airborne = list(art.pixels)
    return [airborne, list(FRONT), seated(4), seated(2), list(FRONT)]


def build_run():
    try:
        return {
            "run_left": [running(False, i) for i in range(6)],
            "run_right": [running(True, i) for i in range(6)],
            "land_soft": landing(),
        }
    finally:
        art.pixels[:] = FRONT
