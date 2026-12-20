"""Small hand-authored idle motions on the approved neutral pixel grid."""
import sys
sys.dont_write_bytecode = True
import neutral_front as art

FRONT = tuple(art.pixels)
TRANSPARENT = (0, 0, 0, 0)


def reset():
    art.pixels[:] = FRONT


def snapshot():
    return list(art.pixels)


def blink(closed):
    reset()
    # The eye pixels are redrawn, retaining the cheek blush and head silhouette.
    art.rect("fur", 15, 27, 5, 7)
    art.rect("fur", 31, 28, 5, 7)
    for x, y in [(15, 27), (31, 28)]:
        if closed:
            art.rect("ink", x, y+4, 1, 1)
            art.rect("ink", x+1, y+5, 3, 1)
            art.rect("ink", x+4, y+4, 1, 1)
            art.rect("shade", x+1, y+6, 3, 1)
        else:
            art.poly("eye", [(x, y+3), (x+5, y+3), (x+5, y+5),
                              (x+4, y+6), (x+1, y+6), (x, y+5)])
            art.rect("dark", x+1, y+6, 3, 1)
            art.rect("light", x+1, y+3, 1, 1)
    return snapshot()


def breathe(expanded):
    reset()
    # One-pixel belly expansion. Keep legs and the planted paw line fixed.
    for y, start in [(44, 12), (45, 12), (46, 12), (47, 12), (48, 11)]:
        if expanded == 1 and y in (44, 48):
            continue
        art.pixels[y*64+start-1] = art.color(art.PALETTE["ink"])
        art.pixels[y*64+start] = art.color(art.PALETTE["shade"])
    # The tiny chest highlight widens with the inhalation.
    art.rect("light", 29, 46, expanded, 2)
    art.rect("light", 30, 47, 1, 1)
    return snapshot()


HEAD = [(10,20),(15,17),(21,16),(29,16),(35,18),(40,21),(43,25),
        (45,30),(45,34),(42,38),(37,40),(30,42),(20,42),(13,39),
        (8,36),(6,32),(6,28),(8,24)]
HEAD_MASK = art.polygon_mask(HEAD)
GREENS = {art.color(art.PALETTE[name]) for name in
          ["leaf_dark","leaf","leaf_light","stem"]}


def ear_twitch(side, peak):
    reset()
    if side == "left":
        old = [(8,24),(8,15),(10,10),(13,11),(17,14),(22,21),(20,26),(10,27)]
        # Rotate the tip away from the head, keeping the base in place.
        new = [(8,24),(7,16),(8 if peak else 9,11),(12,11),
               (16,14),(22,21),(20,26),(10,27)]
        inner = [(9,23),(9,15),(10 if peak else 11,13),(15,16),
                 (19,22),(17,24)]
        shadow = [(10,16),(12,18),(14,22),(12,24),(9,24),(9,18)]
    else:
        old = [(30,21),(36,15),(42,12),(44,12),(45,17),(44,26),(39,29),(32,26)]
        new = [(30,21),(36,15),(43,13),(45 if peak else 44,13),
               (46 if peak else 45,18),(44,26),(39,29),(32,26)]
        inner = [(34,21),(38,16),(43,15),(44,17),(43,24),(39,26)]
        shadow = [(42,17),(44,16),(44,23),(41,25),(39,23)]
    old_mask=art.polygon_mask(old)
    for x,y in old_mask - HEAD_MASK:
        if FRONT[y*64+x] not in GREENS:
            art.pixels[y*64+x]=TRANSPARENT
    ear=art.silhouette(new,"stripe")
    art.poly("ear",inner,ear)
    art.poly("dark",shadow,ear)
    for x,y in HEAD_MASK:
        art.pixels[y*64+x]=FRONT[y*64+x]
    # The sprout is in front of both ears.
    for y in range(19):
        for x in range(16,36):
            if FRONT[y*64+x] in GREENS:
                art.pixels[y*64+x]=FRONT[y*64+x]
    return snapshot()


def tail_flick(offset):
    reset()
    # Move the upper curved tail and attached bud in short pixel steps.
    # The lower attachment and body are left in the original coordinates.
    for y in range(15,46):
        shift=round(offset*min(1,(46-y)/15))
        if not shift:
            continue
        for x in range(47,64):
            art.pixels[y*64+x]=TRANSPARENT
        for x in range(47,64):
            pixel=FRONT[y*64+x]
            if pixel[3]:
                assert 0 < x+shift < 63
                art.pixels[y*64+x+shift]=pixel
    return snapshot()


def clover_sway(offset):
    reset()
    # The leaf clusters move as one piece; bend the narrow stem toward them.
    for y in range(2,15):
        shift=round(offset*min(1,(15-y)/5))
        if not shift:
            continue
        for x in range(16,36):
            if FRONT[y*64+x] in GREENS:
                art.pixels[y*64+x]=TRANSPARENT
        for x in range(16,36):
            pixel=FRONT[y*64+x]
            if pixel in GREENS:
                art.pixels[y*64+x+shift]=pixel
    return snapshot()


def build_idle():
    front=list(FRONT)
    inhale=breathe(1)
    expand=breathe(2)
    half=blink(False)
    closed=blink(True)
    return {
        "idle_stand":[front,inhale,expand,inhale],
        "idle_breathe":[front,inhale,expand,inhale],
        "idle_blink":[front,half,closed,half,front],
        "idle_ear_twitch_left":[front,ear_twitch("left",True),ear_twitch("left",False),front],
        "idle_ear_twitch_right":[front,ear_twitch("right",True),ear_twitch("right",False),front],
        "idle_tail_flick":[front,tail_flick(-1),tail_flick(-2),tail_flick(-1),front],
        "idle_clover_sway":[front,clover_sway(-1),clover_sway(-2),clover_sway(1),clover_sway(2),front],
    }
