"""Pack Phase 2–3 drawings into deterministic atlases and actual-scale previews."""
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
}


def checked_frame(pixels):
    assert len(pixels) == PIXEL_COUNT
    assert all(pixel == CLEAR or pixel in PALETTE for pixel in pixels)
    occupied = {(i % CELL, i // CELL) for i, pixel in enumerate(pixels) if pixel[3]}
    assert occupied and max(y for x, y in occupied) == 58
    assert all(0 < x < 63 and 0 < y < 63 for x, y in occupied)
    pending = [occupied.pop()]
    while pending:
        x, y = pending.pop()
        for dy in (-1, 0, 1):
            for dx in (-1, 0, 1):
                neighbor = (x+dx, y+dy)
                if neighbor in occupied:
                    occupied.remove(neighbor)
                    pending.append(neighbor)
    assert not occupied, "Disconnected art pixels"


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
    clips={**idle,**motion,**sleep}
    assert set(clips)==set(TIMING)
    known={tuple(pixels):name for name,pixels in masters.items()}
    new_frames=[]
    clip_records=[]
    for group,image in [(idle,"idle.png"),(motion,"motion.png"),(sleep,"sleep.png")]:
        packed=[]
        for name,frames in group.items():
            references=[]
            for n,pixels in enumerate(frames):
                checked_frame(pixels)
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
    print(f"{len(clip_records)} clips, {sum(len(c['frames']) for c in clip_records)} frame references, {len(new_frames)} unique new cells")


if __name__=="__main__":
    main()
