# Kirayedar backend: setup, data restore and deployment

The API lives inside this Next.js app:

- `src/app/api/[[...route]]/route.ts` hands every `/api/*` request to a [Hono](https://hono.dev) app.
- `src/server/app.ts` connects to the database, requires login on every route except the public ones, and formats errors.
- `src/server/models/` holds the Mongoose models. Their collection and field names match the original database, so restored data works unchanged.
- `src/server/routes/` contains one file per area: auth, properties, tenants, ledger, finance, crm, public, ai and cron.
- `src/server/lib/` and `src/server/services/` hold shared helpers: auth, responses, email, uploads, notifications and balances.

The frontend and the API deploy together as one Vercel project on one domain, so the login cookie works without any cross-site setup.

---

## 1. Create your own MongoDB Atlas database (free)

1. Go to <https://cloud.mongodb.com>, sign in, and create a **Project**, for example `kirayedar`.
2. **Create a cluster** and choose the free **M0** tier. Pick the region nearest your users (for India: Mumbai, `ap-south-1`).
3. **Database Access → Add New Database User**: choose password authentication with a long random password, and give it the role *Read and write to any database*.
4. **Network Access → Add IP Address → Allow access from anywhere** (`0.0.0.0/0`). Vercel servers have no fixed IP, so this is required. The password is what protects the database.
5. **Database → Connect → Drivers** and copy the connection string, which looks like:
   `mongodb+srv://<user>:<password>@<cluster>.mongodb.net/?retryWrites=true&w=majority`

## 2. Restore the backup into it

The backup taken on 2026-12-21 from the old cluster is outside the repo, at:
`~/Documents/GitHub/prsnl/inncontrol-db-backup/2026-12-21/dump`
It contains tenants' personal data. Keep it private and never commit it.

The dump has three databases: `Property` (production), `Property_test` (test copy) and `whatsapp` (not used by this app).
Restore production into a database named `kirayedar`, keeping the original indexes:

```bash
mongorestore --uri="mongodb+srv://<user>:<password>@<cluster>.mongodb.net/" --nsInclude='Property.*' --nsFrom='Property.*' --nsTo='kirayedar.*' ~/Documents/GitHub/prsnl/inncontrol-db-backup/2026-12-21/dump
```

`mongorestore` comes from `brew install mongodb/brew/mongodb-database-tools`, which is already installed on this Mac.
To also bring the test copy, run it again with `Property_test` in place of `Property` and a different target name, such as `kirayedar_test`.

Existing owners keep their passwords: passwords are bcrypt hashes and the new login checks them the same way.

**Optional: let two properties record the same CRM lead.** The original database made a lead's phone number and email unique across *all* properties. Two hostels therefore can't save the same customer, and leads without an email clash with each other. To scope uniqueness to each property, run this in Atlas → Collections → `kirayedar` → **Open MongoDB Shell** (`mongosh`):

```js
db.leads.dropIndex("phoneNumber_1"); db.leads.dropIndex("email_1");
db.leads.createIndex({ propertyId: 1, phoneNumber: 1 }, { unique: true, partialFilterExpression: { phoneNumber: { $type: "string" } } });
db.leads.createIndex({ propertyId: 1, email: 1 }, { unique: true, partialFilterExpression: { email: { $type: "string" } } });
```

## 3. Run it locally

```bash
cp .env.example .env.local
```

Fill in `MONGODB_URI`, `MONGODB_DB=kirayedar`, `JWT_SECRET` and `CRON_SECRET`. Generate each secret with `openssl rand -hex 32`. Then:

```bash
npm install
npm run dev
```

Open <http://localhost:3000>. The API answers at <http://localhost:3000/api/health>.

## 4. Deploy on Vercel

1. Push the branch to GitHub and import the repo at <https://vercel.com/new>. Name the new Vercel project `kirayedar`, so its default address is `kirayedar.vercel.app` if that name is free.
2. **Settings → Environment Variables**: add everything from `.env.example`: `MONGODB_URI`, `MONGODB_DB`, `JWT_SECRET`, `CRON_SECRET` and `NEXT_PUBLIC_HOSTED_URL` (your site's address, e.g. `https://kirayedar.jaspreet.dev`) at minimum. Remove any old `NEXT_PUBLIC_API_BASE` that points to `server.inncontrol.in`.
3. Redeploy. `vercel.json` registers a daily cron (`/api/cron/daily` at 00:30 UTC, which is 06:00 IST). It adds each tenant's monthly rent charge on their rent day, refreshes every active stay's balance and saves the monthly occupancy stats. Vercel sends `CRON_SECRET` with the request automatically. If a run fails, the next run also bills the days it missed (up to 31 days back). Days already billed are never billed again, so a rent charge you delete stays deleted.
4. **Run the cron once right after the first deploy**: Vercel → your project → **Settings → Cron Jobs** → **Run** next to `/api/cron/daily`. That run bills any rent days since 20 Dec 2026, when the old backend stopped, and recalculates every current stay's balance. Until it runs, the guest lists show the balances the old backend saved.

> **How balances work now.** A stay's balance = all its charges (rent dues, electricity, fines…) − rent and adjustment payments. Security deposits are held separately and never reduce it. The **Dues** column now shows the tenant's *total* outstanding amount, not just the current month. Records from the old backend are read with its own rules, so nothing is counted twice.

### Custom domain: kirayedar.jaspreet.dev

1. Vercel project → **Settings → Domains → Add** `kirayedar.jaspreet.dev`.
2. At your DNS provider for `jaspreet.dev`, add a **CNAME** record: name `kirayedar`, value `cname.vercel-dns.com` (Vercel shows the exact value).
3. Wait for Vercel to show the domain as valid. The project's `.vercel.app` address keeps working too, and no code change is needed for either.

## 5. Optional services

Each one switches on a feature. Without it the app still runs.

| Feature | Service | Variables | Without it |
|---|---|---|---|
| Emails: sign-up and reset codes, rent reminders, announcements, PDF statements | [Resend](https://resend.com) (free tier). Verify `jaspreet.dev` under Domains so you can send from `no-reply@jaspreet.dev` | `RESEND_API_KEY`, `MAIL_FROM` | Emails are printed to the server log, so **sign-up and password reset can't be completed by real users** |
| Uploads: profile photos, ID documents, agreements, room photos, bills | [Cloudinary](https://cloudinary.com) (free tier) | `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | Upload requests return "File uploads are not configured" |
| "Get AI Analytics" on the property dashboard | [Claude API](https://platform.claude.com): create an API key in the Console and add billing credits | `ANTHROPIC_API_KEY` (optional `ANTHROPIC_MODEL`, default `claude-opus-5-5`) | The AI drawer shows an error |

## 6. Stop depending on the old cluster

The old cluster belongs to someone else, and its username and password were shared in plain text. After the restore in step 2, point everything at your own cluster and don't use the old one again.
