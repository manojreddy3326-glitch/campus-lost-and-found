import Icon from "./Icon";
import ItemCard from "./ItemCard";

export default function Dashboard({
  user,
  data,
  stats,
  adminItems = [],
  loading,
  onReviewClaim,
  onDeleteItem,
  onStatusChange,
  onRefresh,
}) {
  const items = data?.items || [];
  const claims = data?.claims || [];
  const isAdmin = user?.role === "admin";

  const maxCategory = stats ? Math.max(...Object.values(stats.byCategory || { a: 1 }), 1) : 1;

  return (
    <section className="content-page page-enter">
      <header className="page-heading">
        <div>
          <span className="pill pill--live">
            <span className="pill__dot" />
            {isAdmin ? "Admin" : "Student"} dashboard
          </span>
          <h1>Hello, {user?.role === "admin" ? "Admin" : user?.name?.split(" ")[0]}</h1>
          <p>Track your listings, review claims and see what is happening on campus.</p>
        </div>
        <button type="button" className="ghost-btn" onClick={onRefresh}>
          <Icon name="clock" size={16} />
          Refresh
        </button>
      </header>

      {isAdmin && stats ? (
        <div className="stat-grid">
          {[
            ["Total listings", stats.totalItems, "grid"],
            ["Lost", stats.lostItems, "search"],
            ["Found", stats.foundItems, "bag"],
            ["Pending claims", stats.pendingClaims, "inbox"],
            ["Registered users", stats.registeredUsers, "user"],
            ["Returned", stats.returnedItems, "check"],
          ].map(([label, value, icon]) => (
            <div key={label} className="stat-card glass">
              <span className="stat-card__icon">
                <Icon name={icon} size={16} />
              </span>
              <strong>{value}</strong>
              <small>{label}</small>
            </div>
          ))}
        </div>
      ) : null}

      {isAdmin && stats ? (
        <div className="chart-card glass">
          <h2>Listings by category</h2>
          <div className="chart">
            {Object.entries(stats.byCategory || {}).map(([label, value]) => (
              <div key={label} className="chart__row">
                <span className="chart__label">{label}</span>
                <div className="chart__track">
                  <div className="chart__bar" style={{ width: `${(value / maxCategory) * 100}%` }} />
                </div>
                <span className="chart__value">{value}</span>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      {isAdmin ? (
        <div className="panel glass">
          <header className="panel__head">
            <h2>All listings</h2>
            <span className="chip chip--soft">{adminItems.length}</span>
          </header>

          {adminItems.length === 0 ? (
            <p className="muted">No listings yet.</p>
          ) : (
            <ul className="admin-list">
              {adminItems.map((item) => (
                <li key={item._id} className="admin-row">
                  <div className="admin-row__main">
                    <strong>{item.title}</strong>
                    <small>
                      {item.category} · {item.location} · posted by {item.ownerName}
                    </small>
                  </div>
                  <span className={`tag ${item.status === "Lost" ? "tag--lost" : "tag--found"}`}>
                    {item.status}
                  </span>
                  <select
                    value={item.resolution || "Open"}
                    onChange={(event) => onStatusChange(item, event.target.value)}
                    aria-label={`Status of ${item.title}`}
                  >
                    <option value="Open">Open</option>
                    <option value="Claimed">Claimed</option>
                    <option value="Returned">Returned</option>
                  </select>
                  <button
                    type="button"
                    className="ghost-btn ghost-btn--tiny ghost-btn--danger"
                    onClick={() => onDeleteItem(item)}
                  >
                    <Icon name="close" size={14} />
                    Delete
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : null}

      <div className="panel glass">
        <header className="panel__head">
          <h2>{isAdmin ? "My own listings" : "My listings"}</h2>
          <span className="chip chip--soft">{items.length}</span>
        </header>

        {loading ? (
          <p className="muted">Loading your listings...</p>
        ) : items.length === 0 ? (
          <p className="muted">You have not posted anything yet.</p>
        ) : (
          <div className="grid grid--compact">
            {items.map((item, index) => (
              <div key={item._id} className="stack">
                <ItemCard item={item} index={index} />
                <button
                  type="button"
                  className="ghost-btn ghost-btn--tiny ghost-btn--danger"
                  onClick={() => onDeleteItem(item)}
                >
                  <Icon name="close" size={14} />
                  Delete listing
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="panel glass">
        <header className="panel__head">
          <h2>{isAdmin ? "All claims" : "My claims"}</h2>
          <span className="chip chip--soft">{claims.length}</span>
        </header>

        {claims.length === 0 ? (
          <p className="muted">No claims yet.</p>
        ) : (
          <ul className="claim-list">
            {claims.map((claim) => (
              <li key={claim._id} className="claim-item">
                <div>
                  <strong>{claim.itemTitle}</strong>
                  <p>{claim.message}</p>
                  <small>
                    {claim.claimantName} · {new Date(claim.createdAt).toLocaleString("en-IN")}
                  </small>
                </div>
                <div className="claim-item__side">
                  <span
                    className={`tag ${
                      claim.status === "Approved"
                        ? "tag--found"
                        : claim.status === "Rejected"
                        ? "tag--lost"
                        : "tag--pending"
                    }`}
                  >
                    {claim.status}
                  </span>
                  {claim.status === "Pending" && isAdmin ? (
                    <div className="claim-item__actions">
                      <button
                        type="button"
                        className="ghost-btn ghost-btn--tiny"
                        onClick={() => onReviewClaim(claim, "Approved")}
                      >
                        <Icon name="check" size={14} />
                        Approve
                      </button>
                      <button
                        type="button"
                        className="ghost-btn ghost-btn--tiny ghost-btn--danger"
                        onClick={() => onReviewClaim(claim, "Rejected")}
                      >
                        <Icon name="close" size={14} />
                        Reject
                      </button>
                    </div>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
