import { useRef, useState } from "react";
import Icon from "./Icon";

/**
 * 3D hero: a CSS 3D stage (perspective + preserve-3d) holding several
 * floating glass panels at different Z depths. The whole stage tilts with
 * the pointer, and each panel keeps drifting on its own timeline, which
 * gives real parallax instead of a flat animation.
 */
export default function Hero3D({ onExplore, onReport, total = 0 }) {
  const stageRef = useRef(null);
  const [tilt, setTilt] = useState({ x: 0, y: 0 });
  const [active, setActive] = useState(false);

  const handleMove = (event) => {
    const rect = stageRef.current.getBoundingClientRect();
    const px = (event.clientX - rect.left) / rect.width - 0.5;
    const py = (event.clientY - rect.top) / rect.height - 0.5;
    setActive(true);
    setTilt({ x: (-py * 12).toFixed(2), y: (px * 16).toFixed(2) });
  };

  const reset = () => {
    setActive(false);
    setTilt({ x: 0, y: 0 });
  };

  return (
    <section className="hero">
      <div className="hero__copy page-enter">
        <span className="pill pill--live">
          <span className="pill__dot" />
          Live across campus
        </span>

        <h1 className="hero__title">
          Lost something?
          <br />
          <span className="hero__title-gradient">Find it on campus.</span>
        </h1>

        <p className="hero__subtitle">
          One searchable lost and found network for Sai University. Report an item with
          its date and a photo, search every block, and claim what is yours — no waiting
          at the security desk.
        </p>

        <div className="hero__actions">
          <button type="button" className="primary-btn" onClick={onReport}>
            <Icon name="plus" size={18} />
            Report an item
          </button>
          <button type="button" className="glass-btn" onClick={onExplore}>
            <Icon name="search" size={18} />
            Browse listings
          </button>
        </div>

        <dl className="hero__stats">
          <div>
            <dt>Listings live</dt>
            <dd>{String(total).padStart(2, "0")}</dd>
          </div>
          <div>
            <dt>Categories</dt>
            <dd>08</dd>
          </div>
          <div>
            <dt>Blocks covered</dt>
            <dd>09</dd>
          </div>
        </dl>
      </div>

      <div
        className={`stage ${active ? "is-active" : ""}`}
        ref={stageRef}
        onPointerMove={handleMove}
        onPointerLeave={reset}
        aria-hidden="true"
      >
        <div
          className="stage__inner"
          style={{ transform: `rotateX(${tilt.x}deg) rotateY(${tilt.y}deg)` }}
        >
          <div className="stage__glow" />
          <div className="orbit">
            <span className="orbit__dot" />
            <span className="orbit__dot orbit__dot--2" />
          </div>

          <article className="float-card float-card--main">
            <header className="float-card__head">
              <span className="float-card__title">Campus Find</span>
              <span className="tag tag--found">Found</span>
            </header>

            <div className="float-card__search">
              <Icon name="search" size={15} />
              <span>black laptop charger</span>
            </div>

            <ul className="float-card__list">
              <li>
                <span className="mini-icon">
                  <Icon name="bag" size={15} />
                </span>
                <span>
                  <strong>Laptop charger</strong>
                  <small>Library · 2nd floor</small>
                </span>
              </li>
              <li>
                <span className="mini-icon mini-icon--violet">
                  <Icon name="key" size={15} />
                </span>
                <span>
                  <strong>Hostel key</strong>
                  <small>Block 3 · 4 min ago</small>
                </span>
              </li>
            </ul>
          </article>

          <article className="float-card float-card--chip float-card--id">
            <Icon name="card" size={18} />
            <span>ID card</span>
          </article>

          <article className="float-card float-card--chip float-card--key">
            <Icon name="key" size={18} />
            <span>Keys</span>
          </article>

          <article className="float-card float-card--chip float-card--match">
            <Icon name="check" size={16} />
            <span>Match found</span>
          </article>

          <div className="stage__floor" />
        </div>
      </div>
    </section>
  );
}
