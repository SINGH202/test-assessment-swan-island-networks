# Test Project — Chat Application

A full-stack real-time chat application with message search, built with Express (Node.js) and React.

## Layout

| Path   | Description                                                       |
| ------ | ----------------------------------------------------------------- |
| `api/` | Express backend — REST API, file uploads, Pusher event publishing |
| `app/` | React frontend — chat UI, Pusher subscription, debounced search   |

## Prerequisites

- Node.js 22+
- pnpm or npm
- Pusher Channels account (optional; needed for cross-tab realtime)

## Quick Start

```bash
# Backend
cd api
cp env.example .env     # add Pusher credentials (optional but recommended)
pnpm install
pnpm dev                # http://localhost:3001

# Frontend (new terminal)
cd app
cp env.example .env     # add Pusher key + cluster (optional but recommended)
pnpm install
pnpm dev                # http://localhost:3000
```

Messages live in memory and reset on server restart. Uploads persist in `api/uploads/`.

## Completed Challenges

### 1) Real-time messages with Pusher

Both challenges from the assessment brief are **completed**.

### Challenge 1 — Real-time messages with Pusher (backend + frontend)

| Requirement                                                                       | Status |
| --------------------------------------------------------------------------------- | ------ |
| Wire up Pusher on the backend to publish events when messages are created/deleted | Done   |
| Publish `new-message` event on message create                                     | Done   |
| Publish `message-deleted` event on message delete                                 | Done   |
| Initialize Pusher on the frontend and subscribe to the same channel/events        | Done   |
| Live-update message list (append on `new-message`, remove on `message-deleted`)   | Done   |
| Add `.env` entries for Pusher keys (backend + frontend)                           | Done   |
| Document how to run with Pusher credentials                                       | Done   |

### Challenge 2 — Message search endpoint + realtime filter (backend + frontend)

| Requirement                                                     | Status |
| --------------------------------------------------------------- | ------ |
| Add `GET /api/messages/search?q=term`                           | Done   |
| Case-insensitive search                                         | Done   |
| Results sorted newest first                                     | Done   |
| Reject empty `q`                                                | Done   |
| Max 100 results                                                 | Done   |
| Search input in the UI                                          | Done   |
| 300ms debounce on search input                                  | Done   |
| Loading and empty states                                        | Done   |
| When not searching, show live Pusher-powered feed               | Done   |
| When searching, show filtered results                           | Done   |
| Clearing search restores realtime feed without breaking updates | Done   |

---

## Implemented Features

### Real-time messaging (Pusher Channels)

- **Channel:** `chat-channel`
- **Events:**
  - `new-message` — full message object `{ id, username, message, image_url, created_at }`
  - `message-deleted` — `{ id }`
- **Backend:** Publishes events after successful create/delete via `api/config/pusher.js`
- **Frontend:** Subscribes with `pusher-js` and updates the live feed in place
- **Deduplication:** Messages are deduplicated by `id` to avoid duplicates when the sender receives both the API response and the Pusher event
- **Graceful degradation:** If Pusher credentials are missing or a trigger fails, the REST API still succeeds; realtime sync is skipped and errors are logged

### Message search

- **Endpoint:** `GET /api/messages/search?q=term`
- **Matches:** Username and message text (case-insensitive)
- **Sort:** Newest first (up to 100 results)
- **Frontend:** Debounced search (300ms) with `AbortController` to cancel stale requests
- **UX:** Separate loading, empty, and error states for search vs. the main feed
- **Realtime while searching:** The live feed continues updating in the background via Pusher; clearing the search box restores it. Matching incoming messages are also prepended to active search results

### Existing features (from scaffold)

- Send text messages
- Send messages with image upload (max 5MB)
- Delete messages
- Paginated message list (`GET /api/messages?limit=&offset=`)
- Health check (`GET /api/health`)

---

## API Reference

### Messages

| Method   | Endpoint                      | Description                                                                     |
| -------- | ----------------------------- | ------------------------------------------------------------------------------- |
| `GET`    | `/api/messages`               | List messages (oldest first). Query: `limit` (default 50), `offset` (default 0) |
| `GET`    | `/api/messages/search?q=term` | Search messages. Returns 400 if `q` is empty                                    |
| `GET`    | `/api/messages/:id`           | Get a single message by ID                                                      |
| `POST`   | `/api/messages`               | Create text message. Body: `{ username, message }`                              |
| `POST`   | `/api/messages/with-image`    | Create message with image. FormData: `username`, `message` (optional), `image`  |
| `DELETE` | `/api/messages/:id`           | Delete a message by ID                                                          |

