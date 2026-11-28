import { useCallback, useEffect, useMemo, useState } from "react";
import "./App.css";
import { api, session } from "./api";
import Navbar from "./components/Navbar";
import Hero3D from "./components/Hero3D";
import ItemCard from "./components/ItemCard";
import Listings from "./components/Listings";
import ReportForm from "./components/ReportForm";
import AuthPanel from "./components/AuthPanel";
import Dashboard from "./components/Dashboard";
import ClaimSheet from "./components/ClaimSheet";
import Icon from "./components/Icon";

export default function App() {
  const [page, setPage] = useState("home");
  const [user, setUser] = useState(session.getUser());

  const [items, setItems] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const [search, setSearch] = useState("");
  const [location, setLocation] = useState("");
  const [category, setCategory] = useState("All");
  const [sort, setSort] = useState("newest");

  const [posting, setPosting] = useState(false);
  const [duplicates, setDuplicates] = useState([]);

  const [authMessage, setAuthMessage] = useState("");
  const [authBusy, setAuthBusy] = useState(false);

  const [dashboard, setDashboard] = useState(null);
  const [stats, setStats] = useState(null);
  const [adminItems, setAdminItems] = useState([]);
  const [dashLoading, setDashLoading] = useState(false);

  const [claimItem, setClaimItem] = useState(null);
  const [homeSearch, setHomeSearch] = useState("");
  const [claimBusy, setClaimBusy] = useState(false);

  const [toast, setToast] = useState(null);

  const notify = useCallback((message, tone = "info") => {
    setToast({ message, tone, id: Date.now() });
  }, []);

  useEffect(() => {
    if (!toast) return undefined;
    const timer = setTimeout(() => setToast(null), 3800);
    return () => clearTimeout(timer);
  }, [toast]);

  const listType =
    page === "lost" ? "Lost" : page === "found" ? "Found" : page === "search" ? "All" : "";

  // ---------------- DATA ----------------
  const loadItems = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const data = await api.listItems({
        search,
        location,
        category,
        sort,
        type: listType && listType !== "All" ? listType : undefined,
        limit: page === "home" ? 6 : 50,
      });
      setItems(data.items || []);
      setTotal(data.total ?? (data.items || []).length);
    } catch (requestError) {
      setError(requestError.message);
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, [search, location, category, sort, listType, page]);

  useEffect(() => {
    if (page === "home" || page === "lost" || page === "found" || page === "search") loadItems();
  }, [page, loadItems]);

  const loadDashboard = useCallback(async () => {
    if (!user) return;
    setDashLoading(true);

    try {
      const data = await api.myDashboard();
      setDashboard(data);

      if (user.role === "admin") {
        const [adminStats, allItems] = await Promise.all([
          api.adminStats(),
          api.listItems({ limit: 100 }),
        ]);
        setStats(adminStats);
        setAdminItems(allItems.items || []);
      }
    } catch (requestError) {
      notify(requestError.message, "error");
    } finally {
      setDashLoading(false);
    }
  }, [user, notify]);

  useEffect(() => {
    if (page === "dashboard") loadDashboard();
  }, [page, loadDashboard]);

  // Debounced search so typing does not fire a request per keystroke.
  const [searchInput, setSearchInput] = useState("");
  const [locationInput, setLocationInput] = useState("");

  useEffect(() => {
    const timer = setTimeout(() => setSearch(searchInput.trim()), 350);
    return () => clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    const timer = setTimeout(() => setLocation(locationInput.trim()), 350);
    return () => clearTimeout(timer);
  }, [locationInput]);

  // ---------------- ACTIONS ----------------
  const goTo = (nextPage) => {
    setPage(nextPage);
    setError("");
    setAuthMessage("");
    setDuplicates([]);
    setSearchInput("");
    setSearch("");
    setLocationInput("");
    setLocation("");
    setCategory("All");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleLogin = async (payload) => {
    setAuthBusy(true);
    setAuthMessage("");

    try {
      const data = await api.login(payload);
      session.save(data.token, data.user);
      setUser(data.user);
      notify(`Welcome back, ${data.user.name.split(" ")[0]}!`, "success");
      goTo("home");
    } catch (loginError) {
      setAuthMessage(loginError.message);
    } finally {
      setAuthBusy(false);
    }
  };

  const handleRegister = async (payload) => {
    setAuthBusy(true);
    setAuthMessage("");

    try {
      await api.register(payload);
      notify("Account created. Log in to continue.", "success");
      goTo("login");
    } catch (registerError) {
      setAuthMessage(registerError.message);
    } finally {
      setAuthBusy(false);
    }
  };

  const handleLogout = async () => {
    try {
      await api.logout();
    } catch {
      // Stateless JWT - clearing the client session is enough.
    }
    session.clear();
    setUser(null);
    setDashboard(null);
    setStats(null);
    notify("Logged out.", "info");
    goTo("home");
  };

  const handlePost = async (payload) => {
    if (!user) {
      notify("Please log in first.", "error");
      return false;
    }

    setPosting(true);
    setDuplicates([]);

    try {
      const data = await api.createItem(payload);
      setDuplicates(data.possibleDuplicates || []);
      notify(data.possibleDuplicates?.length ? "Posted — similar listings found." : "Listing posted!", "success");
      await loadItems();
      return true;
    } catch (postError) {
      notify(postError.message, "error");
      return false;
    } finally {
      setPosting(false);
    }
  };

  const handleClaim = async (item, message) => {
    setClaimBusy(true);

    try {
      await api.submitClaim(item._id, message);
      setClaimItem(null);
      notify("Claim sent to the item owner.", "success");
      if (page === "dashboard") loadDashboard();
    } catch (claimError) {
      notify(claimError.message, "error");
    } finally {
      setClaimBusy(false);
    }
  };

  const handleReviewClaim = async (claim, status) => {
    try {
      await api.reviewClaim(claim._id, status);
      notify(`Claim ${status.toLowerCase()}.`, "success");
      loadDashboard();
    } catch (reviewError) {
      notify(reviewError.message, "error");
    }
  };

  const handleStatusChange = async (item, resolution) => {
    try {
      await api.updateItem(item._id, { resolution });
      notify(`"${item.title}" marked ${resolution}.`, "success");
      loadDashboard();
    } catch (statusError) {
      notify(statusError.message, "error");
    }
  };

  const handleDeleteItem = async (item) => {
    const confirmed = window.confirm(`Delete "${item.title}"? This cannot be undone.`);
    if (!confirmed) return;

    try {
      await api.deleteItem(item._id);
      notify("Listing deleted.", "success");
      loadDashboard();
    } catch (deleteError) {
      notify(deleteError.message, "error");
    }
  };

  const recentItems = useMemo(() => items.slice(0, 6), [items]);

  const searchFromHome = (event) => {
    event.preventDefault();
    const term = homeSearch.trim();
    setPage("search");
    setSearchInput(term);
    setHomeSearch("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const form = (
    <ReportForm
      type={listType || "Lost"}
      user={user}
      onSubmit={handlePost}
      busy={posting}
      duplicates={duplicates}
      onDismissDuplicates={() => setDuplicates([])}
    />
  );

  return (
    <div className="app">
      <div className="mesh" aria-hidden="true">
        <span className="mesh__blob mesh__blob--1" />
        <span className="mesh__blob mesh__blob--2" />
        <span className="mesh__blob mesh__blob--3" />
        <span className="mesh__blob mesh__blob--4" />
        <span className="mesh__grain" />
      </div>

      <Navbar page={page} onNavigate={goTo} user={user} onLogout={handleLogout} />

      <main className="main">
        {page === "home" ? (
          <>
            <Hero3D total={total} onExplore={() => goTo("lost")} onReport={() => goTo("found")} />

            <section className="section page-enter">
              <header className="section__head">
                <div>
                  <span className="pill">Recently reported</span>
                  <h2>Fresh from campus</h2>
                </div>
                <button type="button" className="ghost-btn" onClick={() => goTo("lost")}>
                  View all
                  <Icon name="search" size={15} />
                </button>
              </header>

              <form className="home-search glass" onSubmit={searchFromHome}>
                <label className="search-field">
                  <Icon name="search" size={17} />
                  <input
                    value={homeSearch}
                    onChange={(event) => setHomeSearch(event.target.value)}
                    placeholder="Search a lost or found item, a block or a category"
                    aria-label="Search all listings"
                  />
                </label>
                <button type="submit" className="primary-btn primary-btn--sm">
                  Search
                </button>
              </form>

              {loading ? (
                <div className="grid">
                  {[0, 1, 2].map((key) => (
                    <div key={key} className="item-card skeleton" />
                  ))}
                </div>
              ) : error ? (
                <p className="notice notice--error">{error}</p>
              ) : (
                <div className="grid">
                  {recentItems.map((item, index) => (
                    <ItemCard
                      key={item._id}
                      item={item}
                      index={index}
                      canClaim={Boolean(user) && item.owner !== user?.id && item.resolution === "Open"}
                      onClaim={setClaimItem}
                    />
                  ))}
                </div>
              )}
            </section>

            <section className="section">
              <div className="steps">
                {[
                  ["Report", "Post a lost or found item in under 30 seconds. No date entry — the server stamps it.", "plus"],
                  ["Search", "Filter by category, keyword or block. Results update as you type.", "search"],
                  ["Claim", "Send a claim with a detail only the owner would know. The finder approves it.", "shield"],
                ].map(([title, copy, icon], index) => (
                  <article key={title} className="step glass" style={{ animationDelay: `${index * 90}ms` }}>
                    <span className="step__index">0{index + 1}</span>
                    <span className="step__icon">
                      <Icon name={icon} size={20} />
                    </span>
                    <h3>{title}</h3>
                    <p>{copy}</p>
                  </article>
                ))}
              </div>
            </section>
          </>
        ) : null}

        {page === "search" ? (
          <Listings
            type="All"
            items={items}
            loading={loading}
            error={error}
            search={searchInput}
            onSearch={setSearchInput}
            location={locationInput}
            onLocation={setLocationInput}
            category={category}
            onCategory={setCategory}
            sort={sort}
            onSort={setSort}
            user={user}
            onClaim={setClaimItem}
            form={null}
          />
        ) : null}

        {page === "lost" || page === "found" ? (
          <Listings
            type={listType}
            items={items}
            loading={loading}
            error={error}
            search={searchInput}
            onSearch={setSearchInput}
            location={locationInput}
            onLocation={setLocationInput}
            category={category}
            onCategory={setCategory}
            sort={sort}
            onSort={setSort}
            user={user}
            onClaim={setClaimItem}
            busy={posting}
            duplicates={duplicates}
            onDismissDuplicates={() => setDuplicates([])}
            form={form}
          />
        ) : null}

        {page === "dashboard" ? (
          user ? (
            <Dashboard
              user={user}
              data={dashboard}
              stats={stats}
              adminItems={adminItems}
              loading={dashLoading}
              onReviewClaim={handleReviewClaim}
              onDeleteItem={handleDeleteItem}
              onStatusChange={handleStatusChange}
              onRefresh={loadDashboard}
            />
          ) : (
            <div className="empty glass">
              <h3>Please log in</h3>
              <p>Your dashboard shows your listings and claims.</p>
              <button type="button" className="primary-btn" onClick={() => goTo("login")}>
                Log in
              </button>
            </div>
          )
        ) : null}

        {page === "login" ? (
          <AuthPanel
            mode="login"
            onLogin={handleLogin}
            onSwitch={() => goTo("register")}
            busy={authBusy}
            message={authMessage}
          />
        ) : null}

        {page === "register" ? (
          <AuthPanel
            mode="register"
            onRegister={handleRegister}
            onSwitch={() => goTo("login")}
            busy={authBusy}
            message={authMessage}
          />
        ) : null}
      </main>

      <footer className="footer">
        <span>Campus Find · Sai University Lost &amp; Found Portal</span>
        <span>B.Tech CSE · Web Technology project · 2026–27</span>
      </footer>

      {claimItem ? (
        <ClaimSheet
          item={claimItem}
          onClose={() => setClaimItem(null)}
          onSubmit={handleClaim}
          busy={claimBusy}
        />
      ) : null}

      {toast ? (
        <div className={`toast toast--${toast.tone}`} role="status">
          <Icon name={toast.tone === "error" ? "close" : "check"} size={16} />
          <span>{toast.message}</span>
        </div>
      ) : null}
    </div>
  );
}
