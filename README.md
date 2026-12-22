# Kirayedar

**Property management for hostels, PGs and rental flats.** Owners map their buildings floor by floor, room by room and bed by bed. They check tenants in and out, collect rent, track dues and expenses, email reminders and statements, run the mess menu, and give staff (wardens) limited access.

- **Live:** `kirayedar.jaspreet.dev` once deployed (see [Deploying](#deploying))
- **For property owners:** the in-app **Owner Guide** at [`/guide`](src/app/guide/page.tsx) explains what Kirayedar does and how to start. It is linked from the top-right corner of every page.
- **Deploying and restoring data:** [docs/BACKEND_SETUP.md](docs/BACKEND_SETUP.md)

---

## Contents

1. [What it does](#what-it-does)
2. [Tech stack](#tech-stack)
3. [Project structure](#project-structure)
4. [Run it locally, step by step](#run-it-locally-step-by-step)
5. [Environment variables](#environment-variables)
6. [Scripts](#scripts)
7. [Frontend pages](#frontend-pages)
8. [How the API works](#how-the-api-works)
9. [API reference](#api-reference)
10. [Rent, dues and balances](#rent-dues-and-balances)
11. [The daily job (cron)](#the-daily-job-cron)
12. [Database collections](#database-collections)
13. [Deploying](#deploying)
14. [Troubleshooting](#troubleshooting)

---

## What it does

| Area | What owners can do |
|---|---|
| **Properties** | Add hostels, PGs, flats or shopping complexes. Lay out floors, rooms and beds, set rent per bed, reorder rooms, see live occupancy. |
| **Guests (tenants)** | Assign a tenant to a bed, record payments, change the rent day, close a stay (optionally settling from the deposit), keep advance bookings, store ID documents and agreements. |
| **Rent and dues** | Monthly rent is charged automatically on each tenant's rent day. Owners add extra charges (electricity, fines and so on), mark dues as paid, and see each tenant's passbook. |
| **Expenses and finance** | Log expenses with bill photos and record other income. View monthly income by category. Email PDF statements and outstanding-dues reports. |
| **Dashboard** | Property and portfolio metrics: collections, dues, deposits, occupancy and vacant beds, plus an optional AI analysis written by Claude. |
| **CRM** | Track enquiries (leads) and email announcements to tenants. |
| **Mess** | Weekly menu and meal-plan pricing, with a public menu page for tenants. |
| **Staff** | Invite wardens by email and choose, per property, which modules they can view or change. |
| **Tenant self-service** | A QR code on every bed opens a public page where the tenant sees their stay, the mess menu and their last three months of payments, after confirming the last four digits of their phone number. |

---

## Tech stack

One Next.js app holds both the website and the API, so they deploy together on Vercel under one domain.

| Layer | Technology |
|---|---|
| Framework | [Next.js 15](https://nextjs.org) (App Router, Turbopack), React 19, TypeScript |
| UI | Tailwind CSS 4, [shadcn/ui](https://ui.shadcn.com) (Radix primitives), lucide and react-icons, Recharts, TipTap editor |
| Data fetching | Axios, [TanStack Query](https://tanstack.com/query), Zustand for small client state |
| API | [Hono](https://hono.dev), mounted at `/api` through one Next.js route handler |
| Database | MongoDB Atlas with [Mongoose](https://mongoosejs.com) |
| Auth | JWT (`jose`) in an httpOnly cookie, passwords hashed with `bcryptjs` |
| Validation | Zod, on both the forms and the API |
| Email | [Resend](https://resend.com) HTTP API |
| File uploads | [Cloudinary](https://cloudinary.com) (signed uploads) |
| PDFs | `pdf-lib` on the server; `jspdf` and `html2canvas` in the browser |
| AI | [Claude API](https://platform.claude.com) through `@anthropic-ai/sdk` |
| Scheduling | Vercel Cron ([vercel.json](vercel.json)) |

---

## Project structure

```
kirayedar/
├── src/
│   ├── app/                         # Next.js App Router
│   │   ├── (auth-route)/            # sign-in, sign-up, verify-otp, forgot-password
│   │   ├── (private-route)/         # everything behind login (dashboard, properties/…)
│   │   ├── (public-property-route)/ # tenant pages opened from QR codes
│   │   ├── (public-route)/          # "/" (redirects to the dashboard or sign-in)
│   │   ├── guide/                   # Owner Guide: why and how to use Kirayedar (public)
│   │   └── api/[[...route]]/route.ts  # hands every /api/* request to the Hono app
│   ├── server/                      # the backend
│   │   ├── app.ts                   # Hono app: DB connect, login guard, routes, error format
│   │   ├── db.ts                    # cached Mongoose connection
│   │   ├── lib/                     # auth, responses, mail, uploads, notifications, serializers
│   │   ├── models/                  # Mongoose models (user, property, tenant, finance, misc)
│   │   ├── routes/                  # one file per area: auth, properties, tenants, ledger, …
│   │   └── services/                # balances, cron, PDFs, report and query helpers
│   ├── components/                  # shared UI (header, sidebar, shadcn/ui in components/ui)
│   ├── constants/                   # nav links, property types, expense categories
│   ├── helpers/request.ts           # Axios client (baseURL /api, sends the cookie)
│   ├── hooks/ providers/ lib/ types/
├── docs/BACKEND_SETUP.md            # database restore, Vercel deploy, domain, services
├── .env.example                     # every environment variable, with notes
└── vercel.json                      # daily cron schedule
```

---

## Run it locally, step by step

**You need:** Node.js 20 or newer, npm, and a MongoDB database. A free MongoDB Atlas cluster works; [docs/BACKEND_SETUP.md §1](docs/BACKEND_SETUP.md#1-create-your-own-mongodb-atlas-database-free) shows how to create one.

1. **Clone and install**

   ```bash
   git clone git@github.com:jaspreet6090/kirayedar.git
   cd kirayedar
   npm install
   ```

2. **Create your env file**

   ```bash
   cp .env.example .env.local
   ```

   At minimum, fill in `MONGODB_URI`, `MONGODB_DB`, `JWT_SECRET` and `CRON_SECRET`. Generate each secret with:

   ```bash
   openssl rand -hex 32
   ```

3. **(Optional) Load existing data.** To start from the old production data, restore the backup as described in [docs/BACKEND_SETUP.md §2](docs/BACKEND_SETUP.md#2-restore-the-backup-into-it). Otherwise you start with an empty database.

4. **Start the app**

   ```bash
   npm run dev
   ```

5. **Check that it works**
   - Website: <http://localhost:3000>
   - API health check: <http://localhost:3000/api/health> should return `{"ok":true,"db":true}`.

6. **Create an owner account.** Open `/sign-up`, enter your details, then type the 6-digit code on `/verify-otp`. If `RESEND_API_KEY` is empty, the code isn't emailed: it is printed in the terminal running `npm run dev`.

7. **Add your first property.** Click **Add Property**, then add floors, rooms and beds, and assign tenants to beds.

8. **(Optional) Run the daily job by hand** to charge rent and refresh balances:

   ```bash
   curl -H "Authorization: Bearer $CRON_SECRET" "http://localhost:3000/api/cron/daily?dryRun=1"
   ```

   Run it without `dryRun=1` to actually write the charges.

---

## Environment variables

All of them are listed with notes in [.env.example](.env.example). Put real values in `.env.local` locally, or in Vercel → Settings → Environment Variables. Never commit them.

| Variable | Required | What it's for |
|---|---|---|
| `MONGODB_URI` | **Yes** | Atlas connection string |
| `MONGODB_DB` | **Yes** | Database name inside the cluster (e.g. `kirayedar`) |
| `JWT_SECRET` | **Yes** | Signs login sessions; at least 32 characters |
| `CRON_SECRET` | **Yes** | Protects `/api/cron/daily`; Vercel sends it automatically |
| `NEXT_PUBLIC_HOSTED_URL` | **Yes** | The site's public address, used in bed QR codes, the mess-menu link and warden emails |
| `RESEND_API_KEY`, `MAIL_FROM` | Recommended | Sends emails. Without them, emails print to the server log, so real users can't finish sign-up or password reset |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | Recommended | Photo, document, agreement and bill uploads |
| `ANTHROPIC_API_KEY` | Optional | The "Get AI Analytics" drawer on the property dashboard |
| `ANTHROPIC_MODEL` | Optional | Claude model for that drawer (default `claude-opus-5-5`) |
| `APP_TIMEZONE`, `APP_TZ_OFFSET_MINUTES` | Optional | Business timezone for rent days and month boundaries (default India, `Asia/Kolkata` / `330`) |
| `LEDGER_CUTOVER` | Optional | Records older than this are read with the old backend's balance rules (default `2026-12-20T00:00:00.000Z`) |
| `NEXT_PUBLIC_API_BASE` | Optional | Only if the API is hosted somewhere other than this app's own `/api` |

---

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Development server with Turbopack at <http://localhost:3000> |
| `npm run build` | Production build |
| `npm start` | Serves the production build |
| `npm run lint` | ESLint |
| `npx tsc --noEmit` | Type-check the whole project |

---

## Frontend pages

`:propertyId`, `:floorId` and so on are database ids.

| URL | Page | Who can open it |
|---|---|---|
| `/` | Redirects to `/dashboard`, which sends signed-out visitors to `/sign-in` | Everyone |
| `/guide` | **Owner Guide:** why Kirayedar, features, how to get started, FAQ | Everyone |
| `/sign-up` → `/verify-otp` | Create an owner account, confirm the emailed code | Signed-out visitors |
| `/sign-in`, `/forgot-password` | Log in, reset a password with an emailed code | Signed-out visitors |
| `/dashboard` | Overview across all your properties. With only one property, it opens that property's dashboard. | Owners, wardens |
| `/properties` | Property list; add a property | Owners, wardens |
| `/financial` | Finance across all properties | Owners, wardens |
| `/properties/:propertyId` | Building layout: floors | Owners, wardens |
| `/properties/:propertyId/floor/:floorId` | Rooms on a floor, drag to reorder | Owners, wardens |
| `/properties/:propertyId/floor/:floorId/room/:roomId` | Beds in a room; assign a tenant to a free bed | Owners, wardens |
| `/properties/:propertyId/property-stats` | Occupancy, floor by floor and room by room | Owners, wardens |
| `/properties/:propertyId/dashboard` | Property metrics, charts, AI analysis | Owners, wardens |
| `/properties/:propertyId/guest` | Active guests, all guests, advance bookings, rent reminders | Owners, wardens |
| `/properties/:propertyId/guest/:guestId` | A guest's profile, dues, passbook, payments, documents, checkout | Owners, wardens |
| `/properties/:propertyId/guest/:guestId/rent-history` | Edit or delete a guest's past transactions | Owners, wardens |
| `/properties/:propertyId/expenses` | Expenses with bill photos, monthly comparison | Owners, wardens |
| `/properties/:propertyId/financial` | Income and expense entries, dues, PDF statements | Owners, wardens |
| `/properties/:propertyId/crm` | Leads and announcements | Owners, wardens |
| `/properties/:propertyId/mess` | Weekly menu and meal pricing | Owners, wardens |
| `/properties/:propertyId/settings` | Property details, profile, rent agreement template, bed QR codes, warden roles | Owners (wardens see what they're allowed) |
| `/properties/:propertyId/analytics` | Placeholder, not built yet | Owners, wardens |
| `/:propertyId/bed-info/:bedId` | Tenant page opened from a bed's QR code: stay details, passbook, mess | Public (phone check) |
| `/:propertyId/mess-menu` | Public mess menu | Public |

Wardens see only the properties and modules the owner assigned to them.

---

## How the API works

### Request flow

```
Browser (Axios, cookie sent automatically)
   │  GET /api/assigned-tenants/active?propertyId=…
   ▼
src/app/api/[[...route]]/route.ts      Node.js runtime, never cached
   ▼
src/server/app.ts  (Hono)
   1. connectDB()                       reuses one Mongoose connection
   2. login guard                       public allowlist, otherwise a valid session is required
   3. route handler (src/server/routes/*) Zod validation, property access check, Mongoose
   4. error handler                     turns every error into the standard JSON shape
```

### Login and sessions

- `POST /api/auth/login` checks the bcrypt password hash and sets an **httpOnly cookie named `token`** (a JWT signed with `JWT_SECRET`, valid for 7 days, `SameSite=Lax`).
- Every route requires that cookie **except** the public ones: `/api/health`, sign-up, login, password reset, `/api/logout`, `/api/public/*` and `/api/cron/*`. New routes are therefore protected by default.
- Scripts can send the same JWT as `Authorization: Bearer <token>` instead of the cookie.
- Suspended or rejected accounts are treated as signed out.

### Roles and property access

| Role | Can open | Notes |
|---|---|---|
| **Owner** (`admin`) | Properties they created, plus any assigned to them | Only owners can add properties and manage wardens |
| **Warden** | Only properties the owner assigned | Per-module permissions are chosen in Settings → Roles |

Property-scoped routes read `propertyId` from the query string (or the JSON body) and return **403** if the user can't open that property.

### Response shape

Every JSON response uses the same envelope:

```json
{ "statusCode": 200, "success": true, "message": "Success", "code": 200, "data": { } }
```

- **Errors** use the same shape with `success: false` and `data: null`. The status codes are 400 (invalid input, with the field name in `message`), 401 (not signed in), 403 (no access), 404, 409 (duplicate or not allowed in the current state) and 500.
- **Paginated lists** add `currentPage`, `totalPages` and `totalCount` at the top level. Some lists use cursor pagination with `cursor`/`nextCursor` instead.
- A few routes repeat their fields at the top level, or return a bare object or array, because the existing frontend hooks read them that way. Each case is commented in the route file.

---

## API reference

All paths start with `/api`. **Access:** *Public* = no login, *Login* = any signed-in user who can open the property, *Owner* = owners only, *Cron* = needs `CRON_SECRET`. Most property-scoped routes take `?propertyId=`.

### System

| Method | Path | Access | Description |
|---|---|---|---|
| GET | `/health` | Public | `{ ok, db }`, checks the app and database connection |

### Auth: [`routes/auth.ts`](src/server/routes/auth.ts)

| Method | Path | Access | Description |
|---|---|---|---|
| POST | `/auth/signup` | Public | Owner sign-up: creates a pending account and emails a 6-digit code |
| POST | `/auth/signup/verify` | Public | Confirms the code, activates the account and signs in |
| POST | `/auth/login` | Public | Email and password login; sets the session cookie |
| POST | `/auth/password/forgot` | Public | Emails a password-reset code |
| POST | `/auth/password/verify-otp` | Public | Checks the code and sets the new password |
| GET | `/auth/user/current` | Login | The signed-in user (with role, properties and permissions) |
| POST | `/logout` | Public | Clears the session cookie |

### Properties, floors, rooms and beds: [`routes/properties.ts`](src/server/routes/properties.ts)

| Method | Path | Access | Description |
|---|---|---|---|
| POST | `/add/properties` | Owner | Create a property |
| GET | `/get-user-all-property` | Login | Every property the user can open, with floors and live counts |
| GET | `/get-user-property` | Login | One property (`?propertyId=`), or the first one the user can open |
| PATCH | `/property/:id` | Login | Edit property details |
| POST | `/add/floor` | Login | Add a floor |
| PATCH | `/floors/:id` | Login | Rename or edit a floor |
| GET | `/get-floor/:id` | Login | One floor |
| GET | `/properties/:id/floors` | Login | A property's floors with their rooms (used by filters) |
| POST | `/add/room` | Login | Add a room with its beds and rent |
| PATCH | `/rooms/:id` | Login | Edit a room (beds, rent, photos) |
| GET | `/get-rooms/:floorId` | Login | Rooms on a floor, in display order |
| POST | `/swap-room-sort` | Login | Swap the display order of two rooms on a floor |
| GET | `/get-beds/:roomId` | Login | Beds in a room; occupied beds include the tenant summary |
| GET | `/beds-information` | Login | Paginated beds for printing QR codes (`?page`, `?roomId`) |
| GET | `/property/occupancy` | Login | Total, occupied and vacant beds |
| GET | `/property/room-wise-occupancy` | Login | Occupancy per room (`?floorId`, `?page`) |

### Guests and stays: [`routes/tenants.ts`](src/server/routes/tenants.ts)

| Method | Path | Access | Description |
|---|---|---|---|
| GET | `/assigned-tenants/active` | Login | Current guests, paginated; filter by floor, room, payment status, search |
| GET | `/assigned-tenants/all` | Login | Every stay including past ones, newest first (`?type=Refund\|Due`) |
| GET | `/assigned-tenants/stats` | Login | Guest counts: total, staying now, past only |
| PATCH | `/update/assigned-tenants/:id` | Login | Record a payment or change the rent cycle start date |
| PATCH | `/assigned-tenants/:id/close-stay` | Login | Check a guest out; `adjust: true` settles the balance from the security deposit and frees the bed |
| GET | `/advance-user` | Login | Advance bookings |
| POST | `/advance-user/add` | Login | Add an advance booking |
| DELETE | `/advance-user?id=` | Login | Remove an advance booking |
| POST | `/sentRentReminder` | Login | Email rent reminders to one guest (`userId`) or many (`userIds`) |
| GET | `/profile/get/user/:id` | Login | A guest's profile |
| PATCH | `/profile/update?userId=` | Login | Edit a profile |
| POST | `/profile/upload/:userId` | Login | Upload a profile photo (multipart) |
| PATCH | `/profile/user/upload-documents/:userId` | Login | Upload ID documents (multipart) |
| PATCH | `/profile/user/upload-agreement/:userId` | Login | Upload a signed agreement (multipart) |

### Rent ledger: [`routes/ledger.ts`](src/server/routes/ledger.ts)

| Method | Path | Access | Description |
|---|---|---|---|
| POST | `/add-tenant` | Login | Assign a tenant to a bed: creates the user if needed, the stay, the first rent charge and any deposit or first payment |
| POST | `/add/dues` | Login | Add a charge to a stay (electricity, fine, …) |
| POST | `/adjust/dues` | Login | Mark a due as paid: records an adjustment payment for what is still open |
| DELETE | `/due?dueId=` | Login | Delete a charge added by mistake (refused if it has payments) |
| GET | `/get/dues` | Login | Open dues for a guest (`?tenantId=`), a property, or all |
| GET | `/profile/get/dues/transaction` | Login | A guest's open dues, payments and balance summary |
| GET | `/transactions/active/:guestId` | Login | Transactions of a stay |
| PATCH | `/transactions/edit` | Login | Change a transaction's amount (balance recalculated) |
| DELETE | `/transactions/delete` | Login | Delete a transaction (balance recalculated) |
| GET | `/assigned-tenants/passbook` | Login | Charges and payments, newest first (cursor paginated) |
| POST | `/finance/reports/dues` | Login | Emails a PDF of outstanding dues (`?startDate`, `?endDate`) |

### Finance, expenses and dashboard: [`routes/finance.ts`](src/server/routes/finance.ts)

| Method | Path | Access | Description |
|---|---|---|---|
| POST | `/finance/add` | Login | Add an income or expense entry |
| DELETE | `/finance/:id` | Login | Delete an entry |
| GET | `/finance/finance-entries` | Login | Entries, newest first (`?type`, cursor paginated) |
| GET | `/finance/monthly-category-income` | Login | One month's income by category (tenant payments plus other income) |
| GET | `/finance/monthly-transaction-stats` | Login | Monthly transactions with search (`?guestName`, `?type`) |
| POST | `/finance/reports/pdf` | Login | Builds a statement for a date range and emails it, or returns it with `?download=true` |
| POST | `/expense/add` | Login | Add an expense, with an optional bill photo (multipart or JSON) |
| GET | `/expense/all` | Login | Expenses, paginated (`?categoryId`) |
| DELETE | `/expense/:id` | Login | Delete an expense |
| GET | `/expense/expense-categories` | Login | Custom expense categories (built-in ones live in the frontend) |
| GET | `/expense/metrics` | Login | This month's expenses vs last month, by category |
| GET | `/dashboard` | Login | Dashboard metrics for one property (`?propertyId=`) or all of them |

### CRM, mess, notifications and wardens: [`routes/crm.ts`](src/server/routes/crm.ts)

| Method | Path | Access | Description |
|---|---|---|---|
| GET | `/lead` | Login | Leads (cursor paginated) |
| POST | `/lead` | Login | Add a lead (duplicate phone or email checked per property) |
| PUT | `/lead/:id` | Login | Edit a lead |
| DELETE | `/lead/:id` | Login | Delete a lead |
| GET | `/crm/stats` | Login | Counts of announcements, leads and active tenants |
| GET | `/announcements` | Login | Sent announcements (paginated) |
| POST | `/announcements/send` | Login | Send an announcement to all or selected tenants. Email is delivered; WhatsApp and SMS are saved but not sent yet. |
| GET | `/mess-menus` | Login | The property's weekly menu and pricing |
| POST | `/mess-menus` | Login | Create or update the weekly menu (days sent replace stored days) |
| PUT | `/mess-menus/:id/pricing` | Login | Set veg, non-veg and Jain plan prices (monthly or yearly) |
| GET | `/get/notifications` | Login | Notifications with the unread count (cursor paginated) |
| PATCH | `/update/notifications/:id/read` | Login | Mark a notification as read |
| POST | `/auth/warden/create` | Owner | Add a warden to a property (or give an existing warden access) and email them a welcome |
| GET | `/auth/wardens` | Owner | Every warden on the owner's properties |
| GET | `/auth/wardens/property` | Owner | Wardens of one property |
| POST | `/auth/warden/remove-property` | Owner | Remove a property from a warden (the account stays) |
| POST | `/auth/warden/assign-property-permissions` | Owner | Set a warden's module permissions for a property |

### Public tenant pages: [`routes/public.ts`](src/server/routes/public.ts)

| Method | Path | Access | Description |
|---|---|---|---|
| GET | `/public/assigned-bed?bedId=` | Public | Who is staying in a bed; the phone number is masked except the last 4 digits |
| GET | `/public/passbook` | Public | A tenant's last three months of charges and payments |
| GET | `/public?propertyId=` | Public | The property's mess menu |

### AI: [`routes/ai.ts`](src/server/routes/ai.ts)

| Method | Path | Access | Description |
|---|---|---|---|
| POST | `/ai` | Login | `{ prompt }` → `{ reply }` (Markdown), used by the dashboard's AI drawer. Needs `ANTHROPIC_API_KEY`. |

### Cron: [`routes/cron.ts`](src/server/routes/cron.ts)

| Method | Path | Access | Description |
|---|---|---|---|
| GET | `/cron/daily` | Cron | Charges rent cycles that start today (and any days missed), refreshes balances and writes monthly stats. `?dryRun=1` writes nothing. `?date=YYYY-MM-DD` (development only) bills one specific day. |

---

## Rent, dues and balances

The rules live in [`src/server/services/balance.ts`](src/server/services/balance.ts).

- **Balance** = all charges on a stay (monthly rent, electricity, fines…) − rent and adjustment payments.
- **Security deposits** are held separately and never reduce the balance. They can settle it at checkout (`close-stay` with `adjust: true`).
- **Status:** *Paid* if the balance is 0 or less; *Partial* if something was paid in the current cycle; otherwise *Pending*.
- **Cached fields on each stay** (for fast lists): `totalDue` (the balance), `pendingAmount` (the balance, never below 0), `paidAmount` (paid this cycle), `carryForward`. They are recalculated after every payment, charge, edit or delete, and by the daily job.
- **Old data:** records created before `LEDGER_CUTOVER` were written by the previous backend, which netted payments into its charges. Those records are read with the old rules, so nothing is counted twice.

---

## The daily job (cron)

[vercel.json](vercel.json) runs `GET /api/cron/daily` every day at **00:30 UTC (06:00 IST)**. Vercel sends `Authorization: Bearer $CRON_SECRET` automatically.

Each run:

1. Bills every rent day since the last successful run, up to 31 days back, so a missed run catches up. A day is never billed twice, so a rent charge you delete stays deleted.
2. Recalculates every active stay's balance and status.
3. Writes the month's occupancy and collection stats for each property.

Progress is stored in the `cronruns` collection (`{ _id: "daily", lastDay }`). After the first deploy, run it once from Vercel → Settings → Cron Jobs → **Run**.

---

## Database collections

The collection and field names match the original database, so restored data works unchanged. Models are in [`src/server/models/`](src/server/models).

| Collection | Holds |
|---|---|
| `users` | Owners, wardens and tenants (role, contact details, documents, property permissions) |
| `properties`, `floors`, `rooms`, `beds`, `amenities` | Building layout and bed status |
| `assignedtenants` | Stays: tenant ↔ bed, rent, rent day, deposit, cached balance |
| `tenanttransactions` | Payments: rent, adjustment, security, refund |
| `duecollections`, `duecategories` | Charges and their categories |
| `advanceusers` | Advance bookings |
| `monthlytenantstats` | Monthly snapshot per property |
| `financeentries` | Other income and expense entries |
| `expenses`, `expensecategories` | Expenses with bill photos, custom categories |
| `leads`, `announcements`, `notifications` | CRM and in-app notifications |
| `messmenus` | Weekly menu and pricing |
| `otps` | Sign-up and password-reset codes |
| `cronruns` | Daily job progress |

---

## Deploying

The short version:

1. Push to GitHub. The Vercel project builds from it.
2. In Vercel → Settings → Environment Variables, add the variables from [.env.example](.env.example). Remove any old `NEXT_PUBLIC_API_BASE`.
3. Deploy, then run the cron once.
4. Custom domain: add `kirayedar.jaspreet.dev` in Vercel → Domains and a `CNAME kirayedar → cname.vercel-dns.com` record at your DNS provider.

Full details, including restoring the database backup: [docs/BACKEND_SETUP.md](docs/BACKEND_SETUP.md).

---

## Troubleshooting

| Symptom | Likely cause |
|---|---|
| `/api/health` shows `"db": false` or requests hang | `MONGODB_URI` is wrong, or Atlas → Network Access doesn't allow your IP (`0.0.0.0/0` for Vercel) |
| Every API call returns 401 | Not signed in, the cookie expired, or `JWT_SECRET` changed (all sessions end when it changes) |
| 403 "You do not have access to this property" | The account isn't the owner of that property and wasn't assigned to it |
| Sign-up code never arrives | `RESEND_API_KEY` is empty (the code is in the server log), or the `MAIL_FROM` domain isn't verified in Resend |
| "File uploads are not configured" | The Cloudinary variables are missing |
| AI drawer shows an error | `ANTHROPIC_API_KEY` is missing or has no credits |
| `/api/cron/daily` returns 401 | The `Authorization: Bearer` header doesn't match `CRON_SECRET` |
