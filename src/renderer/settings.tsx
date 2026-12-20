import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import "./settings.css";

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

function Settings() {
  const [state, setState] = useState<CompanionState | null>(null);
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

  const unavailable = !state || changing || quitting;

  async function quit() {
    setQuitting(true);
    setError("");
    try {
      await window.companion.quit();
    } catch {
      setError("Could not quit Mallow. Please try again.");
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
          <h1>Mallow</h1>
          <p>Desktop companion settings</p>
        </div>
      </header>

      <div className="introduction">
        <p className="intro-details">
          {state ? (
            <>
              Mallow is{" "}
              <strong>
                {state.activity === "hidden"
                  ? "resting off-screen"
                  : state.activity === "preview"
                    ? "previewing an animation"
                    : state.activity === "standing"
                      ? "awake"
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
            "Mallow lives on your desktop."
          )}{" "}
          Use the tray icon to reopen settings.
        </p>
      </div>

      <section className="surface-settings" aria-labelledby="surface-title">
        <h2 id="surface-title">Desktop companion</h2>
        <div className="setting-row">
          <div className="setting-copy">
            <h3 id="visibility-label">Show pet</h3>
            <p id="visibility-description">
              Keep Mallow visible on your desktop.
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
                    "Could not move Mallow. Please try again.",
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
            {playing
              ? `Selected: ${playing.replaceAll("_", " ")}`
              : state?.visible
                ? "Automatic routine running"
                : "Automatic routine when shown"}
          </p>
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
          {quitting ? "Quitting…" : "Quit Mallow"}
        </button>
      </footer>
    </main>
  );
}

const root = document.getElementById("root");

if (root) {
  createRoot(root).render(<Settings />);
}
