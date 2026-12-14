# Gather — Event Booking System

Gather is a full-stack event booking platform that connects clients organizing events with service professionals. Clients publish event requirements, compare proposals, and manage confirmed bookings, while two-party cancellation approvals, replacement tracking, disputes, and admin oversight are enforced on the backend.

## Tech Stack

- **Frontend:** Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS
- **Backend:** Node.js 20+, Express 5
- **Database:** MongoDB with Mongoose 9
- **Authentication:** `HS256` JWT (via Node `node:crypto`) and `scrypt` password hashing

## Features

- **Role-Based Access Control:** Separate workflows and permissions for `ADMIN`, `CLIENT`, and `PROFESSIONAL` accounts.
- **Event Requirements & Discovery:** Structured requirement creation and filtering by category, required services, tags, and city.
- **Proposal & Booking Lifecycle:** Proposal submission, quotation comparison, booking confirmation, and backend-enforced states (`ACTIVE`, `BOOKED`, `CANCELLED`, `REPLACED`).
- **Two-Party Cancellation & Reassignment:** Counterparty accept/reject workflow, immutable booking history, replacement professional selection, max 2 client reassignments per event, and a 24-hour cancellation cutoff.
- **Disputes & Admin Governance:** Dispute filing and resolution, admin cancellation overrides with mandatory reasons, audit logs, and platform analytics.

## Project Structure

```text
event-booking-system/
├── client/                     # Next.js frontend
│   ├── src/app/                # App Router pages (admin, bookings, disputes, login, profile, proposals, register, requirements, workspace)
│   ├── src/components/         # UI and role-specific components
│   ├── src/lib/                # API client and shared utilities
│   └── src/types/              # TypeScript interfaces
└── server/                     # Express backend
    ├── api/                    # Serverless entry point
    └── src/
        ├── config/             # Environment and MongoDB connection setup
        ├── constants/          # Roles and booking rules
        ├── controllers/        # Request handlers
        ├── middleware/         # Auth, role guards, validation, error handling
        ├── models/             # Mongoose schemas
        ├── routes/             # API route definitions
        ├── seed/               # Idempotent seed script
        ├── services/           # Transactional business logic
        └── utils/              # Shared helpers
```

## Getting Started

### Prerequisites

- Node.js `>= 20.0.0` and npm
- MongoDB running as a **replica set** (local replica set or MongoDB Atlas) for multi-document transactions

### Installation

1. Install backend dependencies:

```bash
cd server
npm install
```

2. Install frontend dependencies:

```bash
cd ../client
npm install
```

3. Create environment files from the provided examples (from the `event-booking-system/` root):

```bash
cp server/.env.example server/.env
cp client/.env.example client/.env.local
```

## Environment Variables

### Backend (`server/.env`)

| Variable | Required | Description | Example |
| :--- | :--- | :--- | :--- |
| `MONGODB_URI` | Required in production | MongoDB Atlas or replica-set URI (defaults locally to `mongodb://127.0.0.1:27017/event_booking_management` in non-production) | `mongodb+srv://<username>:<password>@<cluster>.mongodb.net/<database>?retryWrites=true&w=majority` |
| `AUTH_SECRET` | Recommended | Secret key used to sign and verify JWT tokens | `replace-with-a-long-random-secret` |
| `PORT` | Optional | Local HTTP port (`server` defaults to `5000`; set `8000` to match `client/.env.example`) | `8000` |
| `CORS_ORIGIN` | Optional | Comma-separated list of allowed frontend origins | `http://localhost:3000` |
| `NODE_ENV` | Optional | Runtime environment (`development` or `production`) | `development` |
| `TEST_MONGODB_URI` | Optional | Isolated local replica-set URI for integration tests | `mongodb://127.0.0.1:27018/event_booking_management_phase3_test?replicaSet=rs0` |

### Frontend (`client/.env.local`)

| Variable | Required | Description | Example |
| :--- | :--- | :--- | :--- |
| `NEXT_PUBLIC_API_URL` | Optional | Base URL of the backend API (defaults to `http://localhost:8000`) | `http://localhost:8000` |

## Running Locally

Make sure `PORT` in `server/.env` (e.g., `8000`) matches `NEXT_PUBLIC_API_URL` in `client/.env.local`.

1. **(Optional) Seed the database:**

```bash
cd server
npm run seed
```

To wipe and re-seed sample data:

```bash
npm run seed:reset
```

2. **Start the backend:**

```bash
cd server
npm run dev
```

Or run without `nodemon`:

```bash
npm start
```

3. **Start the frontend (in a new terminal):**

```bash
cd client
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

## API Information

- **Default Local Base URL:** `http://localhost:8000`
- **Service Status:** `GET /`

### Route Groups (`/api`)

- `/api/health` — API and MongoDB connection health status
- `/api/auth` — User registration, login, current user, and profile endpoints
- `/api/requirements` — Event requirement creation, updates, discovery, and history
- `/api/proposals` — Professional proposal submission and status management
- `/api/bookings` — Confirmed bookings and replacement selection
- `/api/cancellation-requests` — Two-party cancellation requests and responses
- `/api/disputes` — Dispute submission and management
- `/api/admin` — Platform analytics, user status management, audit logs, and overrides
