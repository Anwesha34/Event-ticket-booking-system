# TicketFlow — Event Ticket Booking System

A full-stack **Event Ticket Booking System** built with **Test-Driven Development (TDD)** using **Node.js, TypeScript, Express, file-backed SQLite (`node:sqlite`)**, **React, Vite, and Tailwind CSS**.

TicketFlow enables members to discover upcoming events, search and filter by multiple criteria, reserve tickets with real-time transactional seat locking, and cancel bookings before showtime. Administrators have a dedicated Admin Console to create, update, delete events, and manage seat inventory.

---

## Key Features & Business Rules

### Backend API & Persistence
- **File-Backed SQLite Database (`node:sqlite`)**: Persists `users`, `events`, and `bookings` on disk with foreign key constraints and WAL mode enabled (no in-memory database).
- **JWT Authentication & Role-Based Access**:
  - Passwords hashed with `bcryptjs` (`10` salt rounds).
  - Bearer JWT tokens protect all `/api/events/*` and `/api/bookings/*` routes.
  - Admin-only mutations (`POST/PUT/DELETE /api/events`, `POST /api/events/:id/add-seats`) are guarded by `requireAdmin` (`403 Forbidden` for regular users).
- **Enforced Business Rules**:
  - **Unique Event Code**: `event_code` is enforced as unique (case-insensitive via `COLLATE NOCASE`). Creating or updating an event with an existing code returns `409 Conflict`.
  - **Whole-Number Ticket Validation**: Booking requires an integer `tickets >= 1` and `<= seatsAvailable`. Invalid counts (`0`, negatives, decimals, strings, or exceeding available seats) are rejected with `400 Bad Request` without modifying seat inventory.
  - **No Past Event Bookings**: Events whose `dateTime` has already passed cannot be booked (`400 Bad Request`).
  - **Transactional Integrity & Price Snapshot**: Bookings execute inside `BEGIN IMMEDIATE` SQLite transactions to prevent overselling and store `unitPrice` and `totalPrice` at the time of booking (`unitPrice * tickets`), unaffected by later price updates.
  - **Owner-Only Pre-Event Cancellation**: Only the user who created a booking can cancel it (`403 Forbidden` for others, including admins), only before the event starts, and a booking cannot be cancelled twice. Cancelling marks the booking `cancelled` and restores its tickets to `seatsAvailable`.

### Frontend SPA (React + TypeScript + Tailwind CSS)
- **Authentication Screen**: Sign In / Create Account tabs with accessible autofill metadata, password visibility toggle, and one-click Demo User / Demo Admin quick-fill buttons.
- **Upcoming Events Dashboard**: Live stats summary, responsive event cards with category badges, seat availability indicators, and a **Book** button automatically disabled for **Sold Out** or **Already Started** events.
- **Multi-Criteria Search**: Filter upcoming events by name, venue, category, date range (`startDate`–`endDate`), and price range (`minPrice`–`maxPrice`).
- **Accessible Native `<dialog>` Modals**: Built with HTML `<dialog>` (`showModal()`), keyboard `Esc` support, and light-dismiss backdrop handling for ticket booking, event creation/editing, seat additions, and delete confirmations.
- **My Bookings Page**: Displays booking history, price breakdown, status badges, and **Cancel Booking** buttons for eligible reservations.
- **Admin Console**: Dedicated management view with a past-events toggle, inline event creation/editing, seat replenishment, and deletion.

---

## Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Backend** | Node.js v22, TypeScript, Express 4, `node:sqlite`, `jsonwebtoken`, `bcryptjs`, `zod` |
| **Frontend** | React 18, TypeScript, Vite 5, Tailwind CSS v4, Lucide Icons |
| **Testing** | Vitest, Supertest, `@vitest/coverage-v8`, React Testing Library, jsdom |

---

## Project Structure

