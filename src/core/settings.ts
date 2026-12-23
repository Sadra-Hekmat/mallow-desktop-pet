export type UserSettings = {
  name: string | null;
  scale: 2 | 3 | 4;
  alwaysOnTop: boolean;
  preferredDisplayId: number | null;
  visible: boolean;
  paused: boolean;
  reducedMotion: boolean;
  cursorPlay: boolean;
  pounceEnabled: boolean;
  clickReactions: boolean;
  focusMode: boolean;
  peekFrequency: "off" | "occasional" | "frequent";
  remindersEnabled: boolean;
  muted: boolean;
  volume: number;
  launchAtLogin: boolean;
  corner: "bottom-left" | "bottom-right";
};

export function defaultSettings(): UserSettings {
  return {
    name: null,
    scale: 3,
    alwaysOnTop: true,
    preferredDisplayId: null,
    visible: true,
    paused: false,
    reducedMotion: false,
    cursorPlay: true,
    pounceEnabled: true,
    clickReactions: true,
    focusMode: false,
    peekFrequency: "occasional",
    remindersEnabled: true,
    muted: true,
    volume: 50,
    launchAtLogin: false,
    corner: "bottom-right",
  };
}

export function normalizeName(value: unknown): string {
  if (
    typeof value !== "string" ||
    value.length > 1024 ||
    /[\p{Cc}\p{Cs}\u202A-\u202E\u2066-\u2069\u200E\u200F\u061C]/u.test(value)
  )
    throw new TypeError("Invalid name");
  const name = value.trim();
  if (
    !name ||
    [
      ...new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(
        name,
      ),
    ].length > 32
  )
    throw new TypeError("Name must contain 1–32 characters");
  return name;
}

export function validateSettingsPatch(value: unknown): Partial<UserSettings> {
  if (!value || typeof value !== "object" || Array.isArray(value))
    throw new TypeError("Invalid settings");
  const defaults = defaultSettings();
  const result: Record<string, unknown> = {};
  for (const [key, input] of Object.entries(value)) {
    if (!Object.hasOwn(defaults, key)) throw new TypeError("Unknown setting");
    switch (key) {
      case "name":
        result[key] = input === null ? null : normalizeName(input);
        continue;
      case "scale":
        if (input !== 2 && input !== 3 && input !== 4)
          throw new TypeError("Invalid scale");
        break;
      case "preferredDisplayId":
        if (input !== null && !Number.isSafeInteger(input))
          throw new TypeError("Invalid display");
        break;
      case "volume":
        if (
          typeof input !== "number" ||
          !Number.isInteger(input) ||
          input < 0 ||
          input > 100
        )
          throw new TypeError("Invalid volume");
        break;
      case "corner":
        if (input !== "bottom-left" && input !== "bottom-right")
          throw new TypeError("Invalid corner");
        break;
      case "peekFrequency":
        if (input !== "off" && input !== "occasional" && input !== "frequent")
          throw new TypeError("Invalid peek frequency");
        break;
      default:
        if (typeof input !== "boolean") throw new TypeError("Invalid setting");
    }
    result[key] = input;
  }
  return result;
}

export function decodeSettings(value: unknown): UserSettings | null {
  if (
    !value ||
    typeof value !== "object" ||
    Array.isArray(value) ||
    !("version" in value) ||
    value.version !== 1
  )
    return null;
  try {
    const { version: _version, ...fields } = value;
    void _version;
    const patch = validateSettingsPatch({ reducedMotion: false, ...fields });
    if (Object.keys(patch).length !== Object.keys(defaultSettings()).length)
      return null;
    return { ...defaultSettings(), ...patch };
  } catch {
    return null;
  }
}
