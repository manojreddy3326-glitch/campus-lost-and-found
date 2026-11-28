import { useState } from "react";
import Icon from "./Icon";
import { shortDate } from "./ItemCard";

/** iOS-style bottom sheet used to submit a claim. */
export default function ClaimSheet({ item, onClose, onSubmit, busy }) {
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const submit = async (event) => {
    event.preventDefault();
    if (message.trim().length < 10) {
      setError("Please describe why this item is yours (at least 10 characters).");
      return;
    }
    setError("");
    await onSubmit(item, message.trim());
  };

  return (
    <div className="sheet-backdrop" onClick={onClose} role="presentation">
      <div className="sheet glass" onClick={(event) => event.stopPropagation()} role="dialog" aria-modal="true">
        <div className="sheet__grip" />
        <header className="sheet__head">
          <div>
            <span className="tag tag--found">Claim request</span>
            <h2>{item.title}</h2>
            <p>
              <Icon name="pin" size={14} /> {item.location}
              <span className="dot-sep">·</span>
              <Icon name="clock" size={14} />{" "}
              {item.status === "Lost" ? "Lost on " : "Found on "}
              {shortDate(item.dateReported || item.reportedOn)}
            </p>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
            <Icon name="close" size={16} />
          </button>
        </header>

        {item.image ? (
          <div className="sheet__photo">
            <img src={item.image} alt={item.title} />
          </div>
        ) : null}

        <form onSubmit={submit}>
          <div className="field">
            <label htmlFor="claim-message">Why is this yours?</label>
            <textarea
              id="claim-message"
              rows={4}
              value={message}
              onChange={(event) => setMessage(event.target.value)}
              maxLength={500}
              placeholder="Describe a detail only the owner would know — a sticker, engraving, contents..."
            />
          </div>

          {error ? <p className="notice notice--error">{error}</p> : null}

          <button type="submit" className="primary-btn primary-btn--block" disabled={busy}>
            {busy ? "Sending..." : "Send claim"}
          </button>
        </form>
      </div>
    </div>
  );
}
