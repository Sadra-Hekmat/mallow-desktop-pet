import {
  SoundGate,
  soundGain,
  soundSampleRate,
  synthesizeCue,
  type SoundPolicy,
} from "../core/behavior/sounds";

export class PetAudio {
  private readonly gate = new SoundGate();
  private context?: AudioContext;
  private source?: AudioBufferSourceNode;
  private gain?: GainNode;
  private resumeTimer?: ReturnType<typeof setTimeout>;
  private policy: SoundPolicy = {
    muted: true,
    volume: 0,
    visible: false,
    paused: true,
    suspended: true,
    focusMode: false,
    reduced: false,
  };

  update(policy: SoundPolicy): void {
    this.policy = policy;
    const level = soundGain(policy);
    if (!level) this.release();
    else if (this.gain && this.context)
      this.gain.gain.setTargetAtTime(level, this.context.currentTime, 0.01);
  }

  transition(clip: string, now = performance.now()): void {
    const cue = this.gate.transition(clip, now, this.policy);
    if (!cue || this.source) return;
    try {
      const context = (this.context ??= new AudioContext());
      const samples = synthesizeCue(cue);
      const buffer = context.createBuffer(1, samples.length, soundSampleRate);
      buffer.getChannelData(0).set(samples);
      const source = context.createBufferSource();
      const gain = context.createGain();
      source.buffer = buffer;
      gain.gain.value = soundGain(this.policy);
      source.connect(gain).connect(context.destination);
      this.source = source;
      this.gain = gain;
      source.onended = () => {
        source.disconnect();
        gain.disconnect();
        if (this.source === source) this.release();
      };
      if (context.state === "running") source.start();
      else {
        this.resumeTimer = setTimeout(() => {
          if (this.source === source) this.release();
        }, 350);
        void context
          .resume()
          .then(() => {
            if (this.source === source && context.state === "running") {
              clearTimeout(this.resumeTimer);
              this.resumeTimer = undefined;
              source.start();
            }
          })
          .catch(() => {
            if (this.source === source) this.release();
          });
      }
    } catch {
      this.release();
    }
  }

  release(): void {
    clearTimeout(this.resumeTimer);
    this.resumeTimer = undefined;
    const source = this.source;
    const gain = this.gain;
    const context = this.context;
    this.source = undefined;
    this.gain = undefined;
    this.context = undefined;
    if (source) {
      source.onended = null;
      try {
        source.stop();
      } catch {
        /* An unstarted source may already be released. */
      }
      source.disconnect();
    }
    gain?.disconnect();
    if (context && context.state !== "closed")
      void context.close().catch(() => {});
  }
}
