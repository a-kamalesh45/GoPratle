# Gather — Event Booking & Operations Platform: Architecture Notes

> **Document Purpose:** Technical reference and walkthrough guide covering the full-stack codebase in `event-booking-system/` (`client/` and `server/`). Every file path, schema field, function name, status label, and API route below is verified directly against the source code.

---

## Feature Implementation Status Summary

| Capability | Status | Codebase Reality |
| :--- | :--- | :--- |
| Three-role RBAC (`CLIENT`, `PROFESSIONAL`, `ADMIN`) | **IMPLEMENTED** | Enforced in `server/src/middleware/authMiddleware.js` (`authenticate`, `requireRoles`) and service ownership checks. |
| JWT (`HS256`) + `scrypt` password authentication | **IMPLEMENTED** | `signToken`/`verifyToken` in `authMiddleware.js`; `hashPassword`/`verifyPassword` in `server/src/utils/password.js`. |
| Demo role toggle + account dropdown (`demo-session`) | **PARTIALLY IMPLEMENTED** (intentional demo convenience) | `POST /api/auth/demo-session` issues real signed JWTs for the 5 seeded demo IDs (`client-1`, `client-2`, `pro-1`, `pro-2`, `admin-1`) without password entry. Would be removed/disabled in production. |
| Event requirement creation & editing (`OPEN` only) | **IMPLEMENTED** | `requirementService.js` (`createRequirement`, `updateRequirement`) + `RequirementFormModal.tsx`. |
| Tag, service, category & city-based discovery matching | **IMPLEMENTED** | `computeProfessionalMatch()` in `server/src/services/requirementService.js` filters `OPEN` events for professionals using `ProfessionalProfile`. |
| Proposal submission, editing & withdrawal (`ACTIVE`) | **IMPLEMENTED** | `proposalService.js` (`submitProposal`, `updateProposal`, `withdrawProposal`) + `proposals/page.tsx`. |
| Initial booking & atomic single-booking lock | **IMPLEMENTED** | `bookingService.selectInitialBooking` with MongoDB transactions + partial unique indexes on `Proposal` and `Booking`. |
| Two-party cancellation request & counterparty approval | **IMPLEMENTED** | `CancellationRequest` model + `bookingService.requestCancellation` and `respondToCancellationRequest`. |
| Replacement selection with immutable booking lineage | **IMPLEMENTED** | `bookingService.reassignBooking` creates a new `Booking` linked via `previousBookingId` and `reassignmentNumber`. |
| 24-hour cutoff, max 2 reassignments, disqualified-pro blocks | **IMPLEMENTED** | Enforced in `bookingService.js` (`BOOKING_CUTOFF_MS`, `MAX_REASSIGNMENTS`, `assertProfessionalEligibleForSelection`). |
| Admin overrides, cancellation reviews, disputes & analytics | **IMPLEMENTED** | `adminService.js` (`getPlatformAnalytics`, `overrideCancelBooking`, `overrideReassignBooking`, `overrideRequirement`, `updateUserStatus`) and `disputeService.js`. |
| Append-only `BookingHistory` & `AdminAuditLog` protection | **IMPLEMENTED** | `server/src/models/appendOnlyPlugin.js` blocks updates/deletes at Mongoose hook level. |
| Real-time notifications (email/SMS/WebSockets) | **NOT IMPLEMENTED** | Pending cancellation requests are surfaced via in-app UI queries on `/workspace` and `/bookings`. |
| Payments, escrow, invoicing, or post-event rating submission | **NOT IMPLEMENTED** | `quoteAmount` and `ProfessionalProfile.rating` are tracked as numbers; no payment gateway or review-submission endpoint exists. |
| Direct client–professional chat / file image uploads | **NOT IMPLEMENTED** | Communication happens via proposal descriptions, cancellation reasons, and dispute fields; portfolio items store text metadata only. |

---

## 1. Project Overview

### What the Application Does
**Gather** is a full-stack event booking and operations platform connecting **Clients** (who commission events), **Professionals** (who quote on and deliver event services), and **Administrators** (who monitor platform analytics, resolve disputes, audit cancellations, and execute policy overrides).

Unlike simple job boards where bookings overwrite previous records, Gather models an **immutable booking lifecycle**:
1. Clients publish structured event requirements with categories, event types, cities, venues, schedules, budgets, required services, and discovery tags.
2. Professionals only discover `OPEN` events matching their `ProfessionalProfile` (operating cities + overlapping categories/services/tags).
3. Professionals submit quotations (`ACTIVE` proposals). Clients compare profiles and select one professional (`BOOKED`), creating an immutable `Booking` document.
4. Neither party can silently cancel a confirmed booking: initiating cancellation creates a `PENDING` `CancellationRequest` that keeps the booking `BOOKED` until the counterparty accepts (`ACCEPT`) or rejects (`REJECT`).
5. Once accepted, the booking becomes `CANCELLED`, the requirement reopens to `OPEN`, and the client can select an eligible replacement (up to 2 client-initiated reassignments, outside the 24-hour pre-event cutoff). Each replacement creates a new `Booking` linked to the prior one via `previousBookingId`.
6. Every booking, cancellation, replacement, dispute resolution, user suspension, and override is logged in append-only collections (`BookingHistory` and `AdminAuditLog`).

### Technology Stack

| Layer | Technology | Version (`package.json`) | Purpose |
| :--- | :--- | :--- | :--- |
| Frontend Framework | Next.js (App Router, Turbopack) | `16.5.1` | Routing, React client/server boundary, static prerendering & production build (`cacheComponents`, `partialPrefetching` enabled in `next.config.ts`). |
| UI Library & Language | React & TypeScript | `19.3.1` / `5.x` | Component state, typed API contracts (`client/src/types/index.ts`), compile-time safety. |
| Styling & Fonts | Tailwind CSS v4 + custom CSS (`globals.css`, `landing.css`) + `next/font/google` (`Instrument_Serif`, `Inter`) | `4.3.3` | Editorial SaaS design system with cream/ivory/linen surfaces, deep burgundy accent, and espresso-charcoal sidebar. |
| Backend Runtime & HTTP | Node.js + Express | Express `5.3.0` | REST API routing, native async error forwarding (Express 5), JSON middleware, CORS. |
| ODM & Database | Mongoose + MongoDB (Replica Set) | Mongoose `9.13.4` | Schema validation, aggregation pipelines, partial unique indexes, and multi-document ACID transactions. |
| Backend Utilities | `dotenv`, `cors`, Node built-in `node:crypto` & `node:test` | `dotenv 18.0.10`, `cors 2.8.6` | Environment config, CORS, `scrypt` password hashing, `HS256` JWT signing, and integration tests. |

### Overall Architecture

