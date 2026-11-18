# OjaProof Frontend Wiring — Progress & Findings

## Step 1 — Inspection Findings

### Frontend (`src/` and `PROGRESS.md`)
- Built with React 19, TypeScript, Vite, React Router v7, Dexie (IndexedDB), `qrcode`, `html-to-image`, `lucide-react`, and self-hosted `@fontsource-variable/inter` + `@fontsource-variable/jetbrains-mono`.
- Originally used a mock API client in `src/api/client.ts` and hardcoded English strings, storage keys, routes, and hex colours in `src/App.css`, `src/core/Logo.tsx`, and screen components.
- Local receipts in `src/modules/proof/db/types.ts` use `id` (UUID) and `localRef`.

### Backend (`C:/Users/USER/Downloads/OjaFlow-Rebuild (1)/OjaFlow-Rebuild/backend`)
- **Health Route**:
  - `GET /api/health` (and `GET /`) returns `{ "ok": true, "service": "OjaFlow API", "environment": "...", "health": "/api/health" }`.
- **Auth & Session Routes (`/api/auth`)**:
  - `POST /api/auth/register`:
    - Request body (`RegistrationStart`): `{ phone, firstName, lastName, otherName?, pin, securityQuestion, securityAnswer, preferredLanguage }` (`preferredLanguage` in `"en" | "pcm" | "yo" | "ha" | "ig"`, `pin` is 4 digits).
    - Sets HTTP-only cookie `ojaflow_session` and returns `{ profile, business, store, csrfToken, accessToken }`.
  - `POST /api/auth/login`:
    - Request body (`LoginRequest`): `{ identifier, pin }` (`identifier` accepts Nigerian phone number or `OJA-XXXXX` OjaTag; `pin` is 4 digits).
    - Sets HTTP-only cookie `ojaflow_session` and returns `{ profile, business, store, csrfToken, accessToken }`.
  - `GET /api/auth/session`:
    - Authenticates via `ojaflow_session` cookie (with `credentials: "include"`).
    - Returns `{ profile: { uid, ojaTag, phoneNumber, firstName, lastName, otherName, preferredLanguage, onboardingCompleted, businessProfileCompleted, securityQuestion }, business, store, csrfToken }`.
  - `POST /api/auth/logout`:
    - Requires `X-CSRF-Token` header matching `session.csrfToken` alongside `ojaflow_session` cookie.
    - Returns `{ ok: true }` and clears `ojaflow_session` cookie.
  - `GET /api/auth/recovery/questions?lang=en`:
    - Returns `{ questions: string[], byLanguage: Record<string, string[]> }`.
  - `POST /api/auth/recovery/question`, `POST /api/auth/recovery/verify-answer`, `POST /api/auth/recovery/reset-pin`:
    - Supports 4-digit PIN reset using the trader's security question and answer.
- **OjaProof Routes (`/api/proof`)**:
  - `POST /api/proof/receipts`: Creates a single receipt (`id`, `recordType`, `customerName`, `customerPhone`, `customerEmail`, `currency`, `items`, `discountKobo`, `amountPaidKobo`, `paymentMethod`, `notes`, `issuedAt`). Returns `ReceiptResponse`.
  - `POST /api/proof/receipts/sync`: Batch sync `{ receipts: [...] }` (max 50). Returns `{ results: [{ id, status: "created" | "existing" | "rejected", number, publicCode, error }] }`.
  - `GET /api/proof/receipts`: Query params `q`, `status`, `from`, `to`, `page`, `pageSize` (max 50). Returns `{ items, total, page, pageSize }`.
  - `GET /api/proof/receipts/{id}`: Full receipt with `items` and `deliveries`.
  - `POST /api/proof/receipts/{id}/void`: Body `{ reason }` (3–300 chars). Returns updated `ReceiptResponse`.
  - `POST /api/proof/receipts/{id}/deliveries`: Body `{ channel }` (`"whatsapp" | "gmail" | "call" | "copy"`). Returns `DeliveryResponse`.
  - `GET /api/proof/customers`, `POST /api/proof/customers`, `PUT /api/proof/customers/{id}`: Customer list/search, create/upsert, and update.
  - `GET /api/proof/business`, `PUT /api/proof/business`: Business profile (`name`, `phone`, `email`, `address`, `logoData`, `receiptPrefix`).
  - `GET /api/proof/reports/summary`: Query `period` (`"day" | "week" | "month"`) and optional `date` (`YYYY-MM-DD`). Returns `{ period, referenceDate, startDate, endDate, totalSalesKobo, totalPurchasesKobo, receiptCount, voidedCount, amountPaidKobo, outstandingBalanceKobo, series }`.
  - `GET /api/proof/verify/{code}`: Public verification (60 req/min/IP). Returns `{ found, status, businessName, businessLogoData, customerName, recordType, issuedAt, items, totalKobo, amountPaidKobo, voidReason, hashValid }`. Unknown codes return HTTP `404` with `{ found: false }`.