```text
event-ticket-booking-system/
├── backend/
│   ├── src/
│   │   ├── db/
│   │   │   ├── database.ts       # SQLite schema & immediate transaction helper
│   │   │   └── seedData.ts       # Idempotent demo users & sample events seeder
│   │   ├── middleware/auth.ts    # JWT authentication & admin role guards
│   │   ├── routes/               # authRoutes.ts, eventRoutes.ts, bookingRoutes.ts
│   │   ├── services/             # authService.ts, eventService.ts, bookingService.ts
│   │   ├── types/index.ts        # Shared domain & API interfaces
│   │   ├── utils/errors.ts       # AppError & global Express error handler
│   │   ├── app.ts                # Express app factory
│   │   ├── seed.ts               # CLI seeder script
│   │   └── server.ts             # HTTP server entrypoint
│   └── tests/                    # TDD integration tests (auth, events, bookings, edge cases)
├── frontend/
│   ├── src/
│   │   ├── api/client.ts         # Typed REST client
│   │   ├── components/           # AuthView, EventCard, EventSearchBar, Modals, MyBookings, AdminConsole
│   │   ├── __tests__/App.test.tsx
│   │   └── App.tsx
├── docs/screenshots/             # Live UI verification screenshots
├── prompts/                      # Raw AI conversation history
└── README.md
```

---

## Local Setup & Run Instructions

### Prerequisites
- **Node.js 22+** (built-in `node:sqlite` requires Node 22.5+)
- **npm 10+**

### 1. Clone & Install Dependencies

```bash
# Backend
cd backend
npm install

# Frontend
cd ../frontend
npm install
```

### 2. Configure Environment (Optional)
The backend works out of the box with sensible defaults (`PORT=4000`, `DATABASE_PATH=./data/events.db`). To customize settings, copy `backend/.env.example` to `backend/.env`:

```bash
cd backend
cp .env.example .env
```

### 3. Run the Application

Open two terminals:

**Terminal 1 — Backend API (`http://localhost:4000`)**
```bash
cd backend
npm run dev
```
> On first startup with an empty database, the server automatically seeds 2 demo accounts and 6 sample events. You can also run `npm run seed` manually at any time.

**Terminal 2 — Frontend SPA (`http://localhost:5173`)**
```bash
cd frontend
npm run dev
```

Open `http://localhost:5173` in your browser. Vite proxies `/api/*` requests directly to `http://localhost:4000`.

### Demo Credentials

| Role | Email | Password |
| :--- | :--- | :--- |
| **Member (User)** | `alex@ticketflow.dev` | `User@1234` |
| **Administrator** | `admin@ticketflow.dev` | `Admin@1234` |

---

## REST API Reference

| Method & Endpoint | Access | Description |
| :--- | :--- | :--- |
| `POST /api/auth/register` | Public | Register a new user account and receive a JWT |
| `POST /api/auth/login` | Public | Authenticate user and receive a JWT |
| `GET /api/events` | Authenticated | List all upcoming events ordered chronologically |
| `GET /api/events/search` | Authenticated | Search upcoming events (`name`, `venue`, `category`, `startDate`, `endDate`, `minPrice`, `maxPrice`) |
| `POST /api/events` | Admin only | Create a new event (`eventCode` must be unique) |
| `PUT /api/events/:id` | Admin only | Update event details (`eventCode` uniqueness preserved) |
| `DELETE /api/events/:id` | Admin only | Delete an event |
| `POST /api/events/:id/book` | Authenticated | Book `{ "tickets": N }` seats for an upcoming event |
| `POST /api/events/:id/add-seats` | Admin only | Add `{ "seats": N }` seats to an event |
| `GET /api/bookings/me` | Authenticated | View logged-in user's bookings |
| `POST /api/bookings/:id/cancel` | Booking owner | Cancel a confirmed booking before event start and restore seats |

---

## Screenshots

### 1. Sign In & Quick Demo Access
![Sign In Page](docs/screenshots/01-auth.png)

