export const soundCues = {
  click_happy: "chirp",
  kiss: "purr",
  pounce_land_success: "trill",
  wake_gentle: "wake",
  reminder_acknowledged: "thanks",
} as const;

export type SoundCue = (typeof soundCues)[keyof typeof soundCues];

export interface SoundPolicy {
  muted: boolean;
  volume: number;
  visible: boolean;
  paused: boolean;
  suspended: boolean;
  focusMode: boolean;
  reduced: boolean;
  preview?: boolean;
}

export function soundGain(policy: SoundPolicy): number {
  if (
    policy.muted ||
    !policy.visible ||
    policy.paused ||
    policy.suspended ||
    policy.focusMode ||
    policy.reduced ||
    policy.preview ||
    !Number.isFinite(policy.volume)
  )
    return 0;
  return Math.max(0, Math.min(1, policy.volume));
}

export const soundCooldownMs = 8000;

/** A denied transition is consumed; enabling sound never replays old actions. */
export class SoundGate {
  private lastClip: string | undefined;
  private lastPlayed = -Infinity;

  transition(
    clip: string,
    now: number,
    policy: SoundPolicy,
  ): SoundCue | undefined {
    if (clip === this.lastClip) return;
    this.lastClip = clip;
    if (!Object.hasOwn(soundCues, clip)) return;
    const cue = soundCues[clip as keyof typeof soundCues];
    if (!cue || !soundGain(policy) || now - this.lastPlayed < soundCooldownMs)
      return;
    this.lastPlayed = now;
    return cue;
  }
}

interface Note {
  duration: number;
  start: number;
  end: number;
  level: number;
  flutter: number;
}

// Original synthesized motifs. Frequencies and gentle amplitude envelopes are
// authored here; no recordings, samples, external assets or runtime requests.
const motifs: Record<SoundCue, Note[]> = {
  chirp: [{ duration: 0.22, start: 540, end: 730, level: 0.12, flutter: 18 }],
  purr: [{ duration: 0.42, start: 180, end: 155, level: 0.12, flutter: 29 }],
  trill: [
    { duration: 0.15, start: 480, end: 680, level: 0.11, flutter: 22 },
    { duration: 0.2, start: 700, end: 510, level: 0.1, flutter: 24 },
  ],
  wake: [{ duration: 0.31, start: 260, end: 380, level: 0.1, flutter: 17 }],
  thanks: [{ duration: 0.26, start: 460, end: 360, level: 0.1, flutter: 19 }],
};

export const soundSampleRate = 24000;

/** Synthesize a short, band-limited, smoothly tapered mono cue. */
export function synthesizeCue(cue: SoundCue): Float32Array {
  const notes = motifs[cue];
  const lengths = notes.map((note) =>
    Math.round(note.duration * soundSampleRate),
  );
  const samples = new Float32Array(
    lengths.reduce((sum, length) => sum + length, 0),
  );
  let offset = 0;
  for (const [index, note] of notes.entries()) {
    const length = lengths[index];
    let phase = 0;
    for (let frame = 0; frame < length; frame++) {
      const progress = frame / (length - 1);
      const t = frame / soundSampleRate;
      const frequency =
        note.start +
        (note.end - note.start) * progress +
        12 * Math.sin(2 * Math.PI * 8 * t);
      phase += (2 * Math.PI * frequency) / soundSampleRate;
      const envelope = Math.sin(Math.PI * progress) ** 2;
      const pulse = 0.65 + 0.35 * Math.sin(2 * Math.PI * note.flutter * t);
      samples[offset + frame] =
        note.level *
        envelope *
        pulse *
        (0.77 * Math.sin(phase) +
          0.17 * Math.sin(phase * 2) +
          0.06 * Math.sin(phase * 3));
    }
    offset += length;
  }
  return samples;
}