```text
┌─────────────────────────────────────────────────────────────────────────┐
│ Next.js 16 Frontend (client/)                                           │
│  AppShell + RoleProvider (JWT in localStorage)                          │
│  Pages: /, /workspace, /requirements/[id], /bookings, /proposals,       │
│         /disputes, /admin, /profile, /login, /register                  │
│  API Client: client/src/lib/api.ts (fetch + Authorization: Bearer JWT)  │
└───────────────────────────────────┬─────────────────────────────────────┘
                                    │ HTTP / JSON (NEXT_PUBLIC_API_URL)
                                    ▼
┌─────────────────────────────────────────────────────────────────────────┐
│ Express 5 Backend (server/)                                             │
│  app.js -> Routes -> Middleware (authenticate, requireRoles,            │
│  validateObjectId) -> Controllers -> Services (Transactions & Rules)    │
│  -> Error Handler (errorHandler.js)                                     │
└───────────────────────────────────┬─────────────────────────────────────┘
                                    │ Mongoose 9 (Replica Set / Atlas)
                                    ▼
┌─────────────────────────────────────────────────────────────────────────┐
│ MongoDB Collections                                                     │
│  users | professionalprofiles | requirements | proposals | bookings     │
│  cancellationrequests | bookinghistories | cancellationreviews |        │
│  disputes | adminauditlogs                                              │
└─────────────────────────────────────────────────────────────────────────┘
```

---

## 2. Frontend Architecture

### Folder Structure & Important Files (`client/src/`)

- **`app/` (Next.js App Router pages & global styles)**
  - `layout.tsx` — Loads `Instrument_Serif` (`--font-serif`) and `Inter` (`--font-inter`), wraps the tree in `RoleProvider` and `AppShell`.
  - `globals.css` & `landing.css` — Complete design tokens and responsive layout rules.
  - `page.tsx` — Public editorial landing page (`LandingPage`).
  - `workspace/page.tsx` — Role-adaptive main workspace (`RequirementsDashboard`).
  - `requirements/[id]/page.tsx` — Dynamic event dossier page (`RequirementDetails`).
  - `bookings/page.tsx` — Unified bookings & two-party cancellation requests hub.
  - `proposals/page.tsx` — Professional quotation manager & admin all-proposals ledger.
  - `disputes/page.tsx` — Dispute submission & admin adjudication desk.
  - `admin/page.tsx` — Tabbed Admin Governance Console (Analytics, Users, Cancellations/Overrides, Audit logs).
  - `profile/page.tsx` — Account settings, password change, and Professional Profile editor.
  - `login/page.tsx` & `register/page.tsx` — Email/password login and Client/Professional registration.
- **`components/`**
  - `dashboard/RoleProvider.tsx` — Auth/session React Context managing JWT state, auto-session initialization, role/account switching, login, register, and logout.
  - `dashboard/AppShell.tsx` — Charcoal left sidebar, role-tailored navigation, bottom Role Toggle (`Client` / `Pro` / `Admin`) + Account Dropdown + profile links, minimal topbar breadcrumb, mobile slide-over drawer.
  - `dashboard/RequirementsDashboard.tsx` — Distinct Client, Professional, and Admin views on `/workspace`.
  - `dashboard/RequirementFormModal.tsx` — Create & edit requirement modal using `SearchableSelect` and `MultiSelectTags`.
  - `requirements/RequirementDetails.tsx` — Event dossier with masthead specs, proposals table, proposal comparison drawer, professional profile drawer, booking/cancellation rail, and chronological timeline.
  - `requirements/ProposalTable.tsx` — Proposals table disabling selection for unavailable or previously cancelled/replaced professionals.
  - `booking-history/BookingHistoryTimeline.tsx` — Chronological timeline rendering append-only `BookingHistory` entries.
  - `admin/AdminAnalyticsView.tsx` — SVG ring gauges, monthly bar charts, horizontal category/city distributions, and professional activity table.
  - `ui/FormControls.tsx` — Reusable `SearchableSelect`, `MultiSelectTags`, and slide-over `ContextDrawer`.
  - `dashboard/EditorialModal.tsx`, `FeedbackStates.tsx`, `MetricCard.tsx`, `StatusBadge.tsx`.
  - `landing/` — `LandingPage.tsx`, `LandingNavbar.tsx`, `BrutalistButton.tsx`, `HeroEventStationery.tsx`, `WeddingStationeryCard.tsx`, `HeroCalendarCard.tsx`, `CorporateStationeryCard.tsx`.
- **`lib/` & `types/`**
  - `lib/api.ts` — Centralized typed HTTP client.
  - `lib/format.ts` — `INR` currency (`en-IN`), date/time formatting, and `getErrorMessage()`.
  - `types/index.ts` — All TypeScript interfaces mirroring backend responses.

### How API Calls Are Made (`client/src/lib/api.ts`)
- Base URL reads `process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'`.
- `request<T>(path, method, options, body)` attaches `Accept: application/json`, `Content-Type: application/json` (when `body` is present), and `Authorization: Bearer <token>` from `options.token` or `localStorage.getItem('gather_auth_token')` (`TOKEN_STORAGE_KEY`).
- Uses `cache: 'no-store'` so dashboard views always reflect fresh database state.
- Parses `{ success, data, message }`; non-2xx or `success: false` responses throw `ApiError(message, status)`.

### State & Data Fetching Patterns
- **Session State (`RoleProvider.tsx`)**: Holds `user`, `professionalProfile`, `token`, `accounts`, `loading`, and `switching`. On mount, checks `localStorage` via `GET /api/auth/me`; if missing/invalid, automatically initializes a real JWT session for `'client-1'` via `POST /api/auth/demo-session`. Also listens to `window` `'storage'` events for multi-tab sync.
- **Page Data Fetching**: Client components use `useEffect` with `AbortController` and a composite `requestKey` (e.g., `` `${role}:${token}:${reloadNonce}` ``). Comparing `loadedKey !== requestKey` derives `loading` cleanly without synchronous `setState` inside effects. Mutations increment `reloadNonce` (`setReloadNonce(n => n + 1)`) to re-fetch fresh server state.

### How User Roles Affect the UI
- **Sidebar Navigation (`AppShell.tsx`)**:
  - `CLIENT`: Overview (`/workspace`), Bookings (`/bookings`), Disputes (`/disputes`), Settings (`/profile`).
  - `PROFESSIONAL`: Opportunities (`/workspace`), My proposals (`/proposals`), Bookings (`/bookings`), Disputes (`/disputes`), Pro profile (`/profile`).
  - `ADMIN`: Overview (`/workspace`), All proposals (`/proposals`), Bookings (`/bookings`), Disputes (`/disputes`), Admin console (`/admin`), Settings (`/profile`).
- **Workspace (`/workspace`)**:
  - `CLIENT`: Sees "+ Commission event" CTA, incoming cancellation alert strip, personal metrics, and their own requirements with an `Edit` button on `OPEN` events.
  - `PROFESSIONAL`: Sees active discovery profile summary (`serviceCategories`, `serviceLocations`, `skills`), matched event opportunities with `matchScore` / `matchedCriteria`, and `My proposal` status.
  - `ADMIN`: Sees `AdminAnalyticsView` (platform KPIs, conversion/cancellation rings, SVG charts, professional activity) above the full requirements ledger.
- **Event Dossier (`/requirements/[id]`)**:
  - `CLIENT` sees proposal booking/replacement buttons, side-by-side comparison drawer, and cancellation request/response controls.
  - `PROFESSIONAL` sees their own proposal only, submit/edit/withdraw controls on `OPEN` events, or cancellation request/response controls on `BOOKED` engagements.
  - `ADMIN` sees all proposals plus override controls (override cancel, force-book/override reassign, status override, reset reassignment count, resolve pending cancellation requests).

---

## 3. Backend Architecture

