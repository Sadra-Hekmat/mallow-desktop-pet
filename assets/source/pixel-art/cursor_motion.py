"""Cursor attention, hunting anticipation and two directional leaps."""
import neutral_front as art
from idle_motion import ear_twitch, clover_sway, blink
from posture_motion import FRONT, LEFT, RIGHT, LEFT_HEAD, RIGHT_HEAD, glance, look, turn_quarter, seated
from run_motion import running

CLEAR = (0, 0, 0, 0)


def reshape(source, sink=0, lift=0, rear=0):
    """Compress the forequarters toward planted paws; sway the rear and bud."""
    pixels = [CLEAR] * 4096
    for y in range(64):
        for x in range(64):
            shift = round(sink * (58-y) / 58 * (1 if x < 36 else 0.5))
            source_y = round((y + lift - shift))
            source_x = x - round(rear * max(0, min(1, (x-35)/12)))
            if 0 <= source_x < 64 and 0 <= source_y < 64:
                pixels[y*64+x] = source[source_y*64+source_x]
    return pixels


def vertical_gaze(offset):
    art.pixels[:] = FRONT
    for x, y in ((15, 27), (31, 28)):
        art.rect("fur", x, y-2, 6, 10)
        for py in range(y, y+7):
            for px in range(x, x+6):
                art.pixels[(py+offset)*64+px] = FRONT[py*64+px]
    return list(art.pixels)


def crouched(sink, rear=0):
    return reshape(FRONT, sink=sink, rear=rear)


def pounce(right):
    side = RIGHT if right else LEFT
    return [reshape(side, 10), reshape(side, 7),
            reshape(running(right, 2), 8, 4),
            reshape(running(right, 3), 10, 4),
            reshape(running(right, 4), 7, 3),
            list(side)]


def build_cursor():
    try:
        return {
            "cursor_notice": [list(FRONT), ear_twitch("left", True), glance(-1),
                              look(LEFT, LEFT_HEAD, 2), clover_sway(-1)],
            "cursor_track_left": [list(FRONT), glance(-1), turn_quarter(False), list(LEFT)],
            "cursor_track_right": [list(FRONT), glance(1), turn_quarter(True), list(RIGHT)],
            "cursor_track_up": [list(FRONT), vertical_gaze(-1), vertical_gaze(-2)],
            "cursor_track_down": [list(FRONT), vertical_gaze(1), vertical_gaze(2)],
            "hunt_focus": [list(FRONT), crouched(2), crouched(4), crouched(5)],
            "hunt_crouch": [crouched(s) for s in (5, 6, 7, 8, 9, 10)],
            "hunt_wiggle": [crouched(10, rear) for rear in (0,-1,-2,-1,0,1,0,-1,-2,-1,0,1,0)],
            "pounce_left": pounce(False),
            "pounce_right": pounce(True),
            "pounce_land_success": [crouched(6), crouched(4), seated(2), blink(True),
                                    clover_sway(1), list(FRONT)],
            "pounce_land_miss": [crouched(6), vertical_gaze(1), vertical_gaze(2),
                                 vertical_gaze(2), ear_twitch("right", True),
                                 clover_sway(-1), glance(-1), list(FRONT)],
        }
    finally:
        art.pixels[:] = FRONT
