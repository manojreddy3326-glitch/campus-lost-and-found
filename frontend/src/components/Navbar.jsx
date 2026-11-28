import { useEffect, useState } from "react";
import Icon from "./Icon";

const LINKS = [
  { id: "home", label: "Home", icon: "grid" },
  { id: "lost", label: "Lost", icon: "search" },
  { id: "found", label: "Found", icon: "bag" },
];

export default function Navbar({ page, onNavigate, user, onLogout }) {
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <>
    <header className={`navbar ${scrolled ? "navbar--scrolled" : ""}`}>
      <button className="brand" onClick={() => onNavigate("home")} type="button">
        <span className="brand__mark">
          <Icon name="spark" size={18} />
        </span>
        <span className="brand__text">
          <strong>Campus Find</strong>
          <small>Sai University</small>
        </span>
      </button>

      <nav className="segmented" aria-label="Primary">
        {LINKS.map((link) => (
          <button
            key={link.id}
            type="button"
            className={`segmented__item ${page === link.id ? "is-active" : ""}`}
            onClick={() => onNavigate(link.id)}
          >
            <Icon name={link.icon} size={16} />
            <span>{link.label}</span>
          </button>
        ))}
      </nav>

      <div className="navbar__actions">
        {user ? (
          <>
            <button
              type="button"
              className={`ghost-btn ${page === "dashboard" ? "is-active" : ""}`}
              onClick={() => onNavigate("dashboard")}
            >
              <Icon name="user" size={16} />
              <span>{user.name.split(" ")[0]}</span>
            </button>
            <button type="button" className="icon-btn" onClick={onLogout} aria-label="Log out">
              <Icon name="logout" size={16} />
            </button>
          </>
        ) : (
          <>
            <button type="button" className="ghost-btn" onClick={() => onNavigate("login")}>
              Log in
            </button>
            <button type="button" className="primary-btn primary-btn--sm" onClick={() => onNavigate("register")}>
              Sign up
            </button>
          </>
        )}
      </div>
    </header>

      <nav className="tabbar" aria-label="Mobile">
        {[...LINKS, { id: user ? "dashboard" : "login", label: user ? "Account" : "Log in", icon: "user" }].map(
          (link) => (
            <button
              key={link.id}
              type="button"
              className={`tabbar__item ${page === link.id ? "is-active" : ""}`}
              onClick={() => onNavigate(link.id)}
            >
              <Icon name={link.icon} size={20} />
              <span>{link.label}</span>
            </button>
          )
        )}
      </nav>
    </>
  );
}
