import { useState } from "react";
import Icon from "./Icon";

export default function AuthPanel({ mode, onLogin, onRegister, onSwitch, busy, message }) {
  const isLogin = mode === "login";
  const [form, setForm] = useState({ name: "", email: "", password: "" });

  const update = (event) => {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
  };

  const submit = (event) => {
    event.preventDefault();
    if (isLogin) onLogin({ email: form.email, password: form.password });
    else onRegister({ name: form.name, email: form.email, password: form.password });
  };

  return (
    <section className="auth-page page-enter">
      <div className="auth-card glass">
        <span className="brand__mark brand__mark--lg">
          <Icon name="spark" size={22} />
        </span>

        <h1>{isLogin ? "Welcome back" : "Create your account"}</h1>
        <p className="auth-card__sub">
          {isLogin
            ? "Log in to report items, claim what is yours and track your listings."
            : "One account for every lost and found report on campus."}
        </p>

        <form onSubmit={submit}>
          {!isLogin ? (
            <div className="field">
              <label htmlFor="auth-name">Full name</label>
              <input
                id="auth-name"
                name="name"
                type="text"
                autoComplete="name"
                minLength={1}
                maxLength={80}
                required
                value={form.name}
                onChange={update}
                placeholder="Your name"
              />
            </div>
          ) : null}

          <div className="field">
            <label htmlFor="auth-email">College email</label>
            <input
              id="auth-email"
              name="email"
              type="email"
              autoComplete="email"
              maxLength={254}
              required
              value={form.email}
              onChange={update}
              placeholder="you@saiuniversity.edu.in"
            />
          </div>

          <div className="field">
            <label htmlFor="auth-password">Password</label>
            <input
              id="auth-password"
              name="password"
              type="password"
              autoComplete={isLogin ? "current-password" : "new-password"}
              minLength={6}
              maxLength={128}
              required
              value={form.password}
              onChange={update}
              placeholder="At least 6 characters"
            />
          </div>

          {message ? <p className="notice notice--error">{message}</p> : null}

          <button type="submit" className="primary-btn primary-btn--block" disabled={busy}>
            {busy ? "Please wait..." : isLogin ? "Log in" : "Sign up"}
          </button>
        </form>

        <p className="auth-card__switch">
          {isLogin ? "New here? " : "Already registered? "}
          <button type="button" className="link-btn" onClick={onSwitch}>
            {isLogin ? "Create an account" : "Log in instead"}
          </button>
        </p>

      </div>
    </section>
  );
}
