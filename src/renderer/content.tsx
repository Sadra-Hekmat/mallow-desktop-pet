import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import type { ContentAction, ContentCard } from "../core/content/presentation";
import "./content.css";

function Card() {
  const [card, setCard] = useState<ContentCard | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    let received = false;
    const unsubscribe = window.contentCard.onChange((next) => {
      received = true;
      setCard(next);
      setBusy(false);
      setError("");
    });
    void window.contentCard.get().then((next) => {
      if (!received) setCard(next);
    });
    return unsubscribe;
  }, []);
  async function act(action: ContentAction) {
    if (!card || busy) return;
    setBusy(true);
    setError("");
    try {
      if (!(await window.contentCard.act(card.id, action)))
        setError("This card is no longer active.");
    } catch {
      setError("Could not save your choice. Please try again.");
    } finally {
      setBusy(false);
    }
  }
  if (!card) return null;
  return (
    <main className="card" aria-labelledby="card-title">
      <div className="eyebrow">
        {card.kind === "reminder"
          ? card.quiet
            ? "Earlier reminder"
            : "Reminder"
          : "A little fun fact"}
      </div>
      {card.petName && <p className="source">From {card.petName}</p>}
      <h1 id="card-title">
        {card.kind === "reminder" ? card.title : card.text}
      </h1>
      {card.kind === "reminder" && card.note && (
        <p className="note">{card.note}</p>
      )}
      {card.kind === "fact" && <p className="source">Source: {card.source}</p>}
      <div className="actions">
        {card.kind === "reminder" ? (
          <>
            <button
              className="primary"
              disabled={busy}
              onClick={() => void act("done")}
            >
              Done
            </button>
            <button disabled={busy} onClick={() => void act("snooze5")}>
              Snooze 5 min
            </button>
            <button disabled={busy} onClick={() => void act("dismiss")}>
              Dismiss
            </button>
          </>
        ) : (
          <button
            className="primary"
            disabled={busy}
            onClick={() => void act("close")}
          >
            Lovely!
          </button>
        )}
      </div>
      {error && <p role="alert">{error}</p>}
    </main>
  );
}
createRoot(document.getElementById("root")!).render(<Card />);