### Health

| Method | Endpoint      | Description         |
| ------ | ------------- | ------------------- |
| `GET`  | `/api/health` | Server health check |

### Search example

```bash
curl "http://localhost:3001/api/messages/search?q=hello"
```

### Create message example

```bash
curl -X POST http://localhost:3001/api/messages \
  -H "Content-Type: application/json" \
  -d '{"username":"Alice","message":"Hello world"}'
```

---

## Environment Variables

### Backend (`api/.env`)

Copy from `api/env.example`:

```env
PORT=3001

# Pusher Configuration (for real-time chat)
PUSHER_APP_ID=your_pusher_app_id
PUSHER_KEY=your_pusher_key
PUSHER_SECRET=your_pusher_secret
PUSHER_CLUSTER=your_pusher_cluster
```

### Frontend (`app/.env`)

Copy from `app/env.example`:

```env
REACT_APP_API_URL=http://localhost:3001

# Pusher Configuration (for real-time chat)
REACT_APP_PUSHER_KEY=your_pusher_key
REACT_APP_PUSHER_CLUSTER=your_pusher_cluster
```

### Pusher setup

1. Create a **Channels** app at [pusher.com](https://pusher.com)
2. Copy **App ID**, **Key**, **Secret**, and **Cluster** from the app dashboard
3. Set all four values in `api/.env`
4. Set only **Key** and **Cluster** in `app/.env` (never expose the secret on the frontend)
5. Restart both dev servers after changing `.env` files

Pusher is optional — the app works without it, but messages will not sync across browser tabs in real time.

---

## Files Added / Modified

### Backend

| File                     | Change                                                                       |
| ------------------------ | ---------------------------------------------------------------------------- |
| `api/config/pusher.js`   | **Added** — Pusher client init, `triggerNewMessage`, `triggerMessageDeleted` |
| `api/routes/messages.js` | **Modified** — search route, Pusher triggers on create/delete                |
| `api/env.example`        | Existing — Pusher env var template                                           |

### Frontend

| File                                 | Change                                                                                         |
| ------------------------------------ | ---------------------------------------------------------------------------------------------- |
| `app/src/App.js`                     | **Modified** — Pusher subscription, search UI, debounced search, separate loading/error states |
| `app/src/App.css`                    | **Modified** — search bar and search error styles                                              |
| `app/src/hooks/useDebouncedValue.js` | **Added** — shared debounce hook for search input                                              |
| `app/env.example`                    | **Added** — frontend env var template                                                          |

---

## Architecture

```
┌─────────────┐     POST/DELETE      ┌─────────────┐     trigger      ┌─────────────┐
│  React App  │ ──────────────────►  │ Express API │ ───────────────► │   Pusher    │
│  (app/)     │ ◄──────────────────  │  (api/)     │                  │  Channels   │
└─────────────┘   REST + subscribe   └─────────────┘                  └──────┬──────┘
       ▲                                                                      │
       └──────────────── new-message / message-deleted ──────────────────────┘

Search flow (independent of Pusher):
  React App ──GET /api/messages/search?q=──► Express API ──► in-memory store
```

### Frontend state model

- **`messages`** — live feed, updated by initial fetch + Pusher events
- **`searchResults`** — populated by the search API while a query is active
- **`searchQuery`** — raw input; **`debouncedSearchQuery`** — 300ms debounced value used for API calls
- When search is active, the UI shows `searchResults`; when cleared, it shows `messages` (which stayed in sync via Pusher)

---

## Manual Test Plan

1. **Realtime sync:** Open two browser tabs at `http://localhost:3000`. Send a message in tab A — it should appear in tab B without refresh.
2. **Realtime delete:** Delete a message in tab A — it should disappear in tab B.
3. **Search:** Type a username or message keyword. After ~300ms, matching results appear with a result count.
4. **Search empty state:** Search for a term with no matches — "No messages match your search." is shown.
5. **Search + realtime:** While searching, send a matching message from another tab — it should appear in search results. Clear the search box — the full live feed is restored.
6. **Without Pusher:** Remove Pusher env vars and restart — create/delete/search still work; only cross-tab sync is disabled.