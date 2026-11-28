/**
 * Thin API layer. Every network call in the app goes through here so the
 * base URL, JSON parsing, auth header and error handling live in one place.
 */
const API_BASE = (import.meta.env.VITE_API_URL || "http://localhost:5000").replace(/\/+$/, "");

const TOKEN_KEY = "campusToken";
const USER_KEY = "campusUser";

export const session = {
  getToken: () => localStorage.getItem(TOKEN_KEY),
  getUser: () => {
    try {
      return JSON.parse(localStorage.getItem(USER_KEY) || "null");
    } catch {
      return null;
    }
  },
  save: (token, user) => {
    localStorage.setItem(TOKEN_KEY, token);
    localStorage.setItem(USER_KEY, JSON.stringify(user));
  },
  clear: () => {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
  },
};

async function request(path, { method = "GET", body, auth = false } = {}) {
  const headers = { "Content-Type": "application/json" };
  const token = session.getToken();

  if (auth && token) headers.Authorization = `Bearer ${token}`;

  let response;

  try {
    response = await fetch(`${API_BASE}${path}`, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new Error("Cannot reach the server. Is the API running?");
  }

  const text = await response.text();
  let data = {};

  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    throw new Error(`Unexpected response from the server (HTTP ${response.status}).`);
  }

  if (!response.ok) {
    throw new Error(data.message || `Request failed (HTTP ${response.status}).`);
  }

  return data;
}

const query = (params) => {
  const search = new URLSearchParams();
  Object.entries(params || {}).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== "" && value !== "All") {
      search.set(key, value);
    }
  });
  const string = search.toString();
  return string ? `?${string}` : "";
};

export const api = {
  // auth
  register: (payload) => request("/api/auth/register", { method: "POST", body: payload }),
  login: (payload) => request("/api/auth/login", { method: "POST", body: payload }),
  me: () => request("/api/auth/me", { auth: true }),
  logout: () => request("/api/auth/logout", { method: "POST", auth: true }),

  // items
  listItems: (params) => request(`/api/items${query(params)}`),
  getItem: (id) => request(`/api/items/${id}`),
  createItem: (payload) => request("/api/items", { method: "POST", body: payload, auth: true }),
  updateItem: (id, payload) =>
    request(`/api/items/${id}`, { method: "PUT", body: payload, auth: true }),
  deleteItem: (id) => request(`/api/items/${id}`, { method: "DELETE", auth: true }),
  myDashboard: () => request("/api/items/mine", { auth: true }),

  // claims
  submitClaim: (itemId, message) =>
    request(`/api/items/${itemId}/claims`, { method: "POST", body: { message }, auth: true }),
  listClaims: () => request("/api/claims", { auth: true }),
  reviewClaim: (claimId, status) =>
    request(`/api/claims/${claimId}`, { method: "PATCH", body: { status }, auth: true }),

  // admin
  adminStats: () => request("/api/admin/stats", { auth: true }),
};