### Entry Point & Initialization
1. `server/src/server.js` calls `connectDatabase()` (`server/src/config/database.js`, which connects Mongoose to `mongoUri` from `server/src/config/env.js`) and starts `app.listen(port)`.
2. `server/src/app.js` configures:
   - `cors()`, `express.json()`
   - Route mounts: `/api/health`, `/api/auth`, `/api/requirements`, `/api/proposals`, `/api/bookings`, `/api/cancellation-requests`, `/api/disputes`, `/api/admin`
   - Terminal middleware: `notFound` (`404`) and `errorHandler`.
3. *(Note: `server/src/config/db.js` and `server/src/middleware/errorMiddleware.js` exist in the tree as empty 0-byte legacy files and are unused.)*

### Routes → Controllers → Services → Middleware
- **Routes (`server/src/routes/*.js`)**: Bind URL paths, attach `authenticate`, `requireRoles(...)`, and `validateObjectId(param, label)` before invoking controller handlers.
- **Controllers (`server/src/controllers/*.js`)**: Extract params/query/body, perform basic shape validation (e.g., `getValidProposalId`, `getStringQuery`), delegate business logic to services, and send `{ success: true, message?, data }`.
- **Services (`server/src/services/*.js`)**: Own all domain rules, MongoDB queries/aggregations, ACID transactions (`runTransaction`), history appending (`recordHistory`), and audit logging (`recordAudit`).

### Authentication & Role-Based Authorization
- **`signToken(user)` (`server/src/middleware/authMiddleware.js`)**: Signs a standard 3-part `HS256` JWT (`header.payload.signature`) using `AUTH_SECRET` (with a 7-day `exp`). Payload carries `sub` (`userId`), `role`, `name`, `email`, `iat`, `exp`.
- **`authenticate` (`authMiddleware.js`)**: Extracts `Bearer <token>`, verifies HMAC signature via `crypto.timingSafeEqual` and checks expiration. When MongoDB is connected (`readyState === 1`), `resolveUserFromToken` queries `User.findOne({ userId: verified.id })` to verify the account exists and is not `SUSPENDED` (`403`), populating `req.user` directly from DB state.
- **`requireRoles(...allowedRoles)`**: Middleware returning `401` if `!req.user` and `403` if `!allowedRoles.includes(req.user.role)`.
- **Resource Ownership**: Enforced inside services (e.g., `assertClientOwnership`, `assertCanViewRequirement`, `proposalDetails.professionalId !== user.id`, counterparty checks in `respondToCancellationRequest`).

### Request Validation & Error Handling
- `validateObjectId.js` checks `mongoose.isObjectIdOrHexString(...)` on route parameters and returns `400` immediately if invalid.
- Services throw `createHttpError(statusCode, message)` (`server/src/utils/httpError.js`).
- Because Express 5 automatically forwards rejected promises from `async` route handlers, errors flow directly into `server/src/middleware/errorHandler.js`:
  - `ValidationError` / `CastError` → `400`
  - Mongo duplicate key (`error.code === 11000`) → `409` (`'A conflicting record already exists.'`)
  - Status `>= 500` logs to console and returns generic `'Internal server error'` (never leaking stack traces to clients).

### Complete Request Lifecycle Example (`POST /api/bookings/:id/cancellation-requests`)
1. Client calls `requestBookingCancellation(bookingId, { reason, explanation })` in `client/src/lib/api.ts` with `Authorization: Bearer <jwt>`.
2. Express routes `/api/bookings` → `bookingRoutes.js`.
3. `router.use(authenticate)` verifies the JWT signature and fetches `User` from MongoDB, setting `req.user`.
4. `validateObjectId('id', 'booking')` validates `:id` is a valid 24-hex ObjectId (`400` otherwise).
5. `requireRoles('CLIENT', 'PROFESSIONAL', 'ADMIN')` checks role (`403` otherwise).
6. `bookingController.requestBookingCancellation` validates non-empty `reason` (`400` if blank) and calls `bookingService.requestCancellation`.
7. Inside `runTransaction` (`readConcern: 'snapshot'`, `writeConcern: 'majority'`):
   - Loads `Booking` (`404` if missing, `409` if `status !== 'BOOKED'`).
   - Checks `booking.clientId === user.id` / `booking.professionalId === user.id` (`403` otherwise).
   - For `CLIENT`, calls `getRequirementOrThrow` which checks `assertEventIsOutsideCutoff` (`409` if `<= 24h`).
   - Checks no `PENDING` `CancellationRequest` already exists (`409`).
   - Creates `CancellationRequest` (`status: 'PENDING'`) — leaving `Booking`, `Proposal`, and `Requirement` as `BOOKED`.
   - Appends an `AdminAuditLog` entry (`action: 'CANCELLATION_REQUESTED'`).
8. Controller responds `201 Created` with `{ success: true, data: { cancellationRequest, booking, requirementStatus } }`.
9. Frontend increments `reloadNonce`, re-fetching dossier/bookings state cleanly.

---

## 4. MongoDB Schema Design

### Collections & Fields

1. **`User` (`server/src/models/User.js`)**
   - `userId` (`String`, required, unique), `name` (`String`, required), `email` (`String`, required, unique, lowercase), `role` (`'CLIENT' | 'PROFESSIONAL' | 'ADMIN'`), `accountStatus` (`'ACTIVE' | 'SUSPENDED'`, default `'ACTIVE'`), `phone` (`String`), `city` (`String`), `passwordHash` (`String`, required, `select: false`), `createdAt`, `updatedAt`.
   - Index: `{ role: 1, accountStatus: 1 }`.

2. **`ProfessionalProfile` (`server/src/models/ProfessionalProfile.js`)**
   - `userId` (`String`, required, unique), `headline` (`String`), `bio` (`String`), `serviceCategories` (`[String]`), `skills` (`[String]`), `serviceLocations` (`[String]`), `portfolio` (`[{ title, category, city, year, description }]`), `availability` (`'AVAILABLE' | 'LIMITED' | 'UNAVAILABLE'`), `rating` (`Number`, 0–5), `completedEventsCount` (`Number`), `yearsExperience` (`Number`), timestamps.
   - Indexes: `{ serviceCategories: 1 }`, `{ serviceLocations: 1 }`, `{ skills: 1 }`.

3. **`Requirement` (`server/src/models/Requirement.js`)**
   - `title` (`String`, required), `description` (`String`), `category` (`String`, required), `eventType` (`String`, default `'In-Person'`), `city` (`String`, required), `venue` (`String`), `eventStartTime` (`Date`, required), `eventEndTime` (`Date`), `budget` (`Number`, min 0), `requiredServices` (`[String]`), `tags` (`[String]`), `clientId` (`String`), `clientName` (`String`), `status` (`'OPEN' | 'BOOKED' | 'COMPLETED' | 'CANCELLED'`, default `'OPEN'`), `bookingCount` (`Number`), `reassignmentCount` (`Number`), `proposals` (`[ObjectId -> Proposal]`), timestamps.
   - Indexes: `{ status: 1, eventStartTime: 1 }`, `{ city: 1, category: 1 }`, `{ clientId: 1, status: 1 }`, `{ tags: 1 }`, `{ requiredServices: 1 }`.

4. **`Proposal` (`server/src/models/Proposal.js`)**
   - `requirementId` (`ObjectId -> Requirement`, required), `professionalId` (`String`), `professionalName` (`String`, required), `quoteAmount` (`Number`, min 0, required), `description` (`String`), `notes` (`String`), `services` (`[String]`), `availability` (`String`), `status` (`'ACTIVE' | 'BOOKED' | 'CANCELLED' | 'REPLACED'`, default `'ACTIVE'`), `cancellationReason` (`String`), `cancelledBy` (`String`), `cancelledByRole` (`String`), `cancelledAt` (`Date`), timestamps.
   - Indexes: `{ requirementId: 1, status: 1 }`, `{ professionalId: 1, status: 1 }`, plus **partial unique index** `one_booked_proposal_per_requirement` (`{ requirementId: 1 }` where `{ status: 'BOOKED' }`).

5. **`Booking` (`server/src/models/Booking.js`)**
   - `requirementId` (`ObjectId -> Requirement`), `proposalId` (`ObjectId -> Proposal`), `clientId` (`String`), `clientName` (`String`), `professionalId` (`String`), `professionalName` (`String`), `quoteAmount` (`Number`), `status` (`'BOOKED' | 'CANCELLED' | 'REPLACED'`), `previousBookingId` (`ObjectId -> Booking`, nullable), `reassignmentNumber` (`Number`, default 0), `cancellationReason`, `cancelledBy`, `cancelledByRole`, `cancelledAt`, timestamps.
   - Indexes: `{ requirementId: 1, createdAt: -1 }`, `{ clientId: 1, status: 1, createdAt: -1 }`, `{ professionalId: 1, status: 1, createdAt: -1 }`, plus **partial unique index** `one_active_booking_per_requirement` (`{ requirementId: 1 }` where `{ status: 'BOOKED' }`).

6. **`CancellationRequest` (`server/src/models/CancellationRequest.js`)**
   - `bookingId` (`ObjectId -> Booking`), `requirementId` (`ObjectId -> Requirement`), `proposalId` (`ObjectId -> Proposal`), `requestedBy`, `requestedByName`, `requestedByRole` (`CLIENT | PROFESSIONAL | ADMIN`), `respondedBy`, `respondedByName`, `reason` (`String`, required), `explanation`, `responseReason`, `status` (`'PENDING' | 'ACCEPTED' | 'REJECTED'`), `respondedAt`, `resolvedByAdmin`, `resolvedByAdminName`, `adminReason`, timestamps.
   - Indexes: `{ requirementId: 1, createdAt: -1 }`, `{ status: 1, createdAt: -1 }`, `{ requestedBy: 1, createdAt: -1 }`, plus **partial unique index** `one_pending_cancellation_per_booking` (`{ bookingId: 1 }` where `{ status: 'PENDING' }`).

7. **`BookingHistory` (`server/src/models/BookingHistory.js`)** *(append-only via `appendOnlyPlugin.js`)*
   - `requirementId`, `proposalId`, `professionalId`, `professionalName`, `quoteAmount`, `action` (`'BOOKED' | 'CANCELLED' | 'REPLACED'`), `bookingType` (`'INITIAL' | 'REASSIGNMENT' | 'ADMIN_OVERRIDE' | 'CANCELLATION' | 'REPLACEMENT'`), `reason` (required when `CANCELLED` or `REPLACED`), `performedBy`, `performedByRole`, `performedByName`, `isOverride` (`Boolean`), `lateCancellation` (`Boolean`), `createdAt` (immutable).

8. **`CancellationReview` (`server/src/models/CancellationReview.js`)**
   - `bookingHistoryId` (`ObjectId -> BookingHistory`, unique), `requirementId`, `reviewStatus` (`'REVIEWED' | 'FLAGGED' | 'DISPUTED'`), `reviewNotes`, `reviewedBy`, `reviewedByName`, `reviewedAt`, timestamps.

9. **`Dispute` (`server/src/models/Dispute.js`)**
   - `requirementId`, `proposalId`, `bookingId`, `bookingHistoryId`, `raisedBy`, `raisedByName`, `raisedByRole`, `category` (`LATE_CANCELLATION`, `NO_SHOW`, `PRICING_DISPUTE`, `SERVICE_QUALITY`, `POLICY_OVERRIDE`, `OTHER`), `subject`, `description`, `status` (`'OPEN' | 'UNDER_REVIEW' | 'RESOLVED' | 'DISMISSED'`), `resolutionNotes`, `resolutionAction`, `handledBy`, `handledByName`, `resolvedAt`, timestamps.

10. **`AdminAuditLog` (`server/src/models/AdminAuditLog.js`)** *(append-only via `appendOnlyPlugin.js`)*
    - `actorId`, `actorRole`, `actorName`, `adminId`, `adminName`, `action` (`AUDIT_ACTIONS` enum), `entityType`, `entityId`, `previousState`, `newState`, `requirementId`, `proposalId`, `bookingId`, `cancellationRequestId`, `disputeId`, `bookingHistoryId`, `reason` (required), `details`, `createdAt` (immutable).

### Entity Relationships & Historical Preservation

```text
User (client) ──< Requirement ──< Proposal >── User (professional) ── ProfessionalProfile
                       │              │
                       └──────┬───────┘
                              ▼
                     Booking (status: BOOKED | CANCELLED | REPLACED)
                       ├── previousBookingId ──> prior Booking (immutable chain)
                       ├── CancellationRequest (PENDING | ACCEPTED | REJECTED)
                       └── BookingHistory (append-only chronological events)
```

- **Current booking state**: Maintained simultaneously on `Requirement.status === 'BOOKED'`, `Proposal.status === 'BOOKED'`, and `Booking.status === 'BOOKED'` (the latter two protected by partial unique indexes).
- **Historical preservation**: When a booking is cancelled or replaced, the existing `Booking` document transitions to `CANCELLED` or `REPLACED` with `cancellationReason` and `cancelledAt` preserved—it is **never** deleted or mutated to point to a new professional. Selecting a replacement inserts a brand-new `Booking` with `previousBookingId` pointing to the prior `Booking` and `reassignmentNumber` incremented. `BookingHistory` and `AdminAuditLog` additionally attach `applyAppendOnlyProtection`, which throws an error on non-new `.save()`, `updateOne`, `updateMany`, `findOneAndUpdate`, `deleteOne`, `deleteMany`, `replaceOne`, and `bulkWrite`.

---

## 5. Core Business Logic

1. **Creating & Editing Event Requirements (`requirementService.js`)**
   - `createRequirement` validates required fields (`title`, `category`, `city`), future `eventStartTime`, optional `eventEndTime > eventStartTime`, and positive `budget`, saving with `status: 'OPEN'`, `bookingCount: 0`, `reassignmentCount: 0`.
   - `updateRequirement` allows the owning `CLIENT` (only while `status === 'OPEN'`) or `ADMIN` to edit fields.
   - `getRequirements` for `PROFESSIONAL` runs `computeProfessionalMatch(requirement, proProfile)`: requires city match (`serviceLocations` contains `requirement.city` or `'Pan-India'`/`'All Cities'`) AND at least one overlap across `category` / `requiredServices` / `tags` vs `serviceCategories` / `skills`, while always including requirements where the professional already submitted a proposal.

