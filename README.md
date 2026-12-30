# RoomMatch

A roommate-finding platform: Tinder-style discovery, Airbnb-style listings. Match on location, budget and lifestyle.

**Stack:** React + Vite · Tailwind CSS v4 · React Router · Lucide · Node.js + Express · MongoDB Atlas (Mongoose) · JWT + bcrypt · Socket.IO · Vitest + Supertest

## Project status

| Phase | Scope | Status |
|---|---|---|
| 1 | Project setup, design system, homepage, discovery UI, sample data | ✅ Done |
| 2 | MongoDB, models, signup/login (JWT + bcrypt), profile setup & editing | ✅ Done |
| 3 | Listing CRUD, backend filtering & pagination, connect UI to API | ✅ Done |
| 4 | Likes, mutual matches, matches page, Socket.IO messaging | ✅ Done |
| 5 | Bug fixes, compatibility score, tests + CI, one-server deployment (Render) | ✅ Done |
| 6 | Cloudinary photo uploads | ⏳ Next |

> Accounts, profiles, listings, likes, matches and chat are real (MongoDB + Socket.IO).
> Photos are added as https:// links; there are no uploads yet.

## Features

- **Sign up / log in** with email and password (bcrypt hashes, JWT in an httpOnly cookie).
- **Profile** with age, occupation, city, bio, photo link and lifestyle habits (25 options in 7 groups).
- **Two kinds of listings:** "I have a room" (rent, property, photos, optional approximate address) and "I need a room" (budget, preferred localities). Up to 10 per person; pause, resume, edit, delete.
- **Discover** with filters (type, city, locality, budget, occupation, move-in date, habits), sorting and pagination. When you're logged in, your own listings and people you passed are hidden.
- **Swipe deck** on the home page: right = like, left = pass (both saved). Logged-in users see each person once, then an empty state. Guests can try the deck without saving anything.
- **Compatibility score:** "82% match" on cards, the deck and the listing page, from the habits you share with that person (shown only to logged-in users).
- **Mutual matches:** a like in both directions creates a match and a private chat.
- **Real-time chat** (Socket.IO): messages, typing indicator, read receipts, unread badges.
- **Unmatch** removes the match, the chat and its messages for both people, in one database transaction.
- **Privacy:** email and phone are never public; a listing's address is only shown to its owner and to people they've matched with.

## Screenshots

> Add your own screenshots to `docs/screenshots/` and update the paths below.

| Home + swipe deck | Discover | Listing page |
|---|---|---|
| ![Home](docs/screenshots/home.png) | ![Discover](docs/screenshots/discover.png) | ![Listing](docs/screenshots/listing.png) |

| Match | Chat | Profile |
|---|---|---|
| ![Match](docs/screenshots/match.png) | ![Chat](docs/screenshots/chat.png) | ![Profile](docs/screenshots/profile.png) |

## Getting started (development)

Requires **Node.js 22.12+** (the test runner needs it).

```bash
# 1. Backend (terminal 1)
cd backend
npm install
cp .env.example .env        # Windows PowerShell: Copy-Item .env.example .env
#   → set MONGODB_URI and JWT_SECRET in .env (see below)
npm run dev                 # → http://localhost:5000/api/health

# 2. Frontend (terminal 2)
cd frontend
npm install
npm run dev                 # → http://localhost:5173
```

The Vite dev server proxies `/api/*` and `/socket.io` (WebSocket) to the backend on port 5000.

### Environment variables (`backend/.env`)

