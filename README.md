# Smart Presentation Planner

A full-stack Node.js, Express, and SQLite (`better-sqlite3`) presentation planning, 130 WPM rehearsal timing, export, and fullscreen projector application with a connected single-file frontend in `public/index.html`.

---

## Quick Start

```bash
npm install
npm start
```

The server listens on `process.env.PORT || 3000`, initializes `planner.db` automatically, enables `PRAGMA foreign_keys = ON`, seeds 2 demo presentations (`owner_id: "user_demo_1"`, 7 detailed slides each) if empty, and serves the frontend from `public/`.

---

## SQLite Database Schema (`planner.db`)

Foreign keys are strictly enforced on connection (`PRAGMA foreign_keys = ON`).

### `presentations`

| Column | Type | Constraints |
| :--- | :--- | :--- |
| `id` | `TEXT` | `PRIMARY KEY` |
| `owner_id` | `TEXT` | `NOT NULL` |
| `topic` | `TEXT` | `NOT NULL` |
| `audience` | `TEXT` | `NOT NULL` |
| `duration_minutes` | `INTEGER` | `NOT NULL CHECK (duration_minutes > 0)` |
| `created_at` | `TEXT` | `DEFAULT CURRENT_TIMESTAMP` |

### `slides`

| Column | Type | Constraints |
| :--- | :--- | :--- |
| `id` | `TEXT` | `PRIMARY KEY` |
| `presentation_id` | `TEXT` | `NOT NULL`, `FOREIGN KEY (presentation_id) REFERENCES presentations(id) ON DELETE CASCADE` |
| `sequence` | `INTEGER` | `NOT NULL` |
| `title` | `TEXT` | `NOT NULL` |
| `bullets` | `TEXT` | JSON string array (`NOT NULL`) |
| `notes` | `TEXT` | `DEFAULT ''` |
| `seconds` | `INTEGER` | `NOT NULL CHECK (seconds > 0)` |

---

## Owner Permission Model

Write and destructive mutations enforce ownership at the API layer:

- **Caller Identification**: Read from the `x-user-id` request header (or `owner_id` in the JSON request body as a fallback for `PUT` / `POST`).
- **`PUT /api/presentations/:id/slides`**: Replaces the slide deck inside a SQLite transaction only when the caller ID matches `presentations.owner_id`. Mismatched or missing callers receive **HTTP 403**.
- **`DELETE /api/presentations/:id`**: Deletes the presentation (cascading to all child `slides` rows via `ON DELETE CASCADE`) only when `x-user-id` matches `presentations.owner_id`. Mismatched or missing callers receive **HTTP 403**.

The frontend includes an **Active User** switcher (`user_demo_1`, `user_guest_2`, `user_editor_3`, or custom ID) so you can verify ownership locks directly in the browser.

---

## REST API Endpoints

- `GET /api/health` — Returns `{ "status": "ok", "database": "sqlite" }`.
- `GET /api/presentations` — Lists all presentations ordered newest first.
- `GET /api/presentations/:id` — Returns a presentation with its ordered `slides` array (`bullets` parsed from JSON).
- `POST /api/presentations` — Creates a presentation and auto-generates structured slides proportional to `duration_minutes`. Rejects empty `topic`/`audience` or `duration_minutes <= 0` with **HTTP 400**.
- `PUT /api/presentations/:id/slides` — Atomically replaces all slides in a transaction (requires owner match, else **HTTP 403**).
- `DELETE /api/presentations/:id` — Deletes a presentation and cascades to slides (requires owner match, else **HTTP 403**).

---

## `curl` Verification Commands

Assuming the server is running on `http://localhost:3000`:

### 1. Health Check
```bash
curl -s http://localhost:3000/api/health
```

### 2. List Seeded Presentations (Newest First)
```bash
curl -s http://localhost:3000/api/presentations
```

### 3. Get Single Presentation with Parsed Slides
```bash
curl -s http://localhost:3000/api/presentations/pres_demo_onboarding
```

### 4. Validation Check (Expected HTTP 400)
```bash
curl -i -s -X POST http://localhost:3000/api/presentations \
  -H "Content-Type: application/json" \
  -H "x-user-id: user_demo_1" \
  -d '{"topic":"Invalid Talk","audience":"Engineers","duration_minutes":0}'
```

### 5. Create Presentation (Expected HTTP 201)
```bash
curl -i -s -X POST http://localhost:3000/api/presentations \
  -H "Content-Type: application/json" \
  -H "x-user-id: user_demo_1" \
  -d '{"topic":"Zero-Downtime Postgres Migrations","audience":"Backend Engineers","duration_minutes":10}'
```

### 6. Permission Lock Check on Slide Update (Expected HTTP 403)
```bash
curl -i -s -X PUT http://localhost:3000/api/presentations/pres_demo_onboarding/slides \
  -H "Content-Type: application/json" \
  -H "x-user-id: user_guest_2" \
  -d '{"slides":[{"title":"Unauthorized Edit","bullets":["Blocked"],"notes":"","seconds":60}]}'
```

### 7. Authorized Slide Update (Expected HTTP 200)
```bash
curl -i -s -X PUT http://localhost:3000/api/presentations/pres_demo_onboarding/slides \
  -H "Content-Type: application/json" \
  -H "x-user-id: user_demo_1" \
  -d '{"slides":[{"title":"Updated Opening","bullets":["Concrete bullet 1","Concrete bullet 2"],"notes":"Short rehearsal script.","seconds":90}]}'
```

### 8. Permission Lock & Cascade Delete Check (Expected HTTP 403 then HTTP 200)
Replace `<NEW_ID>` with the `id` returned in step 5:
```bash
# Should fail with HTTP 403
curl -i -s -X DELETE http://localhost:3000/api/presentations/<NEW_ID> \
  -H "x-user-id: user_guest_2"

# Should succeed with HTTP 200 and cascade-delete child slides
curl -i -s -X DELETE http://localhost:3000/api/presentations/<NEW_ID> \
  -H "x-user-id: user_demo_1"
```
