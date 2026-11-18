# OjaProof

OjaProof is a mobile-first, offline-capable React + TypeScript PWA for creating, syncing, sharing, and verifying tamper-evident digital transaction receipts. It connects to the OjaFlow + OjaProof FastAPI backend (`/api/auth` and `/api/proof`).

---

## 1. Local Development Setup

### Start the Backend (`http://localhost:8000`)

```powershell
cd backend
.\.venv\Scripts\python -m pytest
.\.venv\Scripts\uvicorn app.main:app --reload --port 8000
```

Interactive API docs: `http://localhost:8000/docs`

### Start the Frontend (`http://localhost:5173`)

```powershell
npm install
cp .env.example .env
npm run dev
```

During local development, Vite proxies `/api/*` requests to `API_PROXY_TARGET` (default `http://localhost:8000`) so the browser calls relative `/api` URLs with HTTP-only session cookies (`credentials: "include"`).

---

## 2. Environment Variables (`.env.example`)

All frontend environment variables are read and validated at startup in [`src/config/env.ts`](./src/config/env.ts). If any required variable is missing or invalid, the app displays a clear configuration error screen at launch.

| Variable | Example | Description |
| :--- | :--- | :--- |
| `VITE_APP_NAME` | `OjaProof` | Application display name shown in headers, legal pages, and receipts. |
| `VITE_PUBLIC_BASE_URL` | `http://localhost:5173` | Public base origin used to construct `/v/:code` verification URLs and QR codes. |
| `VITE_SUPPORT_EMAIL` | `support@ojaproof.com` | Support email address displayed in Privacy Policy, Terms of Use, and Settings. |
| `VITE_OJAFLOW_URL` | *(optional)* | Optional OjaFlow link in the public landing footer. |
| `VITE_USE_MOCK` | `false` | Set to `true` to use local IndexedDB mock sync; `false` connects to the real backend. |
| `VITE_REQUEST_TIMEOUT_MS` | `15000` | HTTP request timeout in milliseconds (`1000`–`120000`). |
| `VITE_SYNC_BATCH_SIZE` | `25` | Maximum number of pending receipts sent per `POST /api/proof/receipts/sync` batch (`1`–`50`). |
| `VITE_PAGE_SIZE` | `20` | Page size for receipt and customer lists (`5`–`50`). |
| `VITE_MAX_LOGO_KB` | `200` | Maximum allowed size in kilobytes for business logo uploads (`10`–`200`). |
| `VITE_EXPORT_FILENAME_PREFIX` | `ojaproof` | Filename prefix for CSV (`{prefix}-receipts-YYYY-MM-DD.csv`) and JSON (`{prefix}-backup-YYYY-MM-DD.json`) exports. |
| `VITE_DEFAULT_LOCALE` | `en` | Default UI locale (`en`, `pcm`, `yo`, `ha`, `ig`). |
| `API_PROXY_TARGET` | `http://localhost:8000` | Backend origin used by Vite dev proxy and `scripts/generate-redirects.mjs` during build. |

---

## Public Landing Page

- The public landing is available at `/`; visitors see it before sign-in, while an active session at `/` opens Home. `/about` always shows the landing. The landing bundle is loaded lazily and sits outside the narrow in-app shell.
- Landing copy and the clearly marked sample receipt are in `src/content/en/landing.json`. Empty `pcm`, `yo`, `ha`, and `ig` namespaces use the English fallback. The page has a browser-native SHA-256 demo; its receipt is illustrative and not a real record.
- Optional landing configuration uses `VITE_OJAFLOW_URL`; the footer also reuses `VITE_APP_NAME`, `VITE_PUBLIC_BASE_URL`, and `VITE_SUPPORT_EMAIL`.
- The build generates `public/robots.txt` and `public/sitemap.xml` from `VITE_PUBLIC_BASE_URL`, including the landing and policy routes. `scripts/generate-seo.mjs` also generates an SVG Open Graph source and a 1200×630 PNG when the existing dependency tree provides `sharp`; the project does not add a runtime dependency for image generation.
- Landing illustrations are small inline SVG components in `src/modules/landing/illustrations`. If real product screenshots are introduced later, replace those components with locally stored, optimized screenshots while retaining fixed aspect ratios, descriptive alternatives, and the offline-first/no-external-request behavior.
- Search discovery is limited by the client-rendered SPA: metadata is set after JavaScript runs. The project intentionally does not prerender or make server-side requests for page content.

---

## 3. Build, Redirect Generation, Hardcode & i18n Audits, and Lighthouse PWA Check

```powershell
npm run generate-icons
npm run audit
npm run audit:i18n
npm run lint
npm run build
```

- **`scripts/generate-redirects.mjs`**: Runs automatically in `prebuild`. Reads `API_PROXY_TARGET` from the build environment and writes `public/_redirects` with the `/api/*` proxy rule first and the `/* /index.html 200` SPA fallback last. Fails the build with a clear message if `API_PROXY_TARGET` is missing in production (`NODE_ENV=production` or `CI=true`).
- **`scripts/audit-hardcoded.mjs`**: Scans `src/` and `index.html` and fails if any hardcoded URLs, hex/RGB colors (outside `src/config/theme.css`), JSX user-facing text (outside `src/content/`), storage keys (outside `src/config/constants.ts`), or email addresses are found.
- **`scripts/audit-i18n.mjs`**: Scans `src/` for `t("...")` calls and static key constants, validates every locale JSON file (`en`, `pcm`, `yo`, `ha`, `ig`), and fails with file, line, and key if any translation key is missing in `src/content/en/*.json`.
- **Lighthouse PWA Check**:
  1. Build and serve the production bundle locally:
     ```powershell
     npm run build
     npm run preview
     ```
  2. Open `http://localhost:4173` in Chrome, open DevTools → **Application** (verify **Manifest**, icons `64x64`, `192x192`, `512x512`, `maskable 512x512`, `apple-touch-icon-180x180`, and active Service Worker), then run **Lighthouse** with the **Progressive Web App / Best Practices** categories checked to confirm installability and offline start.

---

## 4. Deploying to Netlify & Render

### Netlify (Frontend)
1. Connect the repository to Netlify. [`netlify.toml`](./netlify.toml) configures the build command (`npm run build`), publish directory (`dist`), and security/cache headers without any hardcoded domain.
2. In **Netlify Site Configuration → Environment variables**, set:
   - `API_PROXY_TARGET` = your live Render backend URL (e.g., `https://ojaflow-api.onrender.com`)
   - `VITE_PUBLIC_BASE_URL` = your live Netlify URL (e.g., `https://ojaproof.netlify.app`)
   - All other `VITE_*` variables from [`.env.example`](./.env.example) (`VITE_USE_MOCK=false`).

### Render (Backend)
1. In your Render backend service environment, set:
   - `PROOF_ALLOWED_ORIGINS` = your live Netlify URL
   - `PROOF_PUBLIC_BASE_URL` = your live Netlify URL
   - `APP_ENV=production` and `COOKIE_SECURE=true`

See [`TESTING.md`](./TESTING.md) for the complete 11-step manual verification checklist.