| Variable | Required | Description |
|---|---|---|
| `MONGODB_URI` | ✔ | Atlas connection string incl. database name, e.g. `…mongodb.net/roommatch?retryWrites=true&w=majority`. In Atlas → **Network Access**, allow your IP. Must be a replica set (all Atlas clusters are), because unmatching uses a transaction. |
| `JWT_SECRET` | ✔ | ≥ 32 random characters: `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"` |
| `JWT_EXPIRES_IN` | | Session length, default `7d` |
| `NODE_ENV` | | `development` (default) or `production`. In production Express also serves `frontend/dist`, cookies are `Secure`, and 500 errors are generic. |
| `PORT` | | Default `5000`. Render sets it for you. |
| `CLIENT_URL` | | Allowed browser origin(s), comma-separated. Development default: `http://localhost:5173`. On Render the app's own URL (`RENDER_EXTERNAL_URL`, set by Render) is always allowed, so you only need this for a custom domain. |
| `COOKIE_SAMESITE` | | `lax` (default). Use `none` only if frontend and API are on different sites (HTTPS required). |
| `CLIENT_DIST_DIR` | | Where the built frontend is. Default `../frontend/dist`. |

The server refuses to start if `MONGODB_URI` or `JWT_SECRET` is missing.

## Tests

```bash
cd backend
npm test          # run once
npm run test:watch
```

