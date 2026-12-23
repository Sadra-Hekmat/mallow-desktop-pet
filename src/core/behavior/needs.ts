export type PetNeeds = {
  energy: number;
  curiosity: number;
  affection: number;
  boredom: number;
  playfulness: number;
  sleepiness: number;
  annoyance: number;
};

export function defaultNeeds(): PetNeeds {
  return {
    energy: 85,
    curiosity: 45,
    affection: 30,
    boredom: 10,
    playfulness: 45,
    sleepiness: 22,
    annoyance: 0,
  };
}

const keys = Object.keys(defaultNeeds()) as (keyof PetNeeds)[];
const clamp = (value: number) => Math.max(0, Math.min(100, value));

export function decodeNeeds(value: unknown): PetNeeds | null {
  if (
    typeof value !== "object" ||
    value === null ||
    Array.isArray(value) ||
    Object.keys(value).length !== keys.length
  ) {
    return null;
  }
  const record = value as Record<string, unknown>;
  const needs = defaultNeeds();
  for (const key of keys) {
    const field = record[key];
    if (
      !Object.hasOwn(record, key) ||
      typeof field !== "number" ||
      !Number.isFinite(field)
    ) {
      return null;
    }
    needs[key] = clamp(field);
  }
  return needs;
}

export type NeedsEvent =
  | "PET_CLICKED"
  | "PET_CLICKED_REPEATEDLY"
  | "CURSOR_MOVED_NEARBY"
  | "CURSOR_STOPPED"
  | "KISS_RECEIVED"
  | "PET_BELLY_PETTED"
  | "POUNCE_SUCCEEDED"
  | "LOOK_COMPLETED";

const influences: Record<NeedsEvent, Partial<PetNeeds>> = {
  PET_CLICKED: { affection: 4, boredom: -3 },
  PET_CLICKED_REPEATEDLY: { annoyance: 8 },
  CURSOR_MOVED_NEARBY: { curiosity: 3 },
  CURSOR_STOPPED: { curiosity: -1 },
  KISS_RECEIVED: { affection: 8 },
  PET_BELLY_PETTED: { affection: 1 },
  POUNCE_SUCCEEDED: { playfulness: -8, boredom: -8, energy: -5 },
  LOOK_COMPLETED: { curiosity: -4, boredom: -5 },
};

function applyDelta(needs: PetNeeds, delta: Partial<PetNeeds>): PetNeeds {
  const result = { ...needs };
  for (const key of keys) {
    result[key] = clamp(needs[key] + (delta[key] ?? 0));
  }
  return result;
}

export function applyNeedsEvent(needs: PetNeeds, event: NeedsEvent): PetNeeds {
  return applyDelta(needs, influences[event]);
}

const awakeRates: Partial<PetNeeds> = {
  energy: -0.3,
  curiosity: -0.08,
  affection: -0.025,
  boredom: 0.18,
  playfulness: 0.1,
  sleepiness: 0.65,
  annoyance: -0.35,
};
const sleepingRates: Partial<PetNeeds> = {
  energy: 1,
  sleepiness: -1.65,
  boredom: -0.35,
  annoyance: -0.5,
};

// Rates are per second. The caller owns the fixed one-second tick and clock.
export function updateNeeds(
  needs: PetNeeds,
  elapsedMs: number,
  sleeping: boolean,
): PetNeeds {
  if (!Number.isFinite(elapsedMs) || elapsedMs < 0) {
    throw new RangeError("Invalid elapsed needs time");
  }
  const delta = { ...(sleeping ? sleepingRates : awakeRates) };
  for (const key of keys) {
    if (delta[key] !== undefined) delta[key] *= elapsedMs / 1000;
  }
  return applyDelta(needs, delta);
}

export type Mood =
  "sleepy" | "annoyed" | "affectionate" | "curious" | "playful" | "content";
export type MoodState = { mood: Mood; sinceMs: number };

const moodRules = [
  { mood: "sleepy", need: "sleepiness", enter: 75, exit: 62 },
  { mood: "annoyed", need: "annoyance", enter: 65, exit: 52 },
  { mood: "affectionate", need: "affection", enter: 70, exit: 60 },
  { mood: "curious", need: "curiosity", enter: 60, exit: 50 },
  { mood: "playful", need: "playfulness", enter: 70, exit: 60 },
] as const;

export function selectMood(
  needs: PetNeeds,
  previous: MoodState,
  nowMs: number,
  cursorNearby = false,
): MoodState {
  if (nowMs - previous.sinceMs < 5000) return previous;
  const selected =
    moodRules.find(({ mood, need, enter, exit }) => {
      if (mood === "affectionate" && !cursorNearby) return false;
      return needs[need] > (mood === previous.mood ? exit : enter);
    })?.mood ?? "content";
  return selected === previous.mood
    ? previous
    : { mood: selected, sinceMs: nowMs };
}
