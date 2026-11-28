import Icon from "./Icon";
import ItemCard from "./ItemCard";

const CATEGORIES = ["All", "Electronics", "Personal Items", "Books & Stationery", "ID Cards", "Keys", "Clothing", "Sports", "Other"];

export default function Listings({
  type,
  items,
  loading,
  error,
  search,
  onSearch,
  location,
  onLocation,
  category,
  onCategory,
  sort,
  onSort,
  user,
  onClaim,
  onPost,
  busy,
  duplicates,
  onDismissDuplicates,
  form,
}) {
  const isAll = type === "All";
  const heading = isAll ? "Search results" : type === "Lost" ? "Things students lost" : "Things students found";
  const blurb = isAll
    ? "Every lost and found listing on campus that matches your search."
    : type === "Lost"
      ? "Search by keyword, category or block. Every listing carries the date it was lost."
      : "Found something? Post it here so the owner can claim it.";

  return (
    <section className="content-page page-enter">
      <header className="page-heading">
        <div>
          <span className={`pill ${isAll ? "" : type === "Lost" ? "pill--lost" : "pill--found"}`}>
            {isAll ? "All listings" : type === "Lost" ? "Lost reports" : "Found reports"}
          </span>
          <h1>{heading}</h1>
          <p>{blurb}</p>
        </div>

        <div className="page-heading__stats glass">
          <strong>{items.length}</strong>
          <span>{isAll ? "matching" : type === "Lost" ? "lost" : "found"} listings</span>
        </div>
      </header>

      <div className={`layout ${form ? "" : "layout--full"}`}>
        <div className="layout__main">
          <div className="toolbar glass">
            <label className="search-field">
              <Icon name="search" size={17} />
              <input
                value={search}
                onChange={(event) => onSearch(event.target.value)}
                placeholder="Search item, description or location"
                aria-label="Search listings"
              />
              {search ? (
                <button type="button" className="icon-btn icon-btn--tiny" onClick={() => onSearch("")}>
                  <Icon name="close" size={14} />
                </button>
              ) : null}
            </label>

            <label className="search-field search-field--location">
              <Icon name="pin" size={17} />
              <input
                value={location}
                onChange={(event) => onLocation(event.target.value)}
                placeholder="Filter by location"
                aria-label="Filter by location"
              />
              {location ? (
                <button type="button" className="icon-btn icon-btn--tiny" onClick={() => onLocation("")}>
                  <Icon name="close" size={14} />
                </button>
              ) : null}
            </label>

            <button
              type="button"
              className="ghost-btn ghost-btn--tiny"
              onClick={() => onSort(sort === "newest" ? "oldest" : "newest")}
            >
              <Icon name="clock" size={15} />
              {sort === "newest" ? "Newest first" : "Oldest first"}
            </button>
          </div>

          <div className="chip-row">
            {CATEGORIES.map((option) => (
              <button
                key={option}
                type="button"
                className={`chip ${category === option ? "is-active" : ""}`}
                onClick={() => onCategory(option)}
              >
                {option}
              </button>
            ))}
          </div>

          {error ? <p className="notice notice--error">{error}</p> : null}

          {loading ? (
            <div className="grid">
              {[0, 1, 2, 3].map((key) => (
                <div key={key} className="item-card skeleton" />
              ))}
            </div>
          ) : items.length === 0 ? (
            <div className="empty glass">
              <span className="empty__icon">
                <Icon name="inbox" size={22} />
              </span>
              <h3>No {isAll ? "" : `${type.toLowerCase()} `}items match</h3>
              <p>Try a different keyword or clear the category filter.</p>
            </div>
          ) : (
            <div className="grid">
              {items.map((item, index) => (
                <ItemGridItem
                  key={item._id}
                  item={item}
                  index={index}
                  onClaim={onClaim}
                  canClaim={Boolean(user) && item.owner !== user?.id && item.resolution === "Open"}
                />
              ))}
            </div>
          )}
        </div>

        {form ? <aside className="layout__side">{form}</aside> : null}
      </div>
    </section>
  );
}

// Local wrapper keeps Listings readable.

function ItemGridItem({ item, index, onClaim, canClaim }) {
  return <ItemCard item={item} index={index} onClaim={onClaim} canClaim={canClaim} />;
}