- **Error Shapes**:
  - `/api/proof/*` routes return `{ error: { code: string, message: string } }`.
  - `/api/auth/*` routes return FastAPI's `{ detail: string | Array<{ msg: string }> }` (with HTTP `401` on invalid/expired credentials, `409` on duplicate registration, `422` on validation errors, and `429` with `Retry-After` header on rate limits).
- **Backend Gaps Noted (without modifying backend files)**:
  1. `/api/auth/logout` requires `X-CSRF-Token` from `/api/auth/session` or `/api/auth/login`, whereas `/api/proof/*` routes only require the `ojaflow_session` cookie. Our frontend `SessionProvider` keeps `csrfToken` in memory from `login`/`register`/`getSession` and attaches `X-CSRF-Token` automatically on state-changing requests.
  2. `GET /api/proof/verify/{code}` intentionally omits `number` and `publicCode` at the top level for privacy minimization; the frontend Verify screen uses the URL `:code` param as the public code and displays `businessName`, `customerName`, `issuedAt`, `recordType`, `items`, `totalKobo`, `amountPaidKobo`, `status`, `voidReason`, and `hashValid`.
  3. `/api/auth/*` errors use `{ detail }` while `/api/proof/*` errors use `{ error: { code, message } }`. Our unified API client normalizes both shapes and maps HTTP status codes and error codes to localized content keys.

---

## Build Steps Checklist

- [x] **Step 1 — Inspect `PROGRESS.md`, `src/`, and backend; record findings in `WIRE_PROGRESS.md`**
  - Files changed: `WIRE_PROGRESS.md`
- [x] **Step 2 — Config (`env.ts`), Constants (`constants.ts`), Theme Tokens (`theme.css`), and Content Architecture (`src/content/{locale}/*.json` + `t()`)**
  - Files changed: `.env.example`, `.env`, `src/config/env.ts`, `src/config/constants.ts`, `src/config/theme.css`, `src/config/theme.ts`, `src/index.css`, `src/content/index.ts`, `src/content/en/*.json`, `src/content/pcm/*.json`, `src/content/yo/*.json`, `src/content/ha/*.json`, `src/content/ig/*.json`, `WIRE_PROGRESS.md`
  - Choices noted: Centralized all `import.meta.env` access in `src/config/env.ts` with startup validation (`envValidation`). Defined all enums, Dexie table names, storage keys, routes, API paths, versions, cache names, FAQ IDs, and storage disclosure rows in `src/config/constants.ts`. Extracted all colors into CSS variables in `src/config/theme.css`. Created 13 JSON content namespaces across `en`, `pcm`, `yo`, `ha`, and `ig` with `t()` fallback and `{{param}}` interpolation.
- [x] **Step 3 — Network (`/api` proxy, `scripts/generate-redirects.mjs`, `netlify.toml`, `credentials: "include"`, `/api/health` wake-up check & glass banner)**
  - Files changed: `scripts/generate-redirects.mjs`, `netlify.toml`, `vite.config.ts`, `package.json`, `src/api/client.ts`, `src/modules/proof/api/index.ts`, `src/modules/proof/db/types.ts`, `src/modules/proof/db/database.ts`, `src/core/components/ServerWakeBanner.tsx`, `WIRE_PROGRESS.md`
  - Choices noted: Added `scripts/generate-redirects.mjs` to `prebuild` to generate `public/_redirects` from `API_PROXY_TARGET` (failing in production if unset). Added `netlify.toml` with security headers and no hardcoded domain. Configured `vite.config.ts` dev proxy for `/api` and `VitePWA` with `registerType: 'prompt'`, precaching app shell only, and runtime-caching only fonts and icons while excluding `/api/` and `/v/`. Built `src/api/client.ts` using relative `/api` URLs, `credentials: "include"`, in-memory CSRF token, and `/api/health` wake-up polling with 3-second glass banner (`ServerWakeBanner.tsx`).
- [x] **Step 4 — Auth & Session (`SessionProvider`, Welcome, Register, Login, PIN pad with dots/vibrate/backspace/shake, offline `wasLoggedIn` & "Sign in to sync" banner)**
  - Files changed: `src/modules/auth/components/PinPad.tsx`, `src/modules/auth/sessionContext.ts`, `src/modules/auth/SessionProvider.tsx`, `src/modules/auth/screens/WelcomeScreen.tsx`, `src/modules/auth/screens/LoginScreen.tsx`, `src/modules/auth/screens/RegisterScreen.tsx`, `src/core/AppShell.tsx`, `src/App.tsx`, `WIRE_PROGRESS.md`
  - Choices noted: Built `PinPad` with 4 entry dots, haptic vibration (`navigator.vibrate`), backspace/clear, and horizontal `.pin-shake` animation on wrong PIN. `SessionProvider` calls `GET /api/auth/session` on mount, listens for `401` session expiration, persists `wasLoggedIn` and `lastBusinessName` in Dexie for offline returning access, and shows the "Sign in to sync" banner in `AppShell` when unsynced receipts exist without an active session.
