export type Fact = {
  id: string;
  category: string;
  text: string;
  source: { name: string; url: string };
};
export type FactSettings = {
  enabled: boolean;
  categories: string[];
  dailyCap: number;
  cadenceMs: number;
};
export type FactState = {
  settings: FactSettings;
  startedAt: number;
  shownAt: number[];
  history: Array<{ id: string; at: number }>;
};
export type FactContext = {
  focused: boolean;
  recentInputUntil: number;
  reminderActive: boolean;
};
export const MAX_FACT_HISTORY = 30;
const DAY_MS = 86400_000;
export const DEFAULT_FACT_SETTINGS: FactSettings = {
  enabled: true,
  categories: [],
  dailyCap: 3,
  cadenceMs: 30 * 60_000,
};
export const defaultFactState = (now = Date.now()): FactState => ({
  settings: { ...DEFAULT_FACT_SETTINGS, categories: [] },
  startedAt: now,
  shownAt: [],
  history: [],
});

function object(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function timestamp(value: unknown): value is number {
  return (
    typeof value === "number" &&
    Number.isSafeInteger(value) &&
    value >= 0 &&
    value <= 8.64e15
  );
}

function integer(value: unknown, min: number, max: number): value is number {
  return (
    typeof value === "number" &&
    Number.isSafeInteger(value) &&
    value >= min &&
    value <= max
  );
}

function boundedText(value: unknown, max: number): value is string {
  return (
    typeof value === "string" &&
    value.length > 0 &&
    value.length <= max &&
    value.trim() === value
  );
}

export function decodeFactState(value: unknown): FactState | null {
  if (!object(value) || !object(value.settings)) return null;
  const s = value.settings;
  if (
    typeof s.enabled !== "boolean" ||
    !Array.isArray(s.categories) ||
    s.categories.length > 30 ||
    !s.categories.every((category: unknown) => boundedText(category, 40)) ||
    new Set(s.categories).size !== s.categories.length ||
    !integer(s.dailyCap, 0, 20) ||
    !integer(s.cadenceMs, 30_000, 30 * DAY_MS)
  )
    return null;
  if (
    !timestamp(value.startedAt) ||
    !Array.isArray(value.shownAt) ||
    value.shownAt.length > MAX_FACT_HISTORY ||
    !value.shownAt.every(timestamp) ||
    value.shownAt.some((t, i, entries) => i > 0 && t < entries[i - 1]) ||
    !Array.isArray(value.history) ||
    value.history.length > MAX_FACT_HISTORY
  )
    return null;
  const history: FactState["history"] = [];
  for (const entry of value.history) {
    if (
      !object(entry) ||
      !boundedText(entry.id, 80) ||
      !timestamp(entry.at) ||
      (history.length > 0 && entry.at < history[history.length - 1].at)
    )
      return null;
    history.push({ id: entry.id, at: entry.at });
  }
  return {
    settings: {
      enabled: s.enabled,
      categories: [...s.categories],
      dailyCap: s.dailyCap,
      cadenceMs: s.cadenceMs,
    },
    startedAt: value.startedAt,
    shownAt: [...value.shownAt],
    history,
  };
}

export function updateFactSettings(
  state: FactState,
  patch: Partial<FactSettings>,
): FactState {
  if (
    !object(patch) ||
    Object.keys(patch).some((key) => !Object.hasOwn(DEFAULT_FACT_SETTINGS, key))
  ) {
    throw new TypeError("Invalid fact settings");
  }
  const decoded = decodeFactState({
    ...state,
    settings: { ...state.settings, ...patch },
  });
  if (!decoded) throw new TypeError("Invalid fact settings");
  return decoded;
}

export function nextFactEligibleAt(state: FactState, now: number): number {
  const last = state.shownAt.at(-1) ?? state.startedAt ?? now;
  return last + state.settings.cadenceMs;
}

function dayStart(now: number): number {
  const day = new Date(now);
  day.setHours(0, 0, 0, 0);
  return day.getTime();
}

export function selectFact(
  library: Fact[],
  state: FactState,
  context: FactContext,
  now: number,
): Fact | null {
  const s = state.settings;
  if (
    !s.enabled ||
    context.focused ||
    context.reminderActive ||
    now < context.recentInputUntil ||
    now < nextFactEligibleAt(state, now)
  )
    return null;
  const start = dayStart(now);
  if (state.shownAt.filter((t) => t >= start && t <= now).length >= s.dailyCap)
    return null;
  const candidates = library.filter(
    (f) =>
      (!s.categories.length || s.categories.includes(f.category)) &&
      !state.history.some((h) => h.id === f.id && h.at > now - 7 * DAY_MS),
  );
  return candidates.length
    ? candidates[Math.floor(now % candidates.length)]
    : null;
}

export function recordFactShown(
  state: FactState,
  fact: Fact,
  now: number,
): FactState {
  return {
    ...state,
    shownAt: [
      ...state.shownAt.filter((t) => t >= dayStart(now) && t <= now),
      now,
    ].slice(-MAX_FACT_HISTORY),
    history: [
      ...state.history.filter((entry) => entry.at <= now),
      { id: fact.id, at: now },
    ].slice(-MAX_FACT_HISTORY),
  };
}