2. **Submitting & Managing Proposals (`proposalService.js`)**
   - `submitProposal` runs inside a transaction: verifies `requirement.status === 'OPEN'` and `eventStartTime > now`, checks professional `availability !== 'UNAVAILABLE'` and `computeProfessionalMatch`, blocks duplicate `(requirementId, professionalId)` proposals (`409`), creates `Proposal` (`status: 'ACTIVE'`), and pushes its ID into `Requirement.proposals`.
   - `updateProposal` allows editing `quoteAmount`, `description`, `services`, and `availability` while `proposal.status === 'ACTIVE'` and `requirement.status === 'OPEN'`.
   - `withdrawProposal` marks an `ACTIVE` proposal as `CANCELLED` prior to selection.

3. **Booking an Initial Professional (`bookingService.selectInitialBooking`)**
   - Transaction verifies `requirement.status === 'OPEN'`, `bookingCount === 0`, no prior `Booking`/`BookingHistory`, outside 24h cutoff (for non-admin), `proposal.status === 'ACTIVE'`, and `assertProfessionalEligibleForSelection`.
   - Atomically updates `Requirement` (`status: 'BOOKED'`, `$inc: { bookingCount: 1 }`), updates `Proposal` (`status: 'BOOKED'`), creates `Booking` (`reassignmentNumber: 0`), appends `BookingHistory` (`BOOKED`, `INITIAL`), and records `AdminAuditLog` (`BOOKING_CREATED`).

4. **Two-Party Cancellation Workflow (`bookingService.requestCancellation` & `respondToCancellationRequest`)**
   - **Step 1 (`requestCancellation`)**: Client (outside 24h cutoff) or booked Professional submits mandatory `reason` + optional `explanation`. Creates `CancellationRequest` (`status: 'PENDING'`). Existing `Booking`, `Proposal`, and `Requirement` remain `BOOKED`. (If called by `ADMIN`, routes directly to `adminOverrideCancelBookingByBookingId`.)
   - **Step 2 (`respondToCancellationRequest`)**: Strictly validates responder is the *counterparty* (`403` for the requester, unrelated users, or admin).
     - `REJECT`: Sets request `REJECTED`, saves `respondedBy`/`responseReason`/`respondedAt`, keeps `Booking` `BOOKED`, logs `CANCELLATION_REJECTED`.
     - `ACCEPT`: Transactionally sets request `ACCEPTED`, `Booking` `CANCELLED`, `Proposal` `CANCELLED`, `Requirement` `OPEN`, appends `BookingHistory` (`CANCELLED`), and logs `CANCELLATION_ACCEPTED`.

5. **Selecting a Replacement Professional (`bookingService.reassignBooking`)**
   - Available to owning `CLIENT` (outside 24h cutoff, `reassignmentCount < 2`) or `ADMIN` after a prior booking has been cancelled and `Requirement.status === 'OPEN'`.
   - Blocks previously cancelled/replaced professionals and `UNAVAILABLE` professionals via `assertProfessionalEligibleForSelection`.
   - Finds the most recent `CANCELLED`/`REPLACED` `Booking` to populate `previousBookingId`, increments `reassignmentCount` and `bookingCount`, marks the chosen `Proposal` `BOOKED`, inserts the new `Booking`, appends `BookingHistory` (`BOOKED`, `REASSIGNMENT`), and logs `BOOKING_REPLACED`.

6. **Admin Override & Dispute Flows (`adminService.js`, `disputeService.js`)**
   - `overrideCancelBooking` / `adminResolveCancellationRequest`: Cancels active booking immediately with mandatory `reason`, marks any `PENDING` request `ACCEPTED` with `resolvedByAdmin`/`adminReason`, logs `OVERRIDE_CANCEL_BOOKING`.
   - `overrideReassignBooking`: Can bypass 24h cutoff and the 2-reassignment limit; if a booking is currently `BOOKED`, marks that proposal and booking `REPLACED` before booking the new one.
   - `overrideRequirement`: Overrides `status` or resets `reassignmentCount` to `0` with mandatory reason.

---

## 6. Backend Guardrails

| Guardrail | Enforcement Mechanism | Exact File & Function | HTTP Status |
| :--- | :--- | :--- | :--- |
| Authentication required & active account | Verifies HS256 JWT + checks `User` in DB is not `SUSPENDED` | `server/src/middleware/authMiddleware.js` (`authenticate`, `resolveUserFromToken`) | `401` / `403` |
| Role-based access control | Checks `req.user.role` against allowed roles | `server/src/middleware/authMiddleware.js` (`requireRoles`) | `403` |
| Resource ownership & privacy | Clients only access own events/bookings; pros only see own proposals & matched open events; counterparty-only cancellation response | `requirementService.js` (`assertCanViewRequirement`), `proposalService.js` (`getProposalById`), `bookingService.js` (`assertClientOwnership`, `respondToCancellationRequest`) | `403` |
| Mandatory cancellation & audit reasons | Rejects empty/whitespace reasons | `bookingService.js` (`assertReason`), `adminService.js` (`assertAuditReason`) | `400` |
| Valid ObjectId parameters | Validates 24-char hex ObjectId before controller | `server/src/middleware/validateObjectId.js` (`validateObjectId`) | `400` |
| Proposal & requirement state transitions | Blocks proposing to non-`OPEN`/past events; blocks booking non-`ACTIVE` proposals; blocks cancelling non-`BOOKED` engagements | `proposalService.js` (`submitProposal`, `updateProposal`), `bookingService.js` (`selectInitialBooking`, `requestCancellation`, `reassignBooking`) | `409` |
| Disqualified / unavailable professional lock | Blocks professionals with `availability === 'UNAVAILABLE'` or prior `CANCELLED`/`REPLACED` records on the event | `bookingService.js` (`assertProfessionalEligibleForSelection`) | `409` |
| Reassignment cap (max 2) | Checks `reassignmentCount >= MAX_REASSIGNMENTS` (`2`) plus atomic `$expr: { $lt: [..., 2] }` | `bookingRules.js` (`MAX_REASSIGNMENTS`), `bookingService.js` (`reassignBooking`) | `409` |
| 24-hour pre-event cutoff | Blocks client-initiated bookings, cancellation requests, and reassignments within `BOOKING_CUTOFF_MS` (`24h`) | `bookingService.js` (`isWithinCutoff`, `assertEventIsOutsideCutoff`) | `409` |
| Duplicate & concurrency protection | MongoDB transactions (`snapshot` readConcern) + atomic `findOneAndUpdate` preconditions + partial unique indexes (`one_booked_proposal_per_requirement`, `one_active_booking_per_requirement`, `one_pending_cancellation_per_booking`) + `11000` handling | `bookingService.js` (`runTransaction`), `Proposal.js`, `Booking.js`, `CancellationRequest.js`, `errorHandler.js` | `409` |

---

## 7. API Documentation

*(All endpoints verified across `server/src/routes/*.js`. Protected routes require `Authorization: Bearer <jwt>`.)*

### Health & Auth (`healthRoutes.js`, `authRoutes.js`)

