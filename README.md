# RoomMatch

A roommate-finding platform: Tinder-style discovery, Airbnb-style listings. Match on location, budget and lifestyle.

**Stack:** React + Vite · Tailwind CSS v4 · React Router · Lucide · Node.js + Express · MongoDB Atlas (Mongoose) · JWT + bcrypt · Socket.IO · Cloudinary

## Project status

| Phase | Scope | Status |
|---|---|---|
| 1 | Project setup, design system, homepage, discovery UI, sample data | ✅ Done |
| 2 | MongoDB, models, signup/login (JWT + bcrypt), profile setup & editing | ✅ Done |
| 3 | Listing CRUD, backend filtering & pagination, connect UI to API | ✅ Done |
| 4 | Likes, mutual matches, matches page, Socket.IO messaging | ✅ Done |
| 5 | Cloudinary uploads, polish, testing, deployment | ⏳ Next |

> Accounts, profiles, listings, likes, matches and chat are real (MongoDB + Socket.IO).
> Photos are added as https:// links until Cloudinary uploads arrive in Phase 5.

## Getting started

Requires **Node.js 20+**.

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

### Required environment variables (`backend/.env`)

| Variable | Description |
|---|---|
| `MONGODB_URI` | Atlas connection string incl. database name, e.g. `…mongodb.net/roommatch?retryWrites=true&w=majority`. In Atlas → **Network Access**, allow your IP. |
| `JWT_SECRET` | ≥ 32 random characters: `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"` |
| `JWT_EXPIRES_IN` | Session length, default `7d` |
| `CLIENT_URL` | Allowed frontend origin(s) for CORS |
| `COOKIE_SAMESITE` | `lax` (default). Use `none` only if frontend and API are on different sites (HTTPS required). |

The server refuses to start if `MONGODB_URI` or `JWT_SECRET` is missing.

## API

All non-GET requests must send `X-Requested-With: RoomMatch` (CSRF protection); the frontend's `services/api.js` does this.

| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/api/health` | – | Health check |
| POST | `/api/auth/register` | – | `{ name, email, password, confirmPassword }` → sets session cookie |
| POST | `/api/auth/login` | – | `{ email, password }` → sets session cookie |
| POST | `/api/auth/logout` | – | Clears session cookie |
| GET | `/api/auth/me` | ✔ | Current user (private view) |
| PUT | `/api/users/me` | ✔ | Create/update own profile |
| GET | `/api/users/:id` | ✔ | Public profile (no email/phone) |
| GET | `/api/listings` | – | Search active listings. Query: `type`, `city`, `locality`, `minBudget`, `maxBudget`, `occupation`, `moveInBy` (YYYY-MM-DD), `prefs` (comma-separated), `sort` (`newest`·`priceLow`·`priceHigh`·`moveIn`), `page`, `limit` (≤ 24) → `{ items, total, page, pages }` |
| GET | `/api/listings/mine` | ✔ | Own listings, including paused ones |
| GET | `/api/listings/:id` | – | One listing (paused ones only for the owner) → `{ listing, isOwner }` |
| POST | `/api/listings` | ✔ | Create. Needs a completed profile; max 10 per user |
| PUT | `/api/listings/:id` | ✔ owner | Full update (listing type can't change) |
| PATCH | `/api/listings/:id/status` | ✔ owner | `{ isActive }` pause / resume |
| DELETE | `/api/listings/:id` | ✔ owner | Delete |

Listing bodies: `listingType` (`HAVE_ROOM` / `NEED_ROOM`), `city`, `moveInDate`, `description?`, `preferences[]`, plus
- **HAVE_ROOM:** `locality`, `propertyType`, `furnished`, `rentPerPerson`, `totalRent?`, `availableRooms?`, `address?`, `propertyPhotos[]?` (https links)
- **NEED_ROOM:** `accommodationType`, `budgetMax`, `budgetMin?`, `preferredLocalities[]?`

Listing writes are rate-limited (60 / 15 min / IP). Someone else's listing always answers 404.

### Likes, matches & chat

Likes are **between people**: liking any of someone's listings likes that person. A like in both directions creates a **match** and a **conversation**.

| Method | Path | Description |
|---|---|---|
| GET | `/api/likes/state` | `{ likedUserIds, matches[{ userId, matchId, conversationId }], receivedCount, unreadCount }` |
| GET | `/api/likes/received` | People who liked you that you haven't answered |
| POST | `/api/likes` | `{ userId }` → `{ match }` (null until it's mutual). Needs a completed profile |
| POST | `/api/likes/pass` | `{ userId }` "not interested": hides them from "Liked you" |
| DELETE | `/api/likes/:userId` | Take back a like (not possible once matched) |
| GET | `/api/matches` | Your matches with last message + unread count |
| DELETE | `/api/matches/:id` | Unmatch: deletes the match, chat and messages for both people |
| GET | `/api/conversations/:id` | Chat header (other person, their listing) + when they last read |
| GET | `/api/conversations/:id/messages?before=<messageId>` | 30 messages per page, oldest first, `hasMore` |
| POST | `/api/conversations/:id/messages` | `{ text }` (1–2000 chars, 60 / min) |
| POST | `/api/conversations/:id/read` | Mark as read |

All of these require login, and only the two people in a match can see or use its conversation (anyone else gets 404).

**Socket.IO** authenticates with the same httpOnly session cookie and only accepts the frontend origins in `CLIENT_URL`. Each user joins a private room. Server → client events: `like:received`, `match:new`, `match:removed`, `message:new`, `conversation:read`, `typing`. The only client → server event is `typing { conversationId }` (forwarded only to the other participant). Everything else goes through the REST API, so validation, CSRF checks and rate limits apply.

Errors look like `{ success: false, message, errors?: { field: message } }`.

## Structure

```
roommate_tinder/
├── frontend/
│   └── src/
│       ├── components/   Reusable UI (Button, ListingCard, SwipeDeck, FilterPanel, Navbar…)
│       ├── pages/        Home, Discover, ProfileDetail (listing page), ListingForm, MyListings, Matches (inbox + chat), ProfileForm, Login, Signup, NotFound
│       ├── layouts/      MainLayout (navbar + footer)
│       ├── context/      Auth, Toast, Socket (Socket.IO connection), Likes (likes, matches, unread counts)
│       ├── hooks/        useDebouncedValue, useDocumentTitle, useScrollRestoration
│       ├── services/     api, auth/user/listing services, validation
│       ├── constants/    Lifestyle preferences, listing types and options
│       └── utils/        Formatting helpers
└── backend/
    ├── config/           Environment config
    ├── controllers/      auth, users, listings, likes, matches + chat
    ├── models/           User, Listing, Like, Match, Conversation, Message
    ├── realtime/         Socket.IO server (auth, rooms, typing)
    ├── routes/           health, auth, users, listings, likes, matches, conversations
    ├── middleware/       auth, validation, CSRF + rate limits, error handler
    ├── utils/            ApiError, asyncHandler
    └── server.js
```

## Design system

- **Colours:** white surfaces, navy ink (`navy-900 #0B1530`), coral accent (`coral-500 #FF5A5F`; `coral-600 #D9364A` for buttons and accent text, WCAG AA with white).
- **Type:** Outfit (headings) + DM Sans (body).
- Tokens live in `frontend/src/index.css` under `@theme`.

## Security notes

- Secrets live only in `backend/.env` (git-ignored); see `.env.example`.
- Passwords are hashed with bcrypt (cost 12) and never returned by the API.
- Sessions are JWTs in an **httpOnly** cookie (not readable by page scripts); `Secure` in production.
- Auth endpoints are rate-limited (20 requests / 15 min / IP); login errors are generic and timing-equalised.
- All request bodies are validated and whitelisted with zod before touching the database.
- `helmet` sets standard security headers.
- CORS only allows origins listed in `CLIENT_URL`.
- Phone numbers and emails are never part of public listing data.
