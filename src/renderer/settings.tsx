import { useEffect, useState, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import "./settings.css";
import type { PeekFrequency } from "../core/movement/edges";
import { ContentSettingsPanel } from "./content-settings";
import { normalizeName } from "../core/settings";

function Clover() {
  return (
    <svg
      className="clover"
      viewBox="0 0 16 16"
      aria-hidden="true"
      shapeRendering="crispEdges"
    >
      <path
        fill="#55752f"
        d="M6 1h4v1h1v4h-1v1h2V5h3v1h1v4h-1v1h-4v-1h-1v2H9v2H8v2H6v-2h1v-3H5v1H2v-1H1V7h1V6h4v1h1V6H5V2h1z"
      />
      <path
        fill="#7fa43f"
        d="M6 2h4v3H9v3H7V5H6zm-4 5h4v1h1v2H5v1H2zm9-1h3v1h1v3h-4V9H9V8h2z"
      />
      <path
        fill="#aacb55"
        d="M6 2h2v1H7v2H6zM2 7h3v1H3v2H2zM11 6h3v1h-2v1h-1z"
      />
      <path fill="#6f6030" d="M8 11h1v2H8v2H7v-1H6v1h1v1H6v-2h1v-2h1z" />
    </svg>
  );
}

function SettingRow({
  label,
  description,
  children,
}: {
  label: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <div className="setting-row">
      <div className="setting-copy">
        <h3>{label}</h3>
        <p>{description}</p>
      </div>
      {children}
    </div>
  );
}

function Settings() {
  const [state, setState] = useState<CompanionState | null>(null);
  const [nameDraft, setNameDraft] = useState("");
  const [changing, setChanging] = useState(false);
  const [quitting, setQuitting] = useState(false);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [previewClips, setPreviewClips] = useState<string[]>([]);
  const [selection, setSelection] = useState("");
  const [playing, setPlaying] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    window.companion.preview
      ?.getClips()
      .then((result) => {
        if (!active) return;
        setPreviewClips(result.clips);
        setSelection(result.selected ?? "");
        setPlaying(result.selected);
      })
      .catch(() => {
        if (active) setError("Could not load animation previews.");
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    let receivedUpdate = false;
    const unsubscribe = window.companion.onStateChange((next) => {
      receivedUpdate = true;
      if (active) setState(next);
    });
    window.companion
      .getState()
      .then((next) => {
        if (active && !receivedUpdate) setState(next);
      })
      .catch(() => {
        if (active && !receivedUpdate)
          setError("Could not load companion settings. Please try again.");
      });
    return () => {
      active = false;
      unsubscribe();
    };
  }, [attempt]);

  async function updateSetting(
    action: () => Promise<unknown>,
    message: string,
  ) {
    setChanging(true);
    setError("");
    try {
      await action();
    } catch {
      setError(message);
    } finally {
      setChanging(false);
    }
  }

  const petName = state?.name ?? "Mallow";
  useEffect(() => {
    document.title = `${petName} settings`;
    setNameDraft(state?.name ?? "");
  }, [state?.name, petName]);

  function patchSettings(
    patch: Parameters<typeof window.companion.updateSettings>[0],
  ) {
    return updateSetting(async () => {
      setState(await window.companion.updateSettings(patch));
    }, "Could not save your setting. Please try again.");
  }

  const unavailable = !state || changing || quitting;

  function toggle(
    label: string,
    description: string,
    checked: boolean,
    action: () => void,
    disabled = false,
  ) {
    return (
      <SettingRow label={label} description={description}>
        <button
          type="button"
          className="switch"
          role="switch"
          aria-label={label}
          aria-checked={checked}
          disabled={unavailable || disabled}
          onClick={action}
        >
          <span className="switch-thumb" />
        </button>
      </SettingRow>
    );
  }

  const trimmedName = nameDraft.trim();
  let validName = false;
  try {
    normalizeName(nameDraft);
    validName = true;
  } catch {
    /* Show the input guidance. */
  }

  async function playSoundSample() {
    if (!state || state.muted || state.volume === 0) return;
    const audio = new AudioContext();
    try {
      await audio.resume();
      const tone = audio.createOscillator();
      const gain = audio.createGain();
      tone.type = "sine";
      tone.frequency.setValueAtTime(660, audio.currentTime);
      tone.frequency.setValueAtTime(880, audio.currentTime + 0.12);
      gain.gain.setValueAtTime(0, audio.currentTime);
      gain.gain.linearRampToValueAtTime(
        (state.volume / 100) * 0.08,
        audio.currentTime + 0.03,
      );
      gain.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + 0.3);
      tone.connect(gain).connect(audio.destination);
      const ended = new Promise<void>((resolve) =>
        tone.addEventListener("ended", () => resolve(), { once: true }),
      );
      tone.start();
      tone.stop(audio.currentTime + 0.32);
      await ended;
    } finally {
      await audio.close();
    }
  }

  async function quit() {
    setQuitting(true);
    setError("");
    try {
      await window.companion.quit();
    } catch {
      setError(`Could not quit ${petName}. Please try again.`);
      setQuitting(false);
    }
  }

  return (
    <main className="settings">
      <header className="settings-header">
        <div className="brand-icon">
          <Clover />
        </div>
        <div>
          <h1>{petName}</h1>
          <p>Desktop companion settings</p>
        </div>
      </header>

      <div className="introduction">
        <p className="intro-details">
          {state ? (
            <>
              {petName} is{" "}
              <strong>
                {state.activity === "hidden"
                  ? "resting off-screen"
                  : state.activity === "paused"
                    ? "paused"
                    : state.activity === "reminder"
                      ? "showing a reminder"
                      : state.activity === "fact"
                        ? "sharing a fact"
                        : state.activity === "preview"
                          ? "previewing an animation"
                          : state.activity === "standing"
                            ? "awake"
                            : state.activity === "walking"
                              ? "walking"
                              : state.activity === "playing"
                                ? "playing"
                                : state.activity === "peeking"
                                  ? "peeking"
                                  : state.activity === "affection"
                                    ? "enjoying your company"
                                    : state.activity === "transition"
                                      ? "getting comfortable"
                                      : state.activity === "seated"
                                        ? "sitting"
                                        : state.activity === "waking"
                                          ? "waking up"
                                          : "sleeping"}
              </strong>
              , feeling {state.mood}.
            </>
          ) : (
            `${petName} lives on your desktop.`
          )}{" "}
          Use the tray icon to reopen settings.
        </p>
      </div>

      {state && (
        <section className="surface-settings" aria-labelledby="adoption-title">
          <h2 id="adoption-title">
            {state.name ? "Your companion" : "Choose your companion's name"}
          </h2>
          <form
            className="name-form"
            onSubmit={(event) => {
              event.preventDefault();
              if (validName) void patchSettings({ name: trimmedName });
            }}
          >
            <label htmlFor="pet-name">Pet name</label>
            <div className="preview-actions">
              <input
                id="pet-name"
                value={nameDraft}
                maxLength={1024}
                placeholder="Choose a name"
                disabled={unavailable}
                onChange={(event) => setNameDraft(event.target.value)}
                required
                aria-describedby="name-help"
              />
              <button
                className="quit-button"
                disabled={
                  unavailable || !validName || trimmedName === state.name
                }
              >
                {state.name ? "Rename" : "Adopt"}
              </button>
            </div>
            <p id="name-help">
              Choose a name with 1 to 32 characters. You can rename your
              companion anytime.
            </p>
          </form>
        </section>
      )}

      <section className="surface-settings" aria-labelledby="surface-title">
        <h2 id="surface-title">Desktop companion</h2>
        <div className="setting-row">
          <div className="setting-copy">
            <h3 id="visibility-label">Show pet</h3>
            <p id="visibility-description">
              Keep {petName} visible on your desktop.
            </p>
          </div>
          <button
            type="button"
            className="switch"
            role="switch"
            aria-checked={state?.visible ?? false}
            aria-labelledby="visibility-label"
            aria-describedby="visibility-description"
            disabled={unavailable}
            onClick={() =>
              state &&
              void updateSetting(
                () => window.companion.setVisibility(!state.visible),
                "Could not change pet visibility. Please try again.",
              )
            }
          >
            <span className="switch-thumb" />
          </button>
        </div>
        {toggle(
          "Pause pet",
          "Pause animation, movement and content.",
          state?.paused ?? false,
          () => void patchSettings({ paused: !state?.paused }),
        )}
        {toggle(
          "Reduced motion",
          "Keep your companion stationary with gentle animations.",
          state?.reducedMotion ?? false,
          () => void patchSettings({ reducedMotion: !state?.reducedMotion }),
        )}
        {toggle(
          "Always on top",
          "Keep your companion above other windows.",
          state?.alwaysOnTop ?? false,
          () => void patchSettings({ alwaysOnTop: !state?.alwaysOnTop }),
        )}
        <SettingRow
          label="Pet size"
          description="Choose the size of your companion."
        >
          <select
            className="peek-frequency"
            aria-label="Pet size"
            disabled={unavailable}
            value={state?.scale ?? 3}
            onChange={(event) =>
              void patchSettings({
                scale: Number(event.target.value) as 2 | 3 | 4,
              })
            }
          >
            <option value="2">Small</option>
            <option value="3">Medium</option>
            <option value="4">Large</option>
          </select>
        </SettingRow>
        <SettingRow
          label="Preferred monitor"
          description="Choose the desktop where your companion lives."
        >
          <select
            className="peek-frequency monitor-select"
            aria-label="Preferred monitor"
            disabled={unavailable}
            value={state?.preferredDisplayId ?? ""}
            onChange={(event) =>
              void patchSettings({
                preferredDisplayId:
                  event.target.value === "" ? null : Number(event.target.value),
              })
            }
          >
            <option value="">Primary (auto)</option>
            {state?.preferredDisplayId !== null &&
              state?.preferredDisplayId !== undefined &&
              !state.displays.some(
                (display) => display.id === state.preferredDisplayId,
              ) && (
                <option value={state.preferredDisplayId}>
                  Unavailable (using primary)
                </option>
              )}
            {state?.displays.map((display) => (
              <option key={display.id} value={display.id}>
                {display.label}
              </option>
            ))}
          </select>
        </SettingRow>
        <div className="corner-setting">
          <h3 id="corner-label">Desktop corner</h3>
          <div
            className="corner-options"
            role="group"
            aria-labelledby="corner-label"
          >
            {(["bottom-left", "bottom-right"] as const).map((corner) => (
              <button
                key={corner}
                type="button"
                className="corner-option"
                aria-pressed={state?.corner === corner}
                disabled={unavailable}
                onClick={() =>
                  void updateSetting(
                    () => window.companion.setCorner(corner),
                    `Could not move ${petName}. Please try again.`,
                  )
                }
              >
                <span
                  className={`corner-preview ${corner}`}
                  aria-hidden="true"
                />
                {corner === "bottom-left" ? "Bottom left" : "Bottom right"}
              </button>
            ))}
          </div>
          <button
            type="button"
            className="quit-button reset-position"
            disabled={unavailable}
            onClick={() =>
              void updateSetting(
                () => window.companion.resetPosition(),
                `Could not reset ${petName}'s position. Please try again.`,
              )
            }
          >
            Reset position
          </button>
        </div>
        {window.companion.setOutline && (
          <div className="setting-row">
            <div className="setting-copy">
              <h3 id="outline-label">Show surface outline</h3>
              <p id="outline-description">
                Show the window, body bounds and pivot.
              </p>
            </div>
            <button
              type="button"
              className="switch"
              role="switch"
              aria-checked={state?.outline ?? false}
              aria-labelledby="outline-label"
              aria-describedby="outline-description"
              disabled={unavailable}
              onClick={() =>
                state &&
                void updateSetting(
                  () => window.companion.setOutline!(!state.outline),
                  "Could not update the surface outline. Please try again.",
                )
              }
            >
              <span className="switch-thumb" />
            </button>
          </div>
        )}
      </section>

      <section className="surface-settings" aria-labelledby="play-title">
        <h2 id="play-title">Play and focus</h2>
        <div className="setting-row">
          <div className="setting-copy">
            <h3 id="cursor-play-label">Cursor play</h3>
            <p id="cursor-play-description">
              {petName} can notice your pointer when you're idle.
            </p>
          </div>
          <button
            type="button"
            className="switch"
            role="switch"
            aria-checked={state?.cursorPlay ?? false}
            aria-labelledby="cursor-play-label"
            aria-describedby="cursor-play-description"
            disabled={unavailable}
            onClick={() =>
              state &&
              void updateSetting(
                () => window.companion.setCursorPlay(!state.cursorPlay),
                "Could not update cursor play. Please try again.",
              )
            }
          >
            <span className="switch-thumb" />
          </button>
        </div>
        {toggle(
          "Pounce at pointer",
          "Allow playful pounces during cursor play.",
          state?.pounceEnabled ?? false,
          () => void patchSettings({ pounceEnabled: !state?.pounceEnabled }),
        )}
        <div className="setting-row">
          <div className="setting-copy">
            <h3 id="focus-mode-label">Focus mode</h3>
            <p id="focus-mode-description">
              Pause pointer play, affection interactions and edge peeks while
              you work.{" "}
              {state?.focusShortcut
                ? `Shortcut: ${state.focusShortcut}.`
                : "Keyboard shortcut unavailable."}
            </p>
          </div>
          <button
            type="button"
            className="switch"
            role="switch"
            aria-checked={state?.focusMode ?? false}
            aria-labelledby="focus-mode-label"
            aria-describedby="focus-mode-description"
            disabled={unavailable}
            onClick={() =>
              state &&
              void updateSetting(
                () => window.companion.setFocusMode(!state.focusMode),
                "Could not update focus mode. Please try again.",
              )
            }
          >
            <span className="switch-thumb" />
          </button>
        </div>
        <div className="setting-row">
          <div className="setting-copy">
            <h3 id="click-reactions-label">Affection interactions</h3>
            <p id="click-reactions-description">
              Allow body clicks, kisses and belly rubs.
            </p>
          </div>
          <button
            type="button"
            className="switch"
            role="switch"
            aria-checked={state?.clickReactions ?? false}
            aria-labelledby="click-reactions-label"
            aria-describedby="click-reactions-description"
            disabled={unavailable}
            onClick={() =>
              state &&
              void updateSetting(
                () => window.companion.setClickReactions(!state.clickReactions),
                "Could not update affection interactions. Please try again.",
              )
            }
          >
            <span className="switch-thumb" />
          </button>
        </div>
        <div className="setting-row">
          <div className="setting-copy">
            <h3 id="peek-frequency-label">Edge peeks</h3>
            <p id="peek-frequency-description">
              {petName} may peek when first shown if enabled. Occasional peeks
              happen at most once every 2 minutes, frequent peeks once every
              minute.
            </p>
          </div>
          <select
            className="peek-frequency"
            aria-labelledby="peek-frequency-label"
            aria-describedby="peek-frequency-description"
            value={state?.peekFrequency ?? "off"}
            disabled={unavailable}
            onChange={(event) => {
              const frequency = event.target.value as PeekFrequency;
              void updateSetting(
                () => window.companion.setPeekFrequency(frequency),
                "Could not update edge peeks. Please try again.",
              );
            }}
          >
            <option value="off">Off</option>
            <option value="occasional">Occasional</option>
            <option value="frequent">Frequent</option>
          </select>
        </div>
      </section>

      <section className="surface-settings" aria-labelledby="preferences-title">
        <h2 id="preferences-title">Sound and startup</h2>
        {toggle(
          "Mute",
          "Silence companion sounds.",
          state?.muted ?? false,
          () => void patchSettings({ muted: !state?.muted }),
        )}
        <SettingRow label="Volume" description="Adjust companion sound volume.">
          <select
            aria-label="Volume"
            className="peek-frequency"
            disabled={unavailable}
            value={state?.volume ?? 0}
            onChange={(event) =>
              void patchSettings({ volume: Number(event.target.value) })
            }
          >
            {Array.from({ length: 101 }, (_, volume) => (
              <option key={volume} value={volume}>
                {volume}%
              </option>
            ))}
          </select>
        </SettingRow>
        <div className="setting-row">
          <div className="setting-copy">
            <h3>Sound preview</h3>
            <p>Preview the current volume with a soft chime.</p>
          </div>
          <button
            type="button"
            className="quit-button"
            disabled={unavailable || state?.muted || !state?.volume}
            onClick={() =>
              void updateSetting(
                playSoundSample,
                "Could not play the sound preview.",
              )
            }
          >
            Play sample
          </button>
        </div>
        {toggle(
          "Launch at login",
          state?.loginSupported
            ? "Start your companion when you sign in."
            : "Available in the installed Windows app.",
          state?.launchAtLogin ?? false,
          () => void patchSettings({ launchAtLogin: !state?.launchAtLogin }),
          !state?.loginSupported,
        )}
      </section>

      <ContentSettingsPanel
        reminderControl={toggle(
          "Show reminders",
          "Allow reminder cards to appear when due.",
          state?.remindersEnabled ?? false,
          () =>
            void patchSettings({ remindersEnabled: !state?.remindersEnabled }),
        )}
      />
      {window.companion.preview && previewClips.length > 0 && (
        <section className="preview-setting" aria-labelledby="preview-title">
          <h2 id="preview-title">Animation preview</h2>
          <label htmlFor="preview-clip">Choose an animation</label>
          <div className="preview-actions">
            <select
              id="preview-clip"
              value={selection}
              onChange={(event) => setSelection(event.target.value)}
              disabled={unavailable}
            >
              <option value="">Automatic routine</option>
              {previewClips.map((id) => (
                <option value={id} key={id}>
                  {id.replaceAll("_", " ")}
                </option>
              ))}
            </select>
            <button
              type="button"
              className="quit-button"
              disabled={unavailable}
              onClick={() =>
                void updateSetting(async () => {
                  const value = await window.companion.preview!.play(
                    selection || null,
                  );
                  setPlaying(value);
                }, "Could not play animation.")
              }
            >
              Play
            </button>
          </div>
          <p role="status">
            {state?.paused
              ? "Pet paused"
              : playing
                ? `Selected: ${playing.replaceAll("_", " ")}`
                : state?.visible
                  ? "Automatic routine running"
                  : "Automatic routine when shown"}
          </p>
          <div
            className="affection-debug"
            aria-label="Test affection interactions"
            role="group"
          >
            {(
              [
                ["kiss-left", "Kiss left"],
                ["kiss-right", "Kiss right"],
                ["belly", "Belly invitation"],
              ] as const
            ).map(([kind, label]) => (
              <button
                key={kind}
                type="button"
                className="quit-button"
                disabled={
                  unavailable ||
                  playing !== null ||
                  !state?.visible ||
                  !state.clickReactions ||
                  state.focusMode
                }
                onClick={() =>
                  void updateSetting(
                    () => window.companion.preview!.triggerAffection(kind),
                    "Could not start affection interaction.",
                  )
                }
              >
                {label}
              </button>
            ))}
          </div>
          <div
            className="affection-debug"
            role="group"
            aria-label="Test edge peeks"
          >
            {(["left", "right", "bottom"] as const).map((edge) => (
              <button
                key={edge}
                type="button"
                className="quit-button"
                disabled={
                  unavailable ||
                  playing !== null ||
                  !state?.visible ||
                  state.focusMode
                }
                onClick={() =>
                  void updateSetting(
                    () => window.companion.preview!.triggerEdge(edge),
                    "Could not start edge peek.",
                  )
                }
              >
                Peek {edge}
              </button>
            ))}
          </div>
        </section>
      )}

      {error && (
        <p className="error-message" role="alert">
          {error}
          {!state && (
            <button
              type="button"
              className="retry-button"
              onClick={() => {
                setError("");
                setAttempt((previous) => previous + 1);
              }}
            >
              Retry
            </button>
          )}
        </p>
      )}

      <footer className="settings-footer">
        <button
          className="quit-button"
          type="button"
          disabled={quitting || changing}
          onClick={() => void quit()}
        >
          {quitting ? "Quitting…" : `Quit ${petName}`}
        </button>
      </footer>
    </main>
  );
}

const root = document.getElementById("root");

if (root) {
  createRoot(root).render(<Settings />);
}
