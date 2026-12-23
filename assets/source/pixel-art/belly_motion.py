"""Grounded side and belly poses, drawn with the original Mallow palette."""
import math
import neutral_front as art
from posture_motion import FRONT, FRONT_HEAD, begin, seated, shape, poly, rect
from idle_motion import blink, clover_sway
from sleep_motion import closed_face

# Inclusive sprite-grid rectangle, visible pale belly in all invitation loops.
BELLY_REGION = (36, 43, 45, 50)


def blend(a, b, t):
    return round(a + (b-a)*t)


def points_between(first, last, t):
    return [(blend(x, u, t), blend(y, v, t))
            for (x, y), (u, v) in zip(first, last)]


def lifted_paw(x, y, kick=0, far=False):
    """Toes turn toward the viewer when the forelegs curl upward."""
    inner = shape([(x, y+10), (x-2, y+4), (x-1, y+kick),
                   (x+3, y-1+kick), (x+6, y+1+kick),
                   (x+6, y+5), (x+4, y+10)],
                  "shade" if far else "fur")
    poly("blush", [(x, y+kick), (x+4, y+kick), (x+5, y+3+kick),
                   (x+1, y+4+kick)], inner)
    rect("dark", x+1, y+1+kick, 1, 1)
    rect("dark", x+3, y+1+kick, 1, 1)


