"""Pack Phase 2–6 drawings into deterministic atlases and actual-scale previews."""
import json
import math
from pathlib import Path
import struct
import sys
import tempfile

sys.dont_write_bytecode = True
import neutral_front as art
from idle_motion import FRONT, build_idle
from posture_motion import LEFT, RIGHT, build_posture_motion
from sleep_motion import build_sleep
from run_motion import build_run
from cursor_motion import build_cursor
from affection_motion import build_affection
from belly_motion import build_belly
from edge_motion import build_edges
from content_motion import build_content

ROOT = art.ROOT
PIXEL_COUNT = 64 * 64
CELL = 64
CLEAR = (0, 0, 0, 0)
PALETTE = {art.color(value) for value in art.PALETTE.values()}
TIMING = {
    "idle_stand": (1600, True, None),
    "idle_breathe": (1600, True, None),
    "idle_blink": (250, False, "idle_stand"),
    "idle_ear_twitch_left": (320, False, "idle_stand"),
    "idle_ear_twitch_right": (320, False, "idle_stand"),
    "idle_tail_flick": (600, False, "idle_stand"),
    "idle_clover_sway": (1200, False, "idle_stand"),
    "idle_sit": (1800, True, None),
    "stand_to_sit": (660, False, "idle_sit"),
    "sit_to_stand": (660, False, "idle_stand"),
    "idle_look_around": (1600, False, "idle_stand"),
    "walk_left": (800, True, None),
    "walk_right": (800, True, None),
    "turn_left": (400, False, None),
    "turn_right": (400, False, None),
    "sleepy_yawn": (1500, False, "sleep_prepare"),
    "sleep_prepare": (1800, False, "sleep_curl"),
    "sleep_curl": (800, False, "sleep_breathe"),
    "sleep_breathe": (2400, True, None),
    "wake_gentle": (2200, False, "idle_sit"),
    "wake_startled": (1000, False, "idle_sit"),
    "run_left": (480, True, None),
    "run_right": (480, True, None),
    "land_soft": (400, False, "idle_stand"),
    "cursor_notice": (500, False, None),
    "cursor_track_left": (480, False, None),
    "cursor_track_right": (480, False, None),
    "cursor_track_up": (450, False, None),
    "cursor_track_down": (450, False, None),
    "hunt_focus": (400, False, None),
    "hunt_crouch": (500, False, None),
    "hunt_wiggle": (1200, False, None),
    "pounce_left": (400, False, None),
    "pounce_right": (400, False, None),
    "pounce_land_success": (600, False, "idle_stand"),
    "pounce_land_miss": (1000, False, "idle_stand"),
    "click_notice": (400, False, "click_happy"),
    "click_happy": (800, False, "idle_stand"),
    "click_annoyed_01": (800, False, "idle_stand"),
    "emotion_startled": (640, False, "idle_stand"),
    "kiss_notice": (400, False, None),
    "kiss_trot_left": (640, True, None),
    "kiss_trot_right": (640, True, None),
    "kiss_prepare": (600, False, None),
    "kiss": (800, False, None),
    "kiss_recover": (600, False, "idle_stand"),
    "belly_invite_notice": (720, False, None),
    "belly_roll_side": (660, False, None),
    "belly_roll_back": (660, False, None),
    "belly_wait": (900, True, None),
    "belly_rub_light": (720, True, None),
    "belly_rub_happy": (800, True, None),
    "belly_rub_bliss": (950, True, None),
    "belly_overstimulated": (1000, False, None),
    "belly_roll_away": (800, False, "idle_sit"),
}

for edge in ("left", "right", "bottom"):
    for action in ("peek", "retreat", "spawn", "hide"):
        count = (11 if edge == "bottom" else 10) if action in ("peek", "retreat") else (14 if edge == "bottom" else 13)
        TIMING[f"edge_{action}_{edge}"] = (count * 80, False, None)
for corner in ("left", "right"):
    TIMING[f"edge_sit_{corner}_corner"] = (1800, True, None)
