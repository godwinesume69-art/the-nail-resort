# THE NAIL RESORT local server setup

The booking API stores appointment requests in MongoDB. Google Calendar is not used. Booking availability uses the existing studio schedule in `server/config/studioHours.ts`: Monday–Saturday, 8:00 AM–6:00 PM; Sunday is not bookable through the API.

## Local setup

1. **Install dependencies.**

   ```sh
   npm install
   ```

2. **Prepare the local environment file.**

   Copy `.env.example` to `.env`. Keep `.env` private and uncommitted. Configure `MONGODB_URI` with the studio's actual MongoDB connection string, and restrict database network access to the API host.

3. **Create local Studio Access credentials.**

   Run this from an interactive terminal:

   ```sh
   npm run setup:admin
   ```

   Enter the admin email and a password of at least 12 characters twice. Password input is hidden. The utility generates a bcrypt hash and a random `JWT_SECRET`, then prints the three environment assignments to copy into `.env`. It does not write `.env`, save the plaintext password, or create a MongoDB admin record. Treat the generated hash and secret as credentials; never commit or share them.

4. **Configure required backend settings in `.env`.**

   - `MONGODB_URI`: private MongoDB connection string.
   - `ADMIN_EMAIL`: admin login email from the setup utility.
   - `ADMIN_PASSWORD_HASH`: bcrypt hash from the setup utility, not the password.
   - `JWT_SECRET`: generated signing secret, at least 32 characters.
   - `STUDIO_TIMEZONE`: the studio's actual IANA timezone.
   - `APPOINTMENT_DURATION_MINUTES`: the actual appointment duration as a whole number from 1 to 720. There is no assumed default.

   These settings are required for their database, admin, and booking features, but the API process itself can start without them. The API reports a clear configuration error when a feature is used without its required settings. MongoDB connects lazily on the first database-backed request; a successful API startup or `/api/health` response does not prove that MongoDB is reachable. Database connection errors do not return or log the connection string.

5. **Optionally set API/runtime settings.**

   - `API_PORT` defaults to `3001`; Vite uses the same value for its `/api` proxy.
   - `ALLOWED_ORIGINS` is an optional comma-separated list of exact browser origins. Leave it empty for same-origin use.
   - `NODE_ENV` is set to `production` by the production runtime to enable Secure admin session cookies. The local example uses `development`.

   Vite also accepts host-provided `PORT` (defaults to `8443`) and `FIGMA_PUBLIC_URL` values; these are not API settings and are not needed for local backend configuration.

6. **Start the API and frontend in separate terminals.**

   ```sh
   npm run dev:api
   ```

   ```sh
   npm run dev
   ```

   The API creates its MongoDB indexes on first connection. It does not seed fake appointment records. The public price-menu seed remains enabled and comes from the centralized approved service catalogue.

7. **Open the website and sign into Studio Access.**

   Choose **Studio Access** in the footer and sign in using the admin email and password entered during setup. Login uses `POST /api/admin/login`. A successful login sets an HttpOnly, SameSite=Strict cookie; **Sign out** clears the session. MongoDB must be reachable for booking and price-menu data in the dashboard.

## Required versus optional configuration

The API starts without feature configuration, but these settings are necessary for the associated features:

| Variables | Required for |
| --- | --- |
| `MONGODB_URI` | Database-backed booking, menu, and admin data |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD_HASH`, `JWT_SECRET` | Admin login and protected admin routes |
| `STUDIO_TIMEZONE`, `APPOINTMENT_DURATION_MINUTES` | Availability and booking validation |

`.env.example` contains placeholders only. Never commit `.env`, generated admin values, or database credentials.

## Build and deployment

```sh
npm run build
npm run start:api
```

Deploy the Vite `dist/` output as the frontend and run the compiled Node API (`build/server/index.js`) as a separate server process. Configure the production reverse proxy to route `/api/*` to that API using the same public origin. If they use different same-site origins, set exact `ALLOWED_ORIGINS` values and serve both over HTTPS.

Admin access is available from the site's footer. The API uses an HttpOnly, SameSite=Strict cookie, bcrypt password verification, a short-lived signed token, and login throttling. Admin actions manually confirm a deposit or appointment; no payment is verified automatically. Pending or unpaid booking requests do not reserve a slot. Admin confirmation rechecks availability and reserves the slot. Cancelled and completed appointments release their availability slot.

Admins can upload JPEG, PNG, WebP, or GIF menu images up to 4 MB. Image bytes are stored in MongoDB and served from the public menu API; existing HTTPS URLs and same-site image paths remain supported.

Back up MongoDB using the database provider's approved backup process. No payment gateway, customer account, or automated calendar integration is configured.
