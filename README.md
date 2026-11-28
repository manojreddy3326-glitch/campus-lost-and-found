# Campus Find — Campus Lost and Found Portal

A full-stack lost and found portal for Sai University. Students report items they lost or
found, search every listing on campus, and claim what belongs to them. Built as the
B.Tech CSE (Third Semester) Web Technology and Internet Programming project.

**Stack:** React 19 + Vite 8 (front end) · Node.js 22 + Express 5 (API) · MongoDB + Mongoose 9 (database) · JWT + bcrypt (auth) · Postman/Newman (API tests)

---

## Features

- **Home page** with a CSS-3D hero, live listing count, a search box that opens an all-listings
  results page, and recently reported items.
- **Authentication** — registration, login, logout; bcrypt hashes, one-day JWT, protected routes.
- **Lost & found reports** — item name, category, **date lost / date found** (typed as
  DD/MM/YYYY in a plain text field, no calendar), location, description, an optional **photo**
  and an optional contact. The date is validated in the form and again on the server (an
  impossible or future date is refused); the posting time is stamped by the server.
- **Search & filters** — keyword search (from the home page or from a listings page), a dedicated
  location box, category chips, type and resolution filters, newest/oldest sorting and
  pagination, all executed by MongoDB.
- **Claim management** — a student submits a claim with a justification; the item owner or an
  administrator approves or rejects it, and approval marks the item as *Claimed*.
- **Student dashboard** — your own listings and claims, with delete actions.
- **Admin dashboard** — totals, pending claims, registered users, a category chart, a
  campus-wide listing table with a status selector (Open / Claimed / Returned) and delete, plus
  review of every claim.
- **Custom feature — duplicate-item alert:** a new report is compared against existing reports
  of the same type and category; up to three similar items are returned with a match score.
- **Photos** — chosen with a normal file input, resized in the browser to 800 px and stored as a
  compressed JPEG on the item, so no separate file-storage service is needed.
- **Interface** — glassmorphism design system, 3D hero with pointer parallax, iOS-style
  segmented navigation, mobile tab bar, dark mode (including the native date picker and
  category menu), and full `prefers-reduced-motion` support.

---

## Project structure

```
Campus-Lost-and-Found/
├── backend/
│   ├── config/db.js            MongoDB connection
│   ├── middleware/auth.js      protect() and adminOnly()
│   ├── models/                 Item.js, user.js, Claim.js
│   ├── routes/                 auth.js, items.js, claims.js, admin.js
│   ├── utils/duplicates.js     duplicate-item scoring
│   ├── test/                   in-memory harness for API testing
│   ├── seed.js                 3 demo users + 12 sample items
│   └── server.js               Express app
├── frontend/
│   ├── src/
│   │   ├── components/         Navbar, Hero3D, ItemCard, Listings, ReportForm,
│   │   │                       ClaimSheet, Dashboard, AuthPanel, Icon
│   │   ├── api.js              single API layer (fetch + async/await)
│   │   ├── App.jsx             pages, state and handlers
│   │   ├── App.css             glass + 3D design system
│   │   └── index.css           design tokens and base styles
│   └── vite.config.js
├── postman/
│   └── Campus-Lost-and-Found.postman_collection.json   (27 requests, 51 assertions)
└── README.md
```

---

## Running it locally

### 1. Backend

```bash
cd backend
npm install
cp .env.example .env          # then edit the values
```

`.env`:

```
PORT=5000
MONGO_URI=mongodb://127.0.0.1:27017/campus_lost_found
JWT_SECRET=replace_with_a_long_random_string
```

The seeder is additive and refuses to run unless `SEED_DEMO_DATA=true` is set. It never clears existing collections. Set a private bootstrap administrator email and a strong password in `.env` if an admin account is needed; there are no default demo passwords.

To add the 12 sample items intentionally, then start the API:

```bash
# PowerShell
$env:SEED_DEMO_DATA = "true"
npm run seed
$env:SEED_DEMO_DATA = "false"
npm start                     # http://localhost:5000
```

### 2. Frontend

```bash
cd frontend
npm install
cp .env.example .env          # VITE_API_URL=http://localhost:5000
npm run dev                   # http://localhost:5173
```

Production build: `npm run build` (output in `frontend/dist`).

---

## API reference

Base URL: `http://localhost:5000`. Protected routes need `Authorization: Bearer <token>`.

| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| GET | `/` | — | Health check |
| POST | `/api/auth/register` | — | Create an account |
| POST | `/api/auth/login` | — | Log in, returns JWT + user |
| GET | `/api/auth/me` | JWT | Current user |
| POST | `/api/auth/logout` | JWT | Acknowledge logout |
| GET | `/api/items` | — | `?search=&category=&location=&type=&resolution=&sort=newest\|oldest&page=&limit=` |
| GET | `/api/items/mine` | JWT | Your listings and claims |
| GET | `/api/items/meta/categories` | — | Allowed categories |
| GET | `/api/items/:id` | — | One listing |
| POST | `/api/items` | JWT | Create a listing; accepts `date` (YYYY-MM-DD, not in the future) and `image` (data URL or https link); returns `possibleDuplicates` |
| PUT | `/api/items/:id` | JWT + owner/admin | Update whitelisted fields |
| DELETE | `/api/items/:id` | JWT + owner/admin | Delete a listing and its claims |
| POST | `/api/items/:id/claims` | JWT | Submit a claim (min 10 characters) |
| GET | `/api/claims` | JWT | Your claims, or all claims for an admin |
| PATCH | `/api/claims/:id` | JWT + owner/admin | `{ "status": "Approved" \| "Rejected" }` |
| GET | `/api/admin/stats` | JWT + admin | Counters, category breakdown, recent items |

Example:

```bash
curl -X POST http://localhost:5000/api/items \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <token>" \
  -d '{"title":"Black laptop charger","description":"65W Type-C charger found near the library","category":"Electronics","location":"Library - 2nd Floor","type":"found","date":"2026-11-24"}'
```

---

## API testing

API testing was completed with the local Postman workspace. Generated testing artifacts are excluded from the public repository because they contain sample login credentials.

---

## Deployment

The repository includes a Render Blueprint in `render.yaml` for a Node/Express Web Service and a React/Vite Static Site. Before syncing it, create/configure the Atlas cluster and provide the Render `MONGO_URI` secret. Render generates `JWT_SECRET`; the Blueprint sets the production CORS origin and frontend API URL. Do not add `.env` files or database credentials to Git.

The backend listens on Render's `PORT`, connects to MongoDB before accepting traffic, and exposes `/healthz` for readiness checks. The frontend build reads `VITE_API_URL` at build time. Keep `CORS_ORIGINS` set to the deployed frontend origin.

For an initial Atlas migration, make a private `mongodump` backup of `campus_lost_found`, restore it into the Atlas database without `--drop`, verify collection counts, and keep the local MongoDB instance unchanged. Atlas database users are configured separately from application users.

---

## Notes

- `dateReported` comes from the form (validated, never in the future); `reportedOn` is always
  generated on the server; `owner` is set from the JWT, never from the request body.
- Update and delete are restricted to the listing owner or an administrator.
- AI assistance used while building this project is disclosed in Appendix A of the project
  report.

## Author

**Chenna Reddy gari Manoj Reddy** — B.Tech CSE, Third Semester, School of Computing and Data
Science, Sai University