TIMING.update({
    "reminder_hold_sign": (1200, False, "reminder_wait"),
    "reminder_wait": (2400, True, None),
    "reminder_acknowledged": (1000, False, "idle_stand"),
    "reminder_dismissed": (800, False, "idle_stand"),
    "fact_present": (1500, False, "fact_wait"),
    "fact_wait": (2400, True, None),
    "fact_close": (800, False, "idle_stand"),
})


def checked_frame(pixels, baseline=58, edge=None):
    assert len(pixels) == PIXEL_COUNT
    assert all(pixel == CLEAR or pixel in PALETTE for pixel in pixels)
    occupied = {(i % CELL, i // CELL) for i, pixel in enumerate(pixels) if pixel[3]}
    assert occupied
    def allowed_border(x, y):
        return (edge == "left" and x == 0 or
                edge == "right" and x == 63 or
                edge == "bottom" and y == 63)
    assert all(y != 0 and (x != 0 or edge == "left") and
               (x != 63 or edge == "right") and (y != 63 or edge == "bottom")
               for x, y in occupied)
    clipped = any(allowed_border(x, y) for x, y in occupied)
    if not clipped:
        assert max(y for x, y in occupied) == baseline
    components = 0
    while occupied:
        pending = [occupied.pop()]
        touches_border = False
        while pending:
            x, y = pending.pop()
            touches_border |= allowed_border(x, y)
            for dy in (-1, 0, 1):
                for dx in (-1, 0, 1):
                    neighbor = (x+dx, y+dy)
                    if neighbor in occupied:
                        occupied.remove(neighbor)
                        pending.append(neighbor)
        components += 1
        assert not clipped or touches_border, "Detached clipped pixels"
    assert clipped or components == 1, "Disconnected art pixels"


def durations(name, count):
    if name == "idle_blink":
        return [60, 45, 40, 45, 60]
    total = TIMING[name][0]
    return [total//count + (1 if n < total % count else 0) for n in range(count)]


def proof(clips, scale, filename):
    # Rows correspond to the manifest order, with light and dark alternating.
    cell = CELL*scale
    margin = 8
    cols = max(map(len, clips.values()))
    w, h = cols*cell+(cols+1)*margin, len(clips)*cell+(len(clips)+1)*margin
    sheet = [art.color("#85847F")]*w*h
    for row, frames in enumerate(clips.values()):
        background = art.color("#FCF8F0" if row % 2 == 0 else "#252B32")
        for col, frame in enumerate(frames):
            ox, oy = margin+col*(cell+margin), margin+row*(cell+margin)
            for y in range(cell):
                for x in range(cell):
                    p = frame[(y//scale)*CELL+x//scale]
                    sheet[(oy+y)*w+ox+x] = p if p[3] else background
    art.png(ROOT / "docs/evidence" / filename, w, h, sheet)


def gif_preview(clips, sequence, filename):
    """Fixed palette GIF with frame durations rounded to centiseconds."""
    size = 192
    background = art.color("#FCF8F0")
    palette = [background] + list(dict.fromkeys(art.color(c) for c in art.PALETTE.values()))
    indexed = {pixel: index for index, pixel in enumerate(palette)}
    rgb = b"".join(bytes(p[:3]) for p in palette) + bytes((32-len(palette))*3)
    result = bytearray(b"GIF89a" + struct.pack("<HHBBB",size,size,0xF4,0,0) + rgb)
    result.extend(b"\x21\xFF\x0BNETSCAPE2.0\x03\x01\x00\x00\x00")

    def add_frame(frame, duration):
        # Clearing before the dictionary grows beyond six bits gives an exact
        # indexed raster without relying on third-party GIF encoding packages.
        pixels = [indexed.get(frame[(y//3)*64+x//3],0)
                  for y in range(size) for x in range(size)]
        codes = []
        for i in range(0,len(pixels),24):
            codes.extend([32]+pixels[i:i+24])
        codes.append(33)
        packed=bytearray()
        acc=bits=0
        for code in codes:
            acc|=code<<bits
            bits+=6
            while bits>=8:
                packed.append(acc&255)
                acc>>=8
                bits-=8
        if bits:
            packed.append(acc&255)
        result.extend(b"\x21\xF9\x04\x04"+struct.pack("<H",max(1,round(duration/10)))+b"\x00\x00")
        result.extend(b"\x2C"+struct.pack("<HHHHB",0,0,size,size,0)+b"\x05")
        for i in range(0,len(packed),255):
            block=packed[i:i+255]
            result.extend(bytes([len(block)])+block)
        result.append(0)

    for name in sequence:
        frames=clips[name]
        for frame,duration in zip(frames,durations(name,len(frames))):
            add_frame(frame,duration)
    result.append(0x3B)
    (ROOT/"docs/evidence"/filename).write_bytes(result)


def main():
    masters={"idle_stand_front":list(FRONT),"idle_stand_left":LEFT,"idle_stand_right":RIGHT}
    with tempfile.TemporaryDirectory() as temp:
        for index,(name,pixels) in enumerate(masters.items()):
            source=["neutral-front-proposal.png","neutral-left.png","neutral-right.png"][index]
            generated=Path(temp)/source
            art.png(generated,64,64,pixels)
            assert generated.read_bytes()==(ROOT/"assets/sprites"/source).read_bytes()
    idle=build_idle()
    motion=build_posture_motion()
    sleep=build_sleep()
    run=build_run()
    cursor=build_cursor()
    affection=build_affection()
    belly=build_belly()
    edges=build_edges()
    content=build_content()
    clips={**idle,**motion,**sleep,**run,**cursor,**affection,**belly,**edges,**content}
    assert set(clips)==set(TIMING)
    known={tuple(pixels):name for name,pixels in masters.items()}
    new_frames=[]
    clip_records=[]
    for group,image in [(idle,"idle.png"),(motion,"motion.png"),(sleep,"sleep.png"),(run,"run.png"),(cursor,"cursor.png"),(affection,"affection.png"),(belly,"belly.png"),(edges,"edges.png"),(content,"content.png")]:
        packed=[]
        for name,frames in group.items():
            references=[]
            for n,pixels in enumerate(frames):
                baseline = (58,58,55,53,56,58)[n] if name.startswith("run_") else 54 if name == "land_soft" and n == 0 else 58
                if name == "pounce_left":
                    baseline = (58,58,52,50,53,58)[n]
                elif name == "pounce_right":
                    baseline = (58,58,51,50,53,58)[n]
                edge = name.split("_")[-1] if image == "edges.png" and not name.startswith("edge_sit_") else None
                checked_frame(pixels, baseline, edge)
                if image in {"affection.png", "belly.png"}:
                    occupied = [(i % CELL, i // CELL) for i, pixel in enumerate(pixels) if pixel[3]]
                    assert len(occupied) >= 1000 and max(x for x,y in occupied)-min(x for x,y in occupied) >= 30 and max(y for x,y in occupied)-min(y for x,y in occupied) >= 25, "Incomplete affection pose"
                if name in {"belly_wait", "belly_rub_light", "belly_rub_happy", "belly_rub_bliss"}:
                    assert all(pixels[y*CELL+x] == art.color(art.PALETTE["light"])
                               for y in range(43,51) for x in range(36,46)), "Belly region drift"
                key=tuple(pixels)
                if key not in known:
                    frame_id=f"{name}_{n:02}"
                    known[key]=frame_id
                    cell_index=len(packed)
                    new_frames.append({"id":frame_id,"image":image,"x":64*(cell_index%8),"y":64*(cell_index//8)})
                    packed.append(pixels)
                references.append(known[key])
            _,loop,next_clip=TIMING[name]
            safe=[0,len(frames)-1] if loop else [len(frames)-1]
            clip_records.append({"id":name,"loop":loop,
                                 "frames":[{"id":id,"durationMs":duration} for id,duration in zip(references,durations(name,len(frames)))],
                                 "safeAfter":safe,"next":next_clip})
        rows=math.ceil(len(packed)/8)
        packed.extend([[CLEAR]*PIXEL_COUNT]*(rows*8-len(packed)))
        raster=[pixel for row in range(rows) for y in range(CELL)
                for frame in packed[row*8:(row+1)*8] for pixel in frame[y*CELL:(y+1)*CELL]]
        art.png(ROOT/"assets/atlases"/image,8*CELL,rows*CELL,raster)
    manifest={"version":1,"cell":64,"pivot":[32,59],"frames":new_frames,"clips":clip_records}
    (ROOT/"assets/atlases/clips.json").write_text(json.dumps(manifest,indent=2)+"\n")
    for group,name in [(idle,"idle"),(motion,"motion")]:
        proof(group,1,f"phase-2-{name}-1x.png")
        proof(group,3,f"phase-2-{name}-3x.png")
    gif_preview(clips, ["idle_stand","idle_blink","idle_stand","idle_ear_twitch_left",
                        "idle_clover_sway","idle_stand","idle_tail_flick"],
                "phase-2-idle-preview.gif")
    gif_preview(clips, ["stand_to_sit","idle_sit","sit_to_stand","walk_left","walk_left",
                        "turn_right","walk_right","walk_right","turn_left"],
                "phase-2-motion-preview.gif")
    proof(sleep,1,"phase-3-sleep-1x.png")
    proof(sleep,3,"phase-3-sleep-3x.png")
    gif_preview(clips, ["stand_to_sit","sleepy_yawn","sleep_prepare","sleep_curl",
                        "sleep_breathe","sleep_breathe","wake_gentle","sit_to_stand"],
                "phase-3-sleep-preview.gif")
    proof(run,1,"phase-4-run-1x.png")
    proof(run,3,"phase-4-run-3x.png")
    gif_preview(clips, ["run_left","run_left","run_right","run_right","land_soft"], "phase-4-run-preview.gif")
    proof(cursor,1,"phase-5-cursor-1x.png")
    proof(cursor,3,"phase-5-cursor-3x.png")
    gif_preview(clips, ["cursor_notice","cursor_track_left","hunt_focus","hunt_crouch",
                        "hunt_wiggle","pounce_left","pounce_land_success",
                        "cursor_track_right","hunt_focus","hunt_crouch","hunt_wiggle",
                        "pounce_right","pounce_land_miss"], "phase-5-cursor-preview.gif")
    proof(affection,1,"phase-6-affection-1x.png")
    proof(affection,3,"phase-6-affection-3x.png")
    gif_preview(clips, ["click_notice","click_happy","click_annoyed_01","kiss_notice",
                        "kiss_trot_left","kiss_prepare","kiss","kiss_recover",
                        "kiss_trot_right","kiss_prepare","kiss","kiss_recover"], "phase-6-affection-preview.gif")
    proof(belly,1,"phase-6-belly-1x.png")
    proof(belly,3,"phase-6-belly-3x.png")
    gif_preview(clips, ["belly_invite_notice","belly_roll_side","belly_roll_back","belly_wait",
                        "belly_rub_light","belly_rub_happy","belly_rub_bliss",
                        "belly_overstimulated","belly_roll_away"], "phase-6-belly-preview.gif")
    proof(edges,1,"phase-7-edges-1x.png")
    proof(edges,3,"phase-7-edges-3x.png")
    gif_preview(clips, [
        "edge_hide_left","edge_peek_left","edge_retreat_left","edge_spawn_left","edge_sit_left_corner",
        "edge_hide_right","edge_peek_right","edge_retreat_right","edge_spawn_right","edge_sit_right_corner",
        "edge_hide_bottom","edge_peek_bottom","edge_retreat_bottom","edge_spawn_bottom",
    ], "phase-7-edges-preview.gif")
    proof(content,1,"phase-8-content-1x.png")
    proof(content,3,"phase-8-content-3x.png")
    gif_preview(clips, ["reminder_hold_sign", "reminder_wait", "reminder_acknowledged", "reminder_hold_sign", "reminder_dismissed", "fact_present", "fact_wait", "fact_close"], "phase-8-content-preview.gif")
    print(f"{len(clip_records)} clips, {sum(len(c['frames']) for c in clip_records)} frame references, {len(new_frames)} unique new cells")


if __name__=="__main__":
    main()