| Method | Endpoint | Purpose | Role | Request Body | Success Response | Error Codes |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | API & MongoDB connection check | Public | — | `200 { apiStatus, serverStatus, mongoStatus }` | `503` |
| `GET` | `/api/auth/demo-accounts` | List active seeded demo accounts | Public | — | `200 { data: DemoAccount[] }` | `500` |
| `POST` | `/api/auth/demo-session` | Issue JWT for seeded demo `userId` | Public | `{ userId }` | `200 { data: { user, professionalProfile, token } }` | `400, 403, 404` |
| `POST` | `/api/auth/login` | Authenticate with email & password | Public | `{ email, password }` | `200 { data: { user, professionalProfile, token } }` | `400, 401, 403` |
| `POST` | `/api/auth/register` | Register `CLIENT` or `PROFESSIONAL` | Public | `{ name, email, password, role, city?, ... }` | `201 { data: { user, professionalProfile, token } }` | `400, 403, 409` |
| `GET` | `/api/auth/me` | Get current authenticated user & profile | Any Auth | — | `200 { data: { user, professionalProfile } }` | `401, 403, 404` |
| `PATCH` | `/api/auth/profile` | Update name, city, phone, or password | Any Auth | `{ name?, city?, phone?, currentPassword?, newPassword? }` | `200 { data: user }` | `400, 401, 404` |
| `PATCH` | `/api/auth/professional-profile` | Update categories, skills, locations, portfolio, availability | `PROFESSIONAL` | `{ headline?, bio?, serviceCategories?, skills?, serviceLocations?, portfolio?, availability?, yearsExperience? }` | `200 { data: profile }` | `400, 401, 403` |
| `GET` | `/api/auth/professionals/:userId` | View public profile of a professional | Any Auth | — | `200 { data: professionalProfile }` | `401, 404` |

### Requirements (`requirementRoutes.js`)

| Method | Endpoint | Purpose | Role | Request Body | Success Response | Error Codes |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/requirements/metadata` | Curated categories, cities, types, services, tags, budget ranges | Public | — | `200 { data: metadata }` | — |
| `GET` | `/api/requirements` | Role-filtered requirements (matched for Pros) | Any Auth | Query: `?city=&category=&status=&clientId=&tag=` | `200 { data: Requirement[] }` | `400, 401` |
| `POST` | `/api/requirements` | Create new event requirement | `CLIENT`, `ADMIN` | `{ title, category, city, eventStartTime, eventType?, venue?, eventEndTime?, budget?, requiredServices?, tags?, description? }` | `201 { data: Requirement }` | `400, 401, 403` |
| `GET` | `/api/requirements/:id` | Get full event dossier (role-scoped proposals/bookings) | Any Auth | — | `200 { data: Requirement }` | `400, 401, 403, 404` |
| `PATCH` | `/api/requirements/:id` | Edit an `OPEN` requirement | `CLIENT` (owner), `ADMIN` | Partial requirement fields | `200 { data: Requirement }` | `400, 401, 403, 404, 409` |
| `GET` | `/api/requirements/:id/proposals` | List proposals for requirement | Any Auth | Query: `?status=` | `200 { data: Proposal[] }` | `400, 401, 403, 404` |
| `POST` | `/api/requirements/:id/proposals` | Submit quotation to `OPEN` requirement | `PROFESSIONAL`, `ADMIN` | `{ quoteAmount, description?, notes?, services?, availability? }` | `201 { data: Proposal }` | `400, 401, 403, 404, 409` |
| `GET` | `/api/requirements/:id/history` | Get chronological booking history | Any Auth | — | `200 { data: BookingHistory[] }` | `400, 401, 403, 404` |
| `POST` | `/api/requirements/:id/book` | Select initial professional | `CLIENT` (owner), `ADMIN` | `{ proposalId }` | `200 { data: { booking, proposal, history, ... } }` | `400, 401, 403, 404, 409` |
| `POST` | `/api/requirements/:id/cancel` | Submit cancellation request (or override if Admin) | `CLIENT`, `PROFESSIONAL`, `ADMIN` | `{ reason, explanation? }` | `200 { data }` | `400, 401, 403, 409` |
| `POST` | `/api/requirements/:id/reassign` | Select replacement professional | `CLIENT` (owner), `ADMIN` | `{ proposalId }` | `200 { data: { booking, proposal, history, reassignmentCount, ... } }` | `400, 401, 403, 404, 409` |

### Proposals (`proposalRoutes.js`)

| Method | Endpoint | Purpose | Role | Request Body | Success Response | Error Codes |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/proposals` | List all platform proposals | `ADMIN` | Query: `?status=&requirementId=&professionalId=` | `200 { data: Proposal[] }` | `401, 403` |
| `GET` | `/api/proposals/my` | List logged-in professional's proposals | `PROFESSIONAL`, `ADMIN` | — | `200 { data: Proposal[] }` | `401, 403` |
| `GET` | `/api/proposals/:id` | Get single proposal (owner/client/admin only) | Any Auth | — | `200 { data: Proposal }` | `400, 401, 403, 404` |
| `PATCH` | `/api/proposals/:id` | Edit own `ACTIVE` proposal | `PROFESSIONAL`, `ADMIN` | `{ quoteAmount?, description?, services?, availability? }` | `200 { data: Proposal }` | `400, 401, 403, 404, 409` |
| `POST` | `/api/proposals/:id/withdraw` | Withdraw own `ACTIVE` proposal | `PROFESSIONAL`, `ADMIN` | `{ reason? }` | `200 { data: Proposal }` | `400, 401, 403, 404, 409` |
| `POST` | `/api/proposals/:id/cancel` | Request cancellation of booked proposal | `PROFESSIONAL`, `ADMIN` | `{ reason, explanation? }` | `200 { data }` | `400, 401, 403, 404, 409` |

### Bookings & Cancellations (`bookingRoutes.js`, `cancellationRoutes.js`)