- **Vitest + Supertest + mongodb-memory-server.** Tests start a temporary in-memory MongoDB replica set (needed for transactions). They never read `backend/.env` and never touch Atlas, and a guard test fails if they point anywhere else.
- The first run downloads a MongoDB binary into `~/.cache/mongodb-binaries` (on Windows this is a large download, ~900 MB; on Linux it's much smaller). Later runs reuse it.
- Covered: signup, login, wrong password, CSRF header, listing owner checks, search exclusions (with filters, total and pages), address privacy, like → match, two simultaneous likes → one match, chat access by outsiders (404), unread counts, unmatch (including a full rollback when a step fails), the compatibility score, health check, and production mode (SPA fallback, JSON 404s, CSP, CORS).
- **CI:** `.github/workflows/ci.yml` runs the backend tests and the frontend build on every push.

## Production (one server, one origin)

In production a single Node process serves everything on one port: the API under `/api`, Socket.IO under `/socket.io`, and the built React app for every other path. Refreshing a page like `/discover` returns `index.html`, while unknown `/api` routes still return a JSON 404.

From the repository root:

```bash
npm run build     # installs backend (prod deps only) + frontend (incl. dev deps) and builds frontend/dist
npm start         # starts backend/server.js
```

To try it locally, set `NODE_ENV=production` and `CLIENT_URL=http://localhost:5000` (plus `MONGODB_URI` and `JWT_SECRET`) and open http://localhost:5000.
Note: `npm run build` runs `npm ci --omit=dev` in `backend/`, which removes the test tools from `backend/node_modules`. Run `npm install` in `backend/` again before `npm test`.

The server shuts down cleanly on `SIGTERM` / `SIGINT`: it stops accepting connections, lets open requests finish, closes Socket.IO and MongoDB, then exits (forced after 10 s).

`GET /api/health` returns `200 { status: "ok", database: "connected" }`, or `503` with `database: "disconnected"` (or `"connecting"`) when MongoDB isn't connected. Render uses it as the health check.

### Deploying to Render

`render.yaml` is a [Render Blueprint](https://render.com/docs/blueprint-spec). It contains no secret values.

1. **MongoDB Atlas**
   - Create a database user (Database Access) with read/write access to your database.
   - Network Access → allow Render's outbound IP ranges for your service's region. You find them on the Render service page under **Connect → Outbound** (they are shared by all Render services in that region). The simpler option is `0.0.0.0/0` (any IP); then only the database password protects the cluster, so use a long random one.
   - Copy the connection string (Connect → Drivers) and make sure it includes the database name, e.g. `/roommatch`.
2. **Render**
   - Push this repository to GitHub.
   - Render Dashboard → **New → Blueprint** → pick the repository. Render reads `render.yaml`.
   - When asked, paste `MONGODB_URI`. `JWT_SECRET` is generated by Render.
   - Wait for the build (`npm run build`) and start (`npm start`). The deploy goes live once `/api/health` returns 200.
   - If you allow-list IP ranges in Atlas (step 1), you can only see them after the service exists: create it, add the ranges in Atlas, then redeploy.
3. Open `https://<your-service>.onrender.com` and check `/api/health`.

Good to know:
- Node version comes from `engines` in the root `package.json` (`22.x`).
- On the free plan Render spins the service down after 15 minutes without traffic. The next visit takes about a minute to wake it up, and chat connections reconnect after that.
- For a custom domain, add it in Render and set `CLIENT_URL` to `https://your-domain`.

## API

All non-GET requests must send `X-Requested-With: RoomMatch` (CSRF protection); the frontend's `services/api.js` does this.

| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/api/health` | – | `{ status, database, uptime }`; `503` when the database isn't connected |
| POST | `/api/auth/register` | – | `{ name, email, password, confirmPassword }` → sets session cookie |
| POST | `/api/auth/login` | – | `{ email, password }` → sets session cookie |
| POST | `/api/auth/logout` | – | Clears session cookie |
| GET | `/api/auth/me` | ✔ | Current user (private view) |
| PUT | `/api/users/me` | ✔ | Create/update own profile |
| GET | `/api/users/:id` | ✔ | Public profile (no email/phone) |
| GET | `/api/listings` | optional | Search active listings. Query: `type`, `city`, `locality`, `minBudget`, `maxBudget`, `occupation`, `moveInBy` (YYYY-MM-DD), `prefs` (comma-separated), `sort` (`newest`·`priceLow`·`priceHigh`·`moveIn`), `page`, `limit` (≤ 24), `exclude` (`answered`) → `{ items, total, page, pages }`. Logged in: hides your own listings and people you passed; `exclude=answered` (swipe deck) also hides people you liked or matched with. |
| GET | `/api/listings/mine` | ✔ | Own listings, including paused ones |
| GET | `/api/listings/:id` | optional | One listing (paused ones only for the owner) → `{ listing, isOwner }` |
| POST | `/api/listings` | ✔ | Create. Needs a completed profile; max 10 per user |
| PUT | `/api/listings/:id` | ✔ owner | Full update (listing type can't change) |
| PATCH | `/api/listings/:id/status` | ✔ owner | `{ isActive }` pause / resume |
| DELETE | `/api/listings/:id` | ✔ owner | Delete |

Listing bodies: `listingType` (`HAVE_ROOM` / `NEED_ROOM`), `city`, `moveInDate`, `description?`, `preferences[]`, plus
- **HAVE_ROOM:** `locality`, `propertyType`, `furnished`, `rentPerPerson`, `totalRent?`, `availableRooms?`, `address?`, `propertyPhotos[]?` (https links)
- **NEED_ROOM:** `accommodationType`, `budgetMax`, `budgetMin?`, `preferredLocalities[]?`

Listing responses:
- `compatibility`: 0–100 for logged-in viewers (shared habits ÷ all different habits × 100), `null` for guests, your own listings, or when either person has no habits.
- `address` is only included for the owner and for people matched with the owner (on `GET /api/listings/:id` and the owner's own endpoints, never in search results). Everyone else gets `addressHidden: true` when there is one.

Listing writes are rate-limited (60 / 15 min / IP). Someone else's listing always answers 404.

### Likes, matches & chat

Likes are **between people**: liking any of someone's listings likes that person. A like in both directions creates a **match** and a **conversation**.

| Method | Path | Description |
|---|---|---|
| GET | `/api/likes/state` | `{ likedUserIds, matches[{ userId, matchId, conversationId }], receivedCount, unreadCount }` |
| GET | `/api/likes/received` | People who liked you that you haven't answered |
| POST | `/api/likes` | `{ userId }` → `{ match }` (null until it's mutual). Needs a completed profile |
| POST | `/api/likes/pass` | `{ userId }` "not interested": hides them from "Liked you", Discover and the swipe deck |
| DELETE | `/api/likes/:userId` | Take back a like (not possible once matched) |
| GET | `/api/matches` | Your matches with last message + unread count |
| DELETE | `/api/matches/:id` | Unmatch: deletes the match, chat and messages for both people (one transaction; events are sent after it commits) |
| GET | `/api/conversations/:id` | Chat header (other person, their listing) + when they last read |
| GET | `/api/conversations/:id/messages?before=<messageId>` | 30 messages per page, oldest first, `hasMore` |
| POST | `/api/conversations/:id/messages` | `{ text }` (1–2000 chars, 60 / min) |
| POST | `/api/conversations/:id/read` | Mark as read |

All of these require login, and only the two people in a match can see or use its conversation (anyone else gets 404).

**Socket.IO** authenticates with the same httpOnly session cookie and only accepts the allowed origins (`CLIENT_URL`, plus `RENDER_EXTERNAL_URL` on Render). Each user joins a private room. Server → client events: `like:received`, `match:new`, `match:removed`, `message:new`, `conversation:read`, `typing`. The only client → server event is `typing { conversationId }` (forwarded only to the other participant). Everything else goes through the REST API, so validation, CSRF checks and rate limits apply.

Errors look like `{ success: false, message, errors?: { field: message } }`.

## Structure

```
roommate_tinder/
├── package.json          Root scripts for deployment: build, start, test
├── render.yaml           Render Blueprint (no secrets)
├── .github/workflows/    CI: backend tests + frontend build on every push
├── frontend/
│   └── src/
│       ├── components/   Reusable UI (Button, ListingCard, SwipeDeck, CompatibilityBadge, FilterPanel, Navbar…)
│       ├── pages/        Home, Discover, ProfileDetail (listing page), ListingForm, MyListings, Matches (inbox + chat), ProfileForm, Login, Signup, NotFound
│       ├── layouts/      MainLayout (navbar + footer)
│       ├── context/      Auth, Toast, Socket (Socket.IO connection), Likes (likes, matches, unread counts)
│       ├── hooks/        useDebouncedValue, useDocumentTitle, useScrollRestoration
│       ├── services/     api, auth/user/listing/social services, validation
│       ├── constants/    Lifestyle preferences, listing types and options
│       └── utils/        Formatting helpers
└── backend/
    ├── app.js            Express app: middleware, routes, and (in production) the built frontend
    ├── server.js         Connects MongoDB, starts HTTP + Socket.IO, graceful shutdown
    ├── config/           Environment config, database connection
    ├── controllers/      auth, users, listings, likes, matches + chat
    ├── models/           User, Listing, Like, Match, Conversation, Message
    ├── realtime/         Socket.IO server (auth, rooms, typing)
    ├── routes/           health, auth, users, listings, likes, matches, conversations
    ├── middleware/       auth, validation, CSRF + rate limits, error handler
    ├── utils/            ApiError, auth token, validators, compatibility score, social helpers
    └── test/             Vitest + Supertest tests (in-memory MongoDB)
```

## Design system

- **Colours:** white surfaces, navy ink (`navy-900 #0B1530`), coral accent (`coral-500 #FF5A5F`; `coral-600 #D9364A` for buttons and accent text, WCAG AA with white).
- **Type:** Outfit (headings) + DM Sans (body).
- Tokens live in `frontend/src/index.css` under `@theme`.

## Security notes

- Secrets live only in `backend/.env` (git-ignored) or in Render's environment settings; see `.env.example`. `render.yaml` contains no secret values.
- Passwords are hashed with bcrypt (cost 12) and never returned by the API.
- Sessions are JWTs in an **httpOnly** cookie (not readable by page scripts); `Secure` in production.
- Auth endpoints are rate-limited (20 requests / 15 min / IP); login errors are generic and timing-equalised.
- All request bodies are validated and whitelisted with zod before touching the database.
- `helmet` sets standard security headers, including a Content-Security-Policy (scripts only from this site; images also from any `https:` URL or `data:`).
- CORS and Socket.IO only allow the configured origins.
- Phone numbers and emails are never part of public listing data, and a listing's address is only sent to its owner and matched users (checked on the server).
