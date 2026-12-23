"""Work-area edge poses, clipped only at the intentionally hidden boundary.

Side peeks lean into the desktop with a row-wise offset that straightens as
the pet emerges. Bottom peeks rise from below the desktop. Every frame uses
the original palette and the same fixed 64px drawing space.
"""
import sys

sys.dont_write_bytecode = True
import neutral_front as art
from posture_motion import FRONT, LEFT, RIGHT, seated

CLEAR = (0, 0, 0, 0)
CELL = 64


def translate(source, dx=0, dy=0, lean=0):
    """Translate the pose and optionally lean the upper rows toward the room."""
    result = [CLEAR] * (CELL * CELL)
    for y in range(CELL):
        offset = dx + round(lean * (28 - y) / 28)
        for x in range(CELL):
            tx, ty = x + offset, y + dy
            if 0 <= tx < CELL and 0 <= ty < CELL:
                result[ty * CELL + tx] = source[y * CELL + x]
    return result


def side_reveal(left):
    source = RIGHT if left else LEFT
    sign = 1 if left else -1
    # The clover leads the lean; the face and limbs follow as it straightens.
    positions = [(-72, 33), (-68, 32), (-63, 30), (-56, 28),
                 (-51, 26), (-46, 24), (-40, 21), (-34, 18),
                 (-27, 14), (-20, 10), (-12, 6), (-5, 2), (0, 0)]
    frames = [translate(source, dx * sign, lean=lean * sign)
              for dx, lean in positions]
    # The first glimmer is the leaf alone; the ear follows on the next beat.
    greens = {art.color(art.PALETTE[name])
              for name in ("leaf", "leaf_dark", "leaf_light", "stem")}
    frames[0] = [pixel if pixel in greens else CLEAR for pixel in frames[0]]
    return frames


def bottom_reveal():
    return [translate(FRONT, dy=offset) for offset in
            (61, 58, 55, 51, 47, 42, 37, 32, 27, 22, 17, 12, 6, 0)]


def build_edges():
    """Return all edge sequences and grounded, breathing corner sits."""
    clips = {}
    try:
        for edge, frames in (
            ("left", side_reveal(True)),
            ("right", side_reveal(False)),
            ("bottom", bottom_reveal()),
        ):
            peek = frames[:10] if edge != "bottom" else frames[:11]
            clips[f"edge_peek_{edge}"] = peek
            clips[f"edge_spawn_{edge}"] = frames
            clips[f"edge_retreat_{edge}"] = list(reversed(peek))
            clips[f"edge_hide_{edge}"] = list(reversed(frames))
        sitting = [seated(6), seated(6, 1, 1), seated(6, 1), seated(6, 0, -1)]
        clips["edge_sit_left_corner"] = [translate(pose, dx=-3) for pose in sitting]
        clips["edge_sit_right_corner"] = [translate(pose, dx=2) for pose in sitting]
        return clips
    finally:
        art.pixels[:] = FRONT