| Method | Endpoint | Purpose | Role | Request Body | Success Response | Error Codes |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/bookings` | List role-scoped bookings & lineage | Any Auth | Query: `?status=&requirementId=` | `200 { data: Booking[] }` | `401` |
| `GET` | `/api/bookings/:id` | Get booking with replacement `chain` | Any Auth | — | `200 { data: Booking }` | `400, 401, 403, 404` |
| `POST` | `/api/bookings/:id/cancellation-requests` | Request two-party booking cancellation | `CLIENT`, `PROFESSIONAL`, `ADMIN` | `{ reason, explanation? }` | `201 { data: { cancellationRequest, booking, requirementStatus } }` | `400, 401, 403, 404, 409` |
| `POST` | `/api/bookings/:id/select` | Alias for initial booking (`:id` is requirementId) | `CLIENT`, `ADMIN` | `{ proposalId }` | `200 { data }` | `400, 401, 403, 404, 409` |
| `POST` | `/api/bookings/:id/cancel` | Alias for requirement cancel (`:id` is requirementId) | `CLIENT`, `PROFESSIONAL`, `ADMIN` | `{ reason, explanation? }` | `200 { data }` | `400, 401, 403, 409` |
| `POST` | `/api/bookings/:id/reassign` | Alias for replacement (`:id` is requirementId) | `CLIENT`, `ADMIN` | `{ proposalId }` | `200 { data }` | `400, 401, 403, 404, 409` |
| `GET` | `/api/cancellation-requests` | List role-scoped cancellation requests | Any Auth | Query: `?status=&requirementId=` | `200 { data: CancellationRequest[] }` | `401` |
| `POST` | `/api/cancellation-requests/:id/respond` | Counterparty accepts or rejects cancellation | `CLIENT`, `PROFESSIONAL` | `{ decision: 'ACCEPT' \| 'REJECT', responseReason? }` | `200 { data }` | `400, 401, 403, 404, 409` |
| `POST` | `/api/cancellation-requests/:id/admin-resolve` | Admin resolves cancellation independently | `ADMIN` | `{ decision?, reason }` | `200 { data }` | `400, 401, 403, 404, 409` |

### Disputes & Admin (`disputeRoutes.js`, `adminRoutes.js`)

| Method | Endpoint | Purpose | Role | Request Body | Success Response | Error Codes |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/disputes` | List role-scoped disputes | Any Auth | Query: `?status=&requirementId=` | `200 { data: Dispute[] }` | `401` |
| `POST` | `/api/disputes` | Raise a dispute on an event | Any Auth | `{ requirementId, proposalId?, bookingHistoryId?, category?, subject, description }` | `201 { data: Dispute }` | `400, 401, 403, 404, 409` |
| `GET` | `/api/disputes/:id` | Get single dispute | Any Auth | — | `200 { data: Dispute }` | `400, 401, 403, 404` |
| `PATCH` / `POST` | `/api/disputes/:id` & `/:id/resolve` | Update/resolve/dismiss dispute (writes `AdminAuditLog`) | `ADMIN` | `{ status: 'UNDER_REVIEW' \| 'RESOLVED' \| 'DISMISSED', resolutionNotes?, resolutionAction? }` | `200 { data: Dispute }` | `400, 401, 403, 404` |
| `GET` | `/api/admin/analytics` | Platform stats, rates, charts & pro activity | `ADMIN` | — | `200 { data: AdminAnalytics }` | `401, 403` |
| `GET` | `/api/admin/users` | Directory of users with activity metrics | `ADMIN` | Query: `?role=&accountStatus=` | `200 { data: AdminUserRecord[] }` | `401, 403` |
| `PATCH` | `/api/admin/users/:userId/status` | Suspend or activate user account (audited) | `ADMIN` | `{ accountStatus: 'ACTIVE' \| 'SUSPENDED', reason }` | `200 { data: { user, auditLog } }` | `400, 401, 403, 404, 409` |
| `GET` | `/api/admin/cancellations` | Cancelled/replaced history with review state | `ADMIN` | Query: `?requirementId=` | `200 { data: CancellationRecord[] }` | `401, 403` |
| `POST` | `/api/admin/cancellations/:historyId/review` | Mark cancellation `REVIEWED` / `FLAGGED` / `DISPUTED` | `ADMIN` | `{ reviewStatus, reviewNotes }` | `200 { data: { review, auditLog } }` | `400, 401, 403, 404, 409` |
| `POST` | `/api/admin/bookings/:bookingId/override-cancel` | Override cancel a specific `Booking` | `ADMIN` | `{ reason }` | `200 { data }` | `400, 401, 403, 404, 409` |
| `POST` | `/api/admin/requirements/:id/override-cancel` | Override cancel active booking on requirement | `ADMIN` | `{ reason }` | `200 { data }` | `400, 401, 403, 409` |
| `POST` | `/api/admin/requirements/:id/override-reassign` | Force-book or directly swap proposal (bypasses caps/24h) | `ADMIN` | `{ proposalId, reason }` | `200 { data }` | `400, 401, 403, 404, 409` |
| `POST` | `/api/admin/requirements/:id/override-status` | Override requirement status or reset `reassignmentCount` | `ADMIN` | `{ status?, resetReassignmentCount?, reason }` | `200 { data }` | `400, 401, 403, 404` |
| `GET` | `/api/admin/audit-logs` | View immutable `AdminAuditLog` entries | `ADMIN` | Query: `?action=&entityType=&requirementId=` | `200 { data: AdminAuditLog[] }` | `401, 403` |

---

## 8. Seed Data (`server/src/seed/seed.js`)

- **Users & Profiles (`SEED_USERS`)**:
  - **1 Admin**: `admin-1` (`Operations Admin`, `admin@gather.events`).
  - **2 Clients**: `client-1` (`Aarav Patel`, `aarav@gather.events`) and `client-2` (`Neha Gupta`, `neha@gather.events`).
  - **2 Primary Professionals**: `pro-1` (`Ananya Rao`, Bengaluru/Hyderabad/Pune/Chennai — Corporate Conference, Product Launch, Photography & Film) and `pro-2` (`Vikram Mehta`, Jaipur/Udaipur/New Delhi/Mumbai — Wedding, Private Gala, Music Festival).
  - **6 Additional Professional Profiles** (`pro-3`–`pro-8`): Ritika Sharma, Sana Fernandes, Kavya Nair, Arjun Desai, Kabir Khanna, Meera Iyer — seeded so each event has 4–5 proposals from distinct professionals without duplicate proposals from the same account.
- **3 Requirements (2 for Aarav, 1 for Neha) & 14 Proposals**:
  1. `Annual Technology Leadership Summit` (`req1`, Aarav, Bengaluru, `BOOKED`, 5 proposals): Demonstrates **cancellation & replacement**—`pro-5` Kavya Nair's initial booking (`booking1_old`) was `CANCELLED` via accepted `cancelReq1`, and `pro-1` Ananya Rao was booked as Replacement #1 (`booking1_new`, `previousBookingId: booking1_old`, `reassignmentNumber: 1`). Also has 1 `CancellationReview`, 1 `OPEN` `Dispute`, and `BookingHistory`/`AdminAuditLog` records.
  2. `Founders & Makers Demo Showcase` (`req2`, Aarav, Bengaluru, `OPEN`, 4 `ACTIVE` proposals): Matches Ananya Rao's profile (`pro-1`) so she can discover and quote on it immediately.
  3. `Mehra Heritage Palace Reception` (`req3`, Neha, Jaipur, `BOOKED`, 5 proposals): `pro-2` Vikram Mehta is `BOOKED` (`booking3_active`) with a `PENDING` `CancellationRequest` (`cancelReq3`) awaiting Neha Gupta's Accept/Reject decision.
- **Execution**:
  - Idempotent seed: `cd event-booking-system/server` → `npm run seed`
  - Full wipe & fresh reseed: `cd event-booking-system/server` → `npm run seed:reset` (uses native `collection.deleteMany({})` inside `clearDatabase()` to clear append-only collections before seeding).

---

## 9. Important Technical Decisions

1. **Two-Party Cancellation State Machine (`CancellationRequest`) vs Direct Cancellation (IMPLEMENTED)**
   - **Reasoning**: Immediate unilateral cancellation breaks trust in event operations. Keeping `Booking.status === 'BOOKED'` while a `CancellationRequest` is `PENDING` guarantees neither side loses coverage silently, while still allowing `ADMIN` to override immediately with an audited reason.
2. **Separate `Booking` Collection + Append-Only `BookingHistory` & `AdminAuditLog` (IMPLEMENTED)**
   - **Reasoning**: Storing only `Proposal.status` cannot represent replacement chains (`previousBookingId`, `reassignmentNumber`) cleanly. Keeping `Booking` documents immutable once closed and locking `BookingHistory`/`AdminAuditLog` via `appendOnlyPlugin.js` ensures tamper-resistant audit trails.
3. **Database-Level Partial Unique Indexes + Multi-Document Transactions (IMPLEMENTED)**
   - **Reasoning**: Application-level `if (booked)` checks alone fail under concurrent requests. Wrapping multi-collection state changes in Mongoose `withTransaction` (`snapshot` readConcern) and backing them with MongoDB partial unique indexes prevents race conditions at the storage engine level.
