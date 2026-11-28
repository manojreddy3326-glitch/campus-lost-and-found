import Icon from "./Icon";

const CATEGORY_ICON = {
  Electronics: "bag",
  "Personal Items": "user",
  "Books & Stationery": "card",
  "ID Cards": "card",
  Keys: "key",
  Clothing: "bag",
  Sports: "spark",
  Other: "inbox",
};

/** "3 hours ago" style label for the server-stamped reportedOn value. */
export const relativeTime = (value) => {
  if (!value) return "Just now";
  const diff = Date.now() - new Date(value).getTime();
  const minutes = Math.round(diff / 60000);

  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} h ago`;
  const days = Math.round(hours / 24);
  if (days < 30) return `${days} d ago`;
  return new Date(value).toLocaleDateString("en-IN");
};

/** "25 Nov 2026" - the date the student said the item was lost / found. */
export const shortDate = (value) => {
  if (!value) return "Not given";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Not given";
  return date.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
};

export default function ItemCard({ item, onClaim, canClaim, index = 0 }) {
  const isLost = item.status === "Lost";
  const dateValue = item.dateReported || item.reportedOn;

  return (
    <article
      className={`item-card glass ${isLost ? "item-card--lost" : "item-card--found"}`}
      style={{ animationDelay: `${Math.min(index, 8) * 70}ms` }}
    >
      {item.image ? (
        <div className="item-card__photo">
          <img src={item.image} alt={item.title} loading="lazy" />
        </div>
      ) : null}

      <div className="item-card__top">
        <span className={`item-card__icon ${isLost ? "is-lost" : "is-found"}`}>
          <Icon name={CATEGORY_ICON[item.category] || "inbox"} size={18} />
        </span>
        <span className={`tag ${isLost ? "tag--lost" : "tag--found"}`}>{item.status}</span>
      </div>

      <h3 className="item-card__title">{item.title}</h3>
      <p className="item-card__desc">{item.description}</p>

      <ul className="item-card__meta">
        <li>
          <Icon name="pin" size={14} />
          {item.location}
        </li>
        <li>
          <Icon name="clock" size={14} />
          {isLost ? "Lost on " : "Found on "}
          {shortDate(dateValue)}
        </li>
      </ul>

      <footer className="item-card__foot">
        <span className="chip chip--soft">{item.category}</span>
        {item.resolution && item.resolution !== "Open" ? (
          <span className="chip chip--state">{item.resolution}</span>
        ) : null}
        {canClaim ? (
          <button type="button" className="ghost-btn ghost-btn--tiny" onClick={() => onClaim(item)}>
            Claim
          </button>
        ) : (
          <span className="item-card__posted">{relativeTime(item.reportedOn)}</span>
        )}
      </footer>
    </article>
  );
}
