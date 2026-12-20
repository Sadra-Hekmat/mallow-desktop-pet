import { useState } from "react";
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
  const [outlineVisible, setOutlineVisible] = useState(false);
  const [changingOutline, setChangingOutline] = useState(false);
  const [quitting, setQuitting] = useState(false);
  const [error, setError] = useState("");

  async function toggleOutline() {
    setChangingOutline(true);
    setError("");
    try {
      const visible = await window.companion.setOutline(!outlineVisible);
      setOutlineVisible(visible);
    } catch {
      setError("Could not update the surface outline. Please try again.");
    } finally {
      setChangingOutline(false);
    }
  }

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

      <section className="introduction" aria-labelledby="welcome-title">
        <div className="intro-details">
          <h2 id="welcome-title">A little space to grow</h2>
          <p>
            Your companion’s transparent desktop surface is ready. It stays
            empty while we bring our pixel cat to life.
          </p>
        </div>
        <p className="naming-note">
          Mallow is a working name. You can choose your own later.
        </p>
      </section>

      <section className="surface-settings" aria-labelledby="surface-title">
        <h2 id="surface-title">Desktop surface</h2>
        <div className="setting-row">
          <div className="setting-copy">
            <h3 id="outline-label">Show surface outline</h3>
            <p id="outline-description">
              Temporarily draw a dashed border around the empty surface.
            </p>
          </div>
          <button
            type="button"
            className="switch"
            role="switch"
            aria-checked={outlineVisible}
            aria-labelledby="outline-label"
            aria-describedby="outline-description"
            disabled={changingOutline || quitting}
            onClick={() => void toggleOutline()}
          >
            <span className="switch-thumb" />
          </button>
        </div>
      </section>

      {error && (
        <p className="error-message" role="alert">
          {error}
        </p>
      )}

      <footer className="settings-footer">
        <button
          className="quit-button"
          type="button"
          disabled={quitting || changingOutline}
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