### 2. Upcoming Events Dashboard & Search
![Upcoming Events Dashboard](docs/screenshots/02-events-dashboard.png)

### 3. Book Event Tickets Modal
![Book Tickets Modal](docs/screenshots/03-book-modal.png)

### 4. My Bookings & Cancellation
![My Bookings Page](docs/screenshots/04-my-bookings.png)

### 5. Admin Console
![Admin Console](docs/screenshots/05-admin-console.png)

---

## Test Report

### Backend Suite (`cd backend && npm run test:coverage`)
- **Test Files**: 4 passed (`tests/auth.test.ts`, `tests/events.test.ts`, `tests/bookings.test.ts`, `tests/edgeCases.test.ts`)
- **Tests**: **38 passed / 38 total**
- **Coverage (`v8`)**:
  - **Statements**: **96.12%**
  - **Branches**: **91.86%**
  - **Functions**: **100%**
  - **Lines**: **96.12%**

```text
File               | % Stmts | % Branch | % Funcs | % Lines
-------------------|---------|----------|---------|--------
All files          |   96.12 |    91.86 |     100 |   96.12
 src/app.ts        |     100 |      100 |     100 |     100
 src/db/database.ts|   95.83 |       75 |     100 |   95.83
 src/db/seedData.ts|     100 |      100 |     100 |     100
 src/middleware    |   78.57 |    82.35 |     100 |   78.57
 src/routes        |   96.72 |    93.02 |     100 |   96.72
 src/services      |   96.76 |    93.38 |     100 |   96.76
 src/utils         |   90.32 |    85.71 |     100 |   90.32
```

### Frontend Suite (`cd frontend && npm test`)
- **Test Files**: 1 passed (`src/__tests__/App.test.tsx`)
- **Tests**: **3 passed / 3 total** (Auth & Demo Sign-In, Sold-Out/Started button disabling, Ticket Booking modal & cancellation flow, Registration & Event Search, and Admin Console event creation)

---

## My AI Usage

### AI Tools Used
- **Antigravity (powered by Gemini)**: Used as an agentic pair-programming assistant throughout the entire development lifecycle.

### How I Used AI
1. **Architecture & Schema Design**: Used Antigravity to design the three-table SQLite schema (`users`, `events`, `bookings`), immediate-transaction concurrency protection (`BEGIN IMMEDIATE`), and clean separation between Express routes, Zod-validated service classes, and middleware.
2. **Test-Driven Development (Red-Green-Refactor)**: Instructed Antigravity to write failing Supertest/Vitest integration tests before implementing each backend domain module (`auth`, `events`, `bookings`), verifying the failing state first, then implementing minimal clean code to pass all assertions and committing each TDD phase with `Co-authored-by` trailers.
3. **Frontend Engineering & Web Best Practices**: Used Antigravity along with `modern-web-guidance` checks to build accessible native `<dialog>` modals (with `showModal()`, `closedby="any"` and pointer fallback, and `overscroll-behavior: contain`), proper autofill attributes (`autocomplete="username"`, `current-password`, `new-password`), and responsive Tailwind CSS layouts.
4. **End-to-End Verification**: Ran live backend and frontend servers and used automated browser verification to test sign-in, ticket booking, cancellation seat restoration, and admin management while capturing real application screenshots.

### Reflection on Workflow Impact
Using an AI coding partner accelerated boilerplate setup and helped catch subtle edge cases early—such as case-insensitive `event_code` uniqueness (`COLLATE NOCASE`), preserving booking price snapshots if an admin edits ticket prices later, preventing double-cancellations, and handling Vite/Vitest module resolution for Node 22's built-in `node:sqlite`. Maintaining a strict Red-Green-Refactor commit discipline kept AI-generated implementations tightly scoped to verified specifications and prevented unrequested complexity.

---

## Chat History (`prompts/`)
The complete, unedited conversation export from the AI coding session is stored in [`prompts/antigravity-session.jsonl`](prompts/antigravity-session.jsonl).