def belly_pose(t, mood="wait", motion=0):
    """Roll the cheek toward the floor as the legs reveal the pale abdomen."""
    art.pixels[:] = FRONT
    if mood in ("light", "happy", "bliss"):
        closed_face(mouth=2 if mood == "happy" else 3 if mood == "bliss" else 0)
    elif mood == "shock":
        closed_face(alert=True, mouth=3)
    head = list(art.pixels)
    begin()
    # The tail bends down beside the haunch while the bud stays attached.
    tip_y = blend(31, 40+motion, t)
    tail = shape([(39, 50), (49, 47), (52, tip_y+4), (51, tip_y),
                  (55, tip_y-3), (59, tip_y), (59, tip_y+7),
                  (56, 53), (50, 56), (39, 56)])
    poly("stripe", [(50, tip_y+4), (60, tip_y+3), (60, tip_y+7),
                    (50, tip_y+9)], tail)
    poly("stripe", [(47, 49), (53, 46), (57, 52), (50, 54)], tail)
    bud_y = tip_y-5
    width = 5 if mood in ("happy", "bliss") else 3
    bud = shape([(55-width, bud_y+3), (54-width, bud_y),
                 (55-width, bud_y-3), (55, bud_y-1),
                 (55+width, bud_y-3), (56+width, bud_y),
                 (57, bud_y+5), (53, bud_y+5)], "bud")
    poly("bud_light", [(51, bud_y), (55, bud_y), (55, bud_y+3),
                       (52, bud_y+2)], bud)
    poly("leaf_dark", [(51, bud_y+4), (55, bud_y+5), (59, bud_y+3),
                       (57, bud_y+8), (54, bud_y+8)])
    start = [(13,35),(27,34),(39,37),(44,43),(46,50),(43,55),
             (39,59),(19,59),(12,55),(11,47)]
    end = [(23,40),(30,33),(42,32),(51,37),(55,44),(54,52),
           (46,59),(28,59),(21,54),(20,46)]
    body = shape(points_between(start,end,t))
    poly("shade", [(13,50),(27,54),(40,55),(55,51),(58,59),(12,59)], body)
    pale = points_between([(22,39),(31,39),(36,43),(35,50),(25,53),(20,47)],
                          [(32,40),(44,37),(50,41),(49,51),(43,54),(32,51)], t)
    poly("light", pale, body)
    # Paws rotate from grounded to the upper perimeter of the abdomen.
    for x, y, k, far in [(blend(14,32,t), blend(46,27,t), motion, True),
                         (blend(24,28,t), blend(46,33,t), -motion, False),
                         (blend(35,47,t), blend(46,25,t), -motion, True),
                         (blend(40,49,t), blend(46,35,t), motion, False)]:
        lifted_paw(x, y, k if t > .8 else 0, far)
    # The familiar clover marking sits beside the chest on the rolled pose.
    x, y = blend(23,31,t), blend(46,42,t)
    rect("leaf_dark", x, y, 4, 1)
    rect("leaf", x-1, y-2, 2, 2)
    rect("leaf_light", x+1, y-3, 2+(mood=="happy" and motion!=0), 2)
    rect("leaf", x+1, y+1, 2, 2)

    # Reuse the exact head, whiskers and sprout. Nearest-neighbor rotation
    # preserves flat palette pixels while avoiding new unrecognizable features.
    a = math.radians(-60*t)
    c, s = math.cos(a), math.sin(a)
    cx, cy = blend(25,24,t), blend(30,46,t)
    scale = 1-.20*t
    for y in range(1,59):
        for x in range(1,63):
            ox = round(25+((x-cx)*c+(y-cy)*s)/scale)
            oy = round(30+(-(x-cx)*s+(y-cy)*c)/scale)
            if (ox,oy) in FRONT_HEAD:
                p = head[oy*64+ox]
                if p[3]:
                    art.pixels[y*64+x] = p
    if mood == "bliss":
        # A tiny heart-shaped cheek marking is attached to the silhouette.
        poly("blush", [(18,47),(20,46),(22,47),(24,46),(25,48),
                       (22,51)], set((i%64,i//64) for i,p in enumerate(art.pixels) if p[3]))
    # Rasterized diagonal whisker tips can leave one-pixel islands. Keep
    # only the connected grounded silhouette after the head rotation.
    remaining = {i for i,p in enumerate(art.pixels) if p[3]}
    components = []
    unvisited = set(remaining)
    while unvisited:
        component = {unvisited.pop()}
        pending = list(component)
        while pending:
            i = pending.pop()
            for neighbor in (i-1, i+1, i-64, i+64):
                if neighbor in unvisited:
                    unvisited.remove(neighbor)
                    component.add(neighbor)
                    pending.append(neighbor)
        components.append(component)
    connected = max(components, key=len)
    for i in remaining-connected:
        art.pixels[i] = (0,0,0,0)
    # Anchor the actual body rather than an isolated rotated whisker tip.
    baseline = max(i//64 for i in connected)
    if baseline < 58:
        shift = (58-baseline)*64
        frame = list(art.pixels)
        begin()
        for i in connected:
            art.pixels[i+shift] = frame[i]
    return list(art.pixels)


def build_belly():
    try:
        waiting = belly_pose(1)
        return {
            "belly_invite_notice": [seated(2), clover_sway(1), blink(True),
                                    seated(3), seated(4), seated(5)],
            "belly_roll_side": [belly_pose(t) for t in (0,.1,.2,.3,.4,.5)],
            "belly_roll_back": [belly_pose(t) for t in (.5,.6,.7,.8,.9,1)],
            "belly_wait": [belly_pose(1,"wait",m) for m in (0,0,1,1,0)],
            "belly_rub_light": [belly_pose(1,"light",m) for m in (0,1,1,0,-1,-1)],
            "belly_rub_happy": [belly_pose(1,"happy",m) for m in (0,1,2,1,0,-1,-2,-1)],
            "belly_rub_bliss": [belly_pose(1,"bliss",m) for m in (0,1,1,2,1,0,-1,-1,-2,-1)],
            "belly_overstimulated": [waiting] + [belly_pose(t,"shock",m) for t,m in
                ((1,0),(1,2),(1,-2),(1,2),(.9,0),(.8,0),(.7,0),(.6,0),(.5,0))],
            "belly_roll_away": [belly_pose(t) for t in (.5,.4,.3,.2,.1,0)] + [seated(3),seated(6)],
        }
    finally:
        art.pixels[:] = FRONT
