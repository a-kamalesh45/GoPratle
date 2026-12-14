# Gather — Event Booking & Operations Platform

Gather is a full-stack event booking and governance platform built with **Next.js (TypeScript)**, **Node.js / Express**, and **MongoDB (Mongoose)**. It supports three authenticated roles (`ADMIN`, `CLIENT`, `PROFESSIONAL`), tag- and location-based event discovery, proposal comparison, two-party booking cancellations with immutable replacement lineage, and platform-wide analytics.

---

## Architecture Overview

- **`server/`**: Express 5 REST API with JWT (`HS256`) authentication, `scrypt` password hashing, MongoDB transactions for atomic booking/cancellation/replacement state transitions, and append-only `BookingHistory` & `AdminAuditLog` models.
- **`client/`**: Next.js 16 App Router frontend styled in Gather's warm cream/ivory, deep burgundy, charcoal, muted rose, and warm taupe editorial SaaS design system.

### Key Workflows Implemented

1. **Authenticated Role-Based Access (`ADMIN`, `CLIENT`, `PROFESSIONAL`)**
   - Passwords are stored as `scrypt` salted hashes (`User.passwordHash`).
   - Sessions use signed JWTs verified against MongoDB `User` status (`ACTIVE` / `SUSPENDED`).
   - Account controls and authenticated account switching live in the bottom of the left sidebar.

2. **Tag & Location-Based Event Discovery**
   - Clients create and edit `OPEN` requirements with structured dropdowns (`category`, `eventType`, `city`, `venue`, `eventStartTime`, `eventEndTime`, `budget`, `requiredServices`, `tags`).
   - Professionals only discover `OPEN` events whose city and category/services/tags overlap their `ProfessionalProfile` (`serviceLocations`, `serviceCategories`, `skills`).

3. **Two-Party Cancellation & Replacement Lineage**
   - Neither client nor professional can silently cancel a confirmed booking. Submitting a cancellation request creates a `PENDING` `CancellationRequest` while the `Booking` remains `BOOKED`.
   - The counterparty must `ACCEPT` or `REJECT`. On acceptance, the `Booking` & `Proposal` become `CANCELLED`, the `Requirement` reopens to `OPEN`, and the client can select an eligible `ACTIVE` replacement.
   - Replacement bookings create a new `Booking` document linked via `previousBookingId` and `reassignmentNumber` without overwriting historical records.
   - **Abuse Guardrails**: Maximum 2 client-initiated reassignments per event, 24-hour cutoff for client-initiated cancellations/reassignments, duplicate pending request prevention, and automatic exclusion of previously cancelled/replaced/unavailable professionals.
   - **Admin Overrides**: Administrators can resolve pending cancellations or override cutoffs/caps with a mandatory audited reason.

---

## Demo Login Credentials (Seeded)

Run the idempotent seed script before signing in (see Setup below).

| Role | Name | Email | Password | Seeded Data Notes |
| :--- | :--- | :--- | :--- | :--- |
| **ADMIN** | Operations Admin | `admin@gather.events` | `Admin@Gather2026` | Full platform analytics, overrides, disputes, user management |
| **CLIENT** | Aarav Patel | `aarav@gather.events` | `Gather@2026` | 2 event requirements (1 replaced booking lineage, 1 open with 4 proposals) |
| **CLIENT** | Neha Gupta | `neha@gather.events` | `Gather@2026` | 1 event requirement (booked with a pending two-party cancellation request) |
| **PROFESSIONAL** | Ananya Rao | `ananya@gather.events` | `Gather@2026` | Corporate Conference / Product Launch · Bengaluru, Hyderabad, Pune, Chennai |
| **PROFESSIONAL** | Vikram Mehta | `vikram@gather.events` | `Gather@2026` | Wedding / Private Gala / Music Festival · Jaipur, Udaipur, New Delhi, Mumbai |

Additional seeded professional profiles (`ritika@gather.events`, `sana@gather.events`, `kavya@gather.events`, `arjun@gather.events`, `kabir@gather.events`, `meera@gather.events`) share password `Gather@2026` to provide 4–5 distinct proposals per seeded event.

---

## Local Setup & Running

### Prerequisites
- Node.js 20+
- MongoDB running as a **replica set** (required for MongoDB multi-document transactions).

### 1. Backend (`server/`)

```powershell
cd event-booking-system/server
cp .env.example .env
npm install
npm run seed        # idempotent seed (or `npm run seed:reset` to wipe & reseed)
npm run dev
```

By default, `server/.env` configures `PORT` (e.g., `8000` or `5000`) and `MONGODB_URI`.

### 2. Frontend (`client/`)

```powershell
cd event-booking-system/client
cp .env.example .env.local
npm install
npm run dev
```

Ensure `NEXT_PUBLIC_API_URL` in `client/.env.local` matches the backend port (default `http://localhost:8000`).

---

## Testing & Verification

### Backend Integration Tests
Requires `TEST_MONGODB_URI` pointing to a local replica-set test database (`event_booking_management_phase3_test`):

```powershell
cd event-booking-system/server
npm test
```

### Frontend Typecheck, Lint & Production Build

```powershell
cd event-booking-system/client
npx tsc --noEmit
npm run lint
npm run build
```