4. **Backend-Enforced RBAC + Simple Sidebar Auth Toggle (IMPLEMENTED / PARTIALLY IMPLEMENTED for demo)**
   - **Reasoning**: All authorization checks live in Express middleware and services. For evaluation convenience, `POST /api/auth/demo-session` issues real signed JWTs for the 5 demo accounts from the sidebar toggle/dropdown so evaluators can switch roles seamlessly without weakening backend security enforcement.
5. **Tag & Location Matching in Backend Service (IMPLEMENTED)**
   - **Reasoning**: Filtering `OPEN` requirements in `requirementService.getRequirements` (and enforcing it in `submitProposal`) prevents professionals from browsing or quoting on unrelated cities/disciplines.

---

## 10. Limitations & Production Improvements

1. **Demo Session Endpoint**: `POST /api/auth/demo-session` and `GET /api/auth/demo-accounts` allow passwordless JWT issuance for the 5 seeded accounts for easy evaluation. **Production fix:** Remove/gate behind `NODE_ENV !== 'production'` and require `/api/auth/login`.
2. **JWT Storage & Secret Management**: JWTs are stored in `localStorage` (`gather_auth_token`) and `AUTH_SECRET` falls back to a default local string if unset. **Production fix:** Require `AUTH_SECRET` at startup, issue short-lived `HttpOnly; Secure; SameSite=Lax` cookies with refresh rotation.
3. **Missing API Pagination & Rate Limiting**: List endpoints (`GET /api/requirements`, `/api/bookings`, `/api/admin/audit-logs`) return unpaginated arrays, and `getPlatformAnalytics()` runs ~20 parallel aggregations on every request. **Production fix:** Add cursor/page pagination, `express-rate-limit`, `helmet`, and cached analytics snapshots.
4. **Missing Async Notifications & Payments**: No email/SMS/push notifications (`Nodemailer`/queues) and no escrow/payment checkout integration (`Stripe`/`Razorpay`) exist yet.
5. **Google Fonts Build Dependency**: `client/src/app/layout.tsx` fetches `Inter` and `Instrument_Serif` from Google Fonts during `next build`. **Production fix:** Self-host `.woff2` files via `next/font/local` for air-gapped CI builds.
6. **Cleanup**: Remove empty legacy files `server/src/config/db.js` and `server/src/middleware/errorMiddleware.js`.

---

## 11. Video Walkthrough Preparation (4–6 Minute Guide)

### Timed Outline (5:15 Target)

| Timestamp | Section | What to Show / Do |
| :--- | :--- | :--- |
| **0:00 – 0:45** | **Introduction & Architecture** | Show landing page (`/`), quickly summarize Next.js 16 + Express 5 + MongoDB Replica Set architecture and the 3 roles (`CLIENT`, `PROFESSIONAL`, `ADMIN`). |
| **0:45 – 1:45** | **Client Flow & Event Dossier** | Enter `/workspace` as **Aarav Patel** (`Client`). Show 2 events, click *Annual Technology Leadership Summit* (`/requirements/650000000000000000000001`) to highlight the **cancelled initial booking → replacement booking lineage** and open chronological timeline. Open *Founders & Makers Demo Showcase* and click **Compare side by side**. |
| **1:45 – 2:55** | **Two-Party Cancellation Demo** | Switch sidebar toggle to **Client → Neha Gupta**. Open *Mehra Heritage Palace Reception* (or `/bookings`), show Vikram Mehta's `PENDING` cancellation request keeping the booking `BOOKED`. Click **Accept cancellation**, show booking become `CANCELLED` and event reopen `OPEN`, then select a replacement (demonstrating that Vikram is now excluded). |
| **2:55 – 3:45** | **Professional Discovery & Proposal Management** | Toggle sidebar to **Pro → Ananya Rao**. Show `/workspace` only displays Bengaluru/matched events (`matchScore` badges), not Jaipur weddings. Show `/proposals` (edit/withdraw `ACTIVE` proposal) and `/profile` (skills, categories, locations). |
| **3:45 – 4:35** | **Admin Governance & Guardrails** | Toggle sidebar to **Admin**. Show `/admin` analytics charts, user suspension, cancellation reviews, and immutable audit logs. Briefly trigger a guardrail failure in UI or API (e.g., blank cancellation reason `400`, or attempting 3rd replacement `409`). |
| **4:35 – 5:15** | **Backend Code & Test Verification** | Open `bookingService.js` (show `runTransaction` + `BOOKING_CUTOFF_MS` + `MAX_REASSIGNMENTS`), `Booking.js` (partial unique index), and show `npm test` passing against MongoDB replica set. |

### Key Guardrail Demos (Live or Postman/curl)
1. **Unauthenticated / Spoofing (`401` / `403`)**: Call `GET /api/admin/audit-logs` without token (`401`) or with Client JWT + `x-role: ADMIN` header (`403`).
2. **Two-party isolation (`403`)**: Requester tries to `POST /api/cancellation-requests/:id/respond` on their own request (`403`).
3. **Duplicate pending request / Cancelled booking (`409`)**: Second `POST /api/bookings/:id/cancellation-requests` while `PENDING` (`409`).
4. **Max 2 reassignments & 24h cutoff (`409`)**: Covered in `server/tests/bookingService.integration.test.js` and `rbacAndRoles.integration.test.js`.

### Key MongoDB Schemas to Highlight on Screen
- `Booking.js`: `previousBookingId`, `reassignmentNumber`, `one_active_booking_per_requirement` partial unique index.
- `CancellationRequest.js`: `requestedByRole`, `status: 'PENDING'`, `one_pending_cancellation_per_booking` partial unique index.
- `BookingHistory.js` & `AdminAuditLog.js`: `applyAppendOnlyProtection` preventing edits/deletes.

### Likely Interviewer Questions & Suggested Answers
- **Q: How do you prevent two professionals from being booked at the exact same time under race conditions?**
  - **A:** Every booking/reassignment runs inside a Mongoose multi-document ACID transaction (`snapshot` readConcern) using conditional `findOneAndUpdate` filters (`status: 'OPEN'`) *and* is backed by two MongoDB partial unique indexes (`one_booked_proposal_per_requirement` on `Proposal` and `one_active_booking_per_requirement` on `Booking`), so concurrent requests fail with `11000` mapped to `409 Conflict`.
- **Q: Why do you have both `Booking` and `BookingHistory` collections?**
  - **A:** `Booking` represents each discrete contractual engagement (`BOOKED`, `CANCELLED`, `REPLACED`) with a linked-list pointer (`previousBookingId`) for replacement lineage, while `BookingHistory` is a pure append-only event stream locked by `appendOnlyPlugin.js` for audit trails and chronological timelines.
- **Q: Why does a MongoDB replica set matter for this project?**
  - **A:** Multi-document transactions (`session.withTransaction`) in MongoDB require oplog support, which is only available on replica sets or sharded clusters (including MongoDB Atlas).
- **Q: How do you ensure professionals don't see private client data or competing bids?**
  - **A:** `requirementService.js` (`requirementSummaryStages`) projects `proposals` conditionally when `viewer.role === 'PROFESSIONAL'`, filtering `_proposalData` to only `proposal.professionalId === viewer.id` and masking competing booked professional names/quotes on the backend.
