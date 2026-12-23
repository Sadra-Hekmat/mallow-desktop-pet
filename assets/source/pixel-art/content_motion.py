"""Small handheld reminder and fact props on the approved Mallow pose."""
import neutral_front as art
from idle_motion import FRONT, blink, clover_sway, tail_flick
from affection_motion import face
from cursor_motion import reshape


def card(source, kind, height):
    art.pixels[:] = source
    # Hold the paper across the chest, with the original paws planted below.
    x, y = 12, 39 + height
    art.rect("ink", x, y, 29, 14)
    art.rect("light", x+1, y+1, 27, 12)
    art.rect("shade", x+1, y+12, 27, 1)
    if kind == "reminder":
        # A tiny checklist, with a coral square and two ink rules.
        art.rect("bud_dark", x+5, y+3, 5, 5)
        art.rect("light", x+6, y+4, 3, 3)
        art.rect("dark", x+13, y+4, 11, 1)
        art.rect("dark", x+13, y+7, 8, 1)
    else:
        # A green information symbol and short printed lines.
        art.rect("leaf_dark", x+5, y+3, 7, 8)
        art.rect("leaf", x+6, y+4, 5, 6)
        art.rect("light", x+8, y+4, 1, 1)
        art.rect("light", x+8, y+6, 1, 3)
        art.rect("dark", x+15, y+4, 9, 1)
        art.rect("dark", x+15, y+7, 7, 1)
    # Forepaws overlap the paper edges.
    for paw_x in (10, 36):
        art.rect("ink", paw_x, y+5, 7, 5)
        art.rect("fur", paw_x+1, y+6, 5, 3)
        art.rect("shade", paw_x+2, y+8, 3, 1)
    return list(art.pixels)


def close_card(kind, happy=False):
    source = face(FRONT, "happy") if happy else list(FRONT)
    return [card(FRONT, kind, 0), card(blink(False), kind, 1),
            card(blink(True), kind, 2), card(source, kind, 3),
            card(source, kind, 4), source, clover_sway(-1), list(FRONT)]


def build_content():
    front = list(FRONT)
    try:
        reminder = lambda source, height=0: card(source, "reminder", height)
        fact = lambda source, height=0: card(source, "fact", height)
        happy = lambda sway: face(clover_sway(sway), "happy")
        return {
            "reminder_hold_sign": [reminder(front), reminder(clover_sway(-1), 1),
                                   reminder(clover_sway(1), 0), reminder(front)],
            "reminder_wait": [reminder(front), reminder(tail_flick(-1)),
                              reminder(blink(False), 1), reminder(blink(True), 1),
                              reminder(clover_sway(1)), reminder(front)],
            "reminder_acknowledged": [reminder(front), reminder(happy(-1), 2),
                                      reminder(happy(1), 4), reshape(happy(2), sink=2),
                                      happy(2), happy(1), face(tail_flick(-1), "happy"),
                                      happy(-1), blink(False), front],
            "reminder_dismissed": close_card("reminder"),
            "fact_present": [fact(front), fact(happy(-1), -1),
                             fact(happy(1), -2), fact(happy(0), -1), fact(front)],
            "fact_wait": [fact(front), fact(tail_flick(-1)), fact(blink(False)),
                          fact(blink(True)), fact(clover_sway(1)), fact(front)],
            "fact_close": close_card("fact", happy=True),
        }
    finally:
        art.pixels[:] = FRONT