- [x] **Step 5 — Real API & Sync Engine (batch sync to `/api/proof/receipts/sync`, retry rejected items, offline-queued voids & deliveries, business, customers, online/offline reports)**
  - Files changed: `src/modules/proof/db/repository.ts`, `src/modules/proof/sync/engine.ts`, `src/modules/proof/sync/usePendingCount.ts`, `WIRE_PROGRESS.md`
  - Choices noted: Updated `engine.ts` to batch pending receipts in chunks of `env.syncBatchSize` via `POST /api/proof/receipts/sync`, marking `created`/`existing` items as `synced`, storing server rejection messages on `failed` items with a manual **Retry sync** action on the detail screen, and applying exponential backoff only to network errors. Added offline queue support for `receipt_void` and `receipt_delivery` (`whatsapp`, `gmail`, `call`, `copy`), plus remote/Dexie sync for business profile and customers.
- [x] **Step 6 — Verify Page, Privacy & Legal Screens, Storage Manager, PWA Update Sheet, FAQ Screen & Contextual Help, Clean JSON/CSV Export & Import**
  - Files changed: `src/vite-env.d.ts`, `src/core/Logo.tsx`, `src/core/components/BottomSheet.tsx`, `src/core/components/CopyButton.tsx`, `src/core/components/ErrorBoundary.tsx`, `src/core/components/LargeTitle.tsx`, `src/core/components/OfflineBadge.tsx`, `src/core/components/PasteButton.tsx`, `src/core/components/PrivacyNoticeSheet.tsx`, `src/core/components/PwaUpdateSheet.tsx`, `src/core/components/ThemeInitializer.tsx`, `src/core/components/Toast.tsx`, `src/core/utils/clipboard.ts`, `src/modules/proof/components/ReceiptStatusBadge.tsx`, `src/modules/proof/utils/receiptText.ts`, `src/modules/proof/screens/HomeScreen.tsx`, `src/modules/proof/screens/NewReceiptScreen.tsx`, `src/modules/proof/screens/ReceiptPreviewScreen.tsx`, `src/modules/proof/screens/HistoryScreen.tsx`, `src/modules/proof/screens/CustomersScreen.tsx`, `src/modules/proof/screens/CustomerProfileScreen.tsx`, `src/modules/proof/screens/BusinessProfileScreen.tsx`, `src/modules/proof/screens/MoreScreen.tsx`, `src/modules/proof/screens/ReportsScreen.tsx`, `src/modules/proof/screens/SettingsScreen.tsx`, `src/modules/proof/screens/VerifyReceiptScreen.tsx`, `src/modules/proof/screens/FaqScreen.tsx`, `src/modules/proof/screens/PrivacyScreen.tsx`, `src/modules/proof/screens/TermsScreen.tsx`, `src/App.css`, `WIRE_PROGRESS.md`
  - Choices noted: Updated `VerifyReceiptScreen.tsx` to handle verified (`hashValid !== false`), altered (`hashValid === false`), voided (`status === 'voided'`), and not-found states plus the "Is this receipt real?" explainer card. Added `PrivacyNoticeSheet.tsx`, `PrivacyScreen.tsx` (with full storage disclosure table), `TermsScreen.tsx`, `FaqScreen.tsx` (with search, category chips, accordion, copy answer, and `?entry=` deep-linking), `PwaUpdateSheet.tsx`, Storage & Cache Manager in `SettingsScreen.tsx`, Keep-vs-Erase logout sheet, UTF-8 BOM CSV export with formula-injection protection, and clean JSON export/import with duplicate-ID skipping.
- [x] **Step 7 — Hardcode Audit (`scripts/audit-hardcoded.mjs`, `scripts/audit-allowlist.json`, `npm run audit`)**
  - Files changed: `scripts/audit-hardcoded.mjs`, `scripts/audit-allowlist.json`, `WIRE_PROGRESS.md`
  - Choices noted: Built `scripts/audit-hardcoded.mjs` using TypeScript's AST parser (`ts.SyntaxKind.JsxText`) alongside regex checks for URLs, hex/RGB colors, storage keys, emails, and `index.html` external assets. Documented allowlisted entries with written reasons in `scripts/audit-allowlist.json`.
- [x] **Step 8 — Testing Guide (`TESTING.md`), `README.md` update, and final verification (`npm run lint`, `npm run audit`, `npm run build`)**
  - Files changed: `TESTING.md`, `README.md`, `WIRE_PROGRESS.md`

---

## Follow-Up UI/UX Fixes & Installable PWA
- See [`FIX_PROGRESS.md`](./FIX_PROGRESS.md) for the root-cause analysis and completed checklist covering raw translation key fixes (`scripts/audit-i18n.mjs`), Auth PIN pad vertical flow, sticky glass `PageHeader` back/home navigation, bottom navigation layout, and full installable PWA assets/prompts.
