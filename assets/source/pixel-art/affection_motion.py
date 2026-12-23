"""Hand-drawn affection and click reaction poses on the Mallow pixel grid."""
import neutral_front as art
from idle_motion import blink, clover_sway, ear_twitch, tail_flick
from posture_motion import FRONT, CLEAR, glance, walking
from cursor_motion import reshape


def face(source, expression):
    art.pixels[:] = source
    for x, y in ((15, 27), (31, 28)):
        art.rect("fur", x, y, 5, 7)
        if expression == "startled":
            art.rect("eye", x, y, 5, 7)
            art.rect("light", x+1, y+1, 2, 2)
        elif expression == "annoyed":
            art.rect("eye", x, y+3, 5, 3)
            art.rect("ink", x, y+2, 5, 1)
            art.rect("light", x+1, y+4, 1, 1)
        else:
            art.rect("ink", x, y+4, 1, 1)
            art.rect("ink", x+1, y+3, 3, 1)
            art.rect("ink", x+4, y+4, 1, 1)
    if expression in ("kiss", "happy"):
        art.rect("blush", 10, 33, 5, 3)
        art.rect("blush", 36, 34, 5, 3)
        art.rect("ear", 11, 34, 3, 1)
        art.rect("ear", 37, 35, 3, 1)
        art.rect("fur", 22, 35, 7, 3)
        if expression == "kiss":
            art.rect("bud_dark", 25, 35, 2, 3)
            art.rect("bud", 24, 36, 2, 1)
        else:
            art.rect("ink", 22, 35, 1, 1)
            art.rect("ink", 23, 36, 5, 1)
            art.rect("ink", 28, 35, 1, 1)
    elif expression == "annoyed":
        art.rect("fur", 22, 35, 7, 3)
        art.rect("ink", 23, 36, 5, 1)
    else:
        art.rect("fur", 22, 35, 7, 3)
        art.rect("ink", 24, 35, 3, 4)
        art.rect("bud_dark", 25, 36, 1, 2)
    return list(art.pixels)


def annoyed(offset, lowered):
    art.pixels[:] = tail_flick(offset)
    if lowered:
        # Flatten the outer ear while retaining the cheek and sprout overlap.
        ear = ear_twitch("left", True)
        tail = tail_flick(offset)
        art.pixels[:] = tail
        for y in range(10, 24):
            for x in range(5, 16):
                art.pixels[y*64+x] = ear[y*64+x]
    return face(art.pixels[:], "annoyed")


def heart(sway, size):
    art.pixels[:] = face(clover_sway(sway), "kiss")
    # Heart tip touches the puckered mouth. Keep all effect pixels attached.
    if size:
        x, y = 26, 34
        pattern = (" ## ## ", "#######", "#######", " ##### ", "  ###  ", "   #   ")
        if size == 1:
            pattern = (" # # ", "#####", " ### ", "  #  ")
        for row, line in enumerate(pattern):
            for col, value in enumerate(line):
                if value == "#":
                    art.rect("bud_dark", x+col, y+row, 1, 1)
                    if 0 < row < len(pattern)-2 and 0 < col < len(line)-1:
                        art.rect("bud", x+col, y+row, 1, 1)
        art.rect("bud_light", x+1, y+1, 1, 1)
    return list(art.pixels)


def startled(sink):
    return reshape(face(FRONT, "startled"), sink=sink)


def build_affection():
    try:
        front = list(FRONT)
        happy = lambda sway: face(clover_sway(sway), "happy")
        pucker = lambda sway: face(clover_sway(sway), "kiss")
        return {
            "click_notice": [front, blink(False), blink(True), glance(-1), front],
            "click_happy": [blink(False), happy(-1), happy(1), happy(2),
                            face(tail_flick(-2), "happy"), happy(-1), blink(False), front],
            "click_annoyed_01": [blink(False), annoyed(-1, True), annoyed(-2, True),
                                 annoyed(-1, True), annoyed(0, True), annoyed(-2, False),
                                 blink(False), front],
            "emotion_startled": [front, startled(3), startled(1), startled(0),
                                 startled(0), startled(3), blink(False), front],
            "kiss_notice": [front, glance(1), happy(-1), happy(1), front],
            "kiss_trot_left": [walking(False, i) for i in range(8)],
            "kiss_trot_right": [walking(True, i) for i in range(8)],
            "kiss_prepare": [front, blink(False), happy(-1), pucker(-1), pucker(1), pucker(0)],
            "kiss": [pucker(-1), heart(-1, 1), heart(0, 2), heart(1, 2),
                     heart(2, 2), heart(1, 1), pucker(0), happy(-1)],
            "kiss_recover": [happy(-1), happy(1), happy(2), happy(0), blink(False), front],
        }
    finally:
        art.pixels[:] = FRONT
