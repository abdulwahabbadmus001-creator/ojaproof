# OjaProof Manual Testing Guide

This guide covers end-to-end verification of the OjaProof frontend connected to the real OjaFlow + OjaProof backend (`/api/auth` and `/api/proof`).

---

## Prerequisites

1. **Start the OjaFlow + OjaProof Backend (`http://localhost:8000`)**:
   ```powershell
   cd backend
   .\.venv\Scripts\uvicorn app.main:app --reload --port 8000
   ```
2. **Start the OjaProof Frontend (`http://localhost:5173`)**:
   - Ensure `.env` exists in the project root (`cp .env.example .env`) with `VITE_USE_MOCK=false` and `API_PROXY_TARGET=http://localhost:8000`.
   ```powershell
   npm run dev
   ```

---

## Manual Test Scenarios

### Public Landing Page
1. Visit `/` in a fresh browser profile. Confirm the logo splash stays visible until session initialization finishes, then the full-width landing appears without the 480px app-shell layout. Visit `/about` while signed in and confirm it still shows the landing.
2. Check layout at **320, 360, 390, 430, 600, 768, 820, 1024, 1280, and 1536px**. Confirm the page scrolls vertically with no horizontal scrolling; at mobile widths verify stacked scenes and phone-only device art, at tablet verify two-column steps, and at desktop verify full-width sections.
3. Switch between light and dark themes. Check contrast, focus rings, the skip link, 48px controls, mobile menu sheet keyboard dismissal/focus return, and FAQ keyboard accordion behavior.
4. Enable reduced motion and confirm reveal, floating, pulse, and scroll effects are disabled. Test a cold offline load after the service worker has cached the app shell; confirm all landing art remains available without external requests.
5. Edit the live demo amount. Confirm the SHA-256 fingerprint changes and status changes from **Matches the record** to **Record altered**; Reset restores the sample fingerprint. Test the fallback message in a browser context without `crypto.subtle`.
6. Confirm the install button appears only when install is available or on iOS, invokes the native prompt or existing iOS instruction sheet, and is hidden when installed.
7. With no session, confirm `/` shows the landing. With a valid session, confirm `/` opens Home. With `wasLoggedIn` and an expired session, confirm `/` goes to Login. In standalone mode with no session, confirm `/` goes to Welcome or Login, not the landing.
8. Inspect document metadata: the landing has canonical, Open Graph, Twitter, and SoftwareApplication JSON-LD metadata; `/login`, `/register`, app routes, policy pages, and `/v/:code` are noindex.
9. Run the SEO generator/build and verify `public/robots.txt` permits `/` while disallowing `/v/` and app routes, and `public/sitemap.xml` contains the base landing and policy URLs.

### 1. First-Run Privacy Notice & Registration
1. Open `http://localhost:5173` in a fresh browser profile.
2. Verify you are routed to `/welcome` and the calm **First-Run Privacy Notice** bottom sheet appears explaining local device storage (`IndexedDB`) and server sync.
3. Tap **Understand and continue**, then tap **Create trader account** (`/register`).
4. Enter First Name, Last Name, a Nigerian phone number (e.g., `08031234567`), select a preferred language and recovery question, enter a recovery answer, and enter a 4-digit PIN on the glass PIN pad.
5. Verify that `POST /api/auth/register` sets the `ojaflow_session` HTTP-only cookie and routes you to `/`.

### 2. Sign Out & Sign In
1. Navigate to **More → Settings** (`/more/settings`).
2. Under **Account**, tap **Sign out**, keep **Keep local data (Recommended)** selected, and confirm.
3. On `/welcome`, tap **Sign in with PIN** (`/login`).
4. Verify your phone number / OjaTag is prefilled. Enter your 4-digit PIN on the keypad and confirm you are signed in and routed to `/`.

### 3. Wrong PIN Shake & Haptic Feedback
1. Sign out (keeping local data) and go to `/login`.
2. Enter an incorrect 4-digit PIN (e.g., `0000`).
3. Verify:
   - The 4 entry dots play the horizontal `.pin-shake` animation.
   - The PIN input resets to empty.
   - An error banner (`Incorrect phone/OjaTag or 4-digit PIN`) is displayed.

### 4. Create Receipt Online
1. Tap the central **New** (`+`) tab (`/new`).
2. Verify the customer consent note appears beneath the customer phone/email fields and the `?` help icon in the top-right opens `/more/faq?entry=creating-receipts`.
3. Fill in Customer Name, Phone, Email, at least one item (Description, optional Serial Number, Quantity, Unit Price), Discount, Amount Paid, and Payment Method, then tap **Save receipt**.
4. Verify:
   - You are routed immediately to `/receipt/:id`.
   - Within moments, background sync (`POST /api/proof/receipts/sync`) assigns an official sequential receipt number (`OP-YYYY-NNNNNN`) and 8-character public code, and renders the QR code.

### 5. Create 3 Receipts Offline & Reconnect Batch Sync
1. Open Chrome DevTools → **Network** tab and switch throttling to **Offline**.
2. Confirm the **Offline** badge appears.
3. Create 3 new receipts via `/new`.
4. Confirm each receipt saves immediately to Dexie with status **Pending sync**, and the Home dashboard shows `3 pending sync`.
5. Switch Network throttling back to **No throttling (Online)**.
6. Verify `POST /api/proof/receipts/sync` sends all 3 receipts in a single batch, updates each local receipt with its server-assigned `number` and `publicCode`, and reduces `pending sync` to `0`.

### 6. Void Receipt & Check Public Verification (`/v/:code`)
1. Open a synced receipt (`/receipt/:id`) and copy its **Public code** (or **Verify link**).
2. Tap **Void receipt**, enter a reason (at least 3 characters, e.g., `Customer returned item`), and tap **Confirm void**.
3. Verify the receipt displays the red **VOIDED** stamp and reason banner.
4. Open `/v/:code` for that receipt and confirm the red **Receipt voided** banner and void reason are shown.

### 7. Inspect Public `/v/:code` in Incognito for Zero Leaked Private Fields
1. Copy the `/v/:code` URL of a valid synced receipt.
2. Open a new **Incognito / Private** browser window, open DevTools → **Network**, and visit `/v/:code`.
3. Verify:
   - The page loads without requiring login.
   - The green **Verified receipt** banner is displayed (`found: true`, `status: "valid"`, `hashValid: true`).
   - Inspect the JSON response of `GET /api/proof/verify/{code}` in the Network tab and confirm it contains **only** public verification fields (`found`, `status`, `businessName`, `businessLogoData`, `customerName`, `recordType`, `issuedAt`, `items`, `totalKobo`, `amountPaidKobo`, `voidReason`, `hashValid`) and **never** leaks `customerPhone`, `customerEmail`, `notes`, `business_id`, or `owner_user_id`.
   - Confirm the response headers include `Cache-Control: no-store`.

### 8. Export CSV & Verify in Excel
1. Navigate to **More → Reports** (`/more/reports`).
2. Tap **Download CSV**.
3. Verify the file is named `ojaproof-receipts-YYYY-MM-DD.csv`, starts with a UTF-8 BOM (`\uFEFF`), formats all monetary columns (`Subtotal Naira`, `Discount Naira`, `Total Naira`, `Amount Paid Naira`, `Balance Naira`) as 2-decimal Naira numbers, and prefixes any cell starting with `=`, `+`, `-`, `@` with a single quote (`'`) to prevent spreadsheet formula injection.

### 9. Clean JSON Export, Clear Everything, and JSON Import
1. Navigate to **More → Settings** (`/more/settings`) and tap **Export JSON**.
2. Inspect the downloaded `ojaproof-backup-YYYY-MM-DD.json` file and verify it contains only `appName`, `schemaVersion`, `exportedAt`, `receipts`, `customers`, and `business` (with `localRef`, `syncState`, `syncQueue`, `attempts`, and internal settings stripped).
3. Under **Storage & cache**, tap **Clear everything**, type `DELETE`, and confirm. Verify all local data is erased and you are returned to `/welcome`.
4. Sign back in (or continue), go to **More → Settings**, tap **Import JSON**, and select the backup file.
5. Verify the import preview sheet displays the count of new vs duplicate receipts, tap **Import data**, and confirm all receipts and customers are restored. Tap **Import JSON** with the same file a second time and verify existing receipt IDs are skipped (`0 added, N duplicates skipped`).

### 10. Clear App Cache Without Losing Receipts
1. Navigate to **More → Settings** (`/more/settings`).
2. Under **Storage & cache**, tap **Clear app cache**.
3. Navigate to **History** (`/history`) and confirm all local receipts remain intact in IndexedDB.

### 11. PWA Install, Offline Start & Update Flow
1. **Build and preview the production PWA (`http://localhost:4173`)**:
   ```powershell
   npm run build
   npm run preview
   ```
2. **Install on Android Chrome**:
   - Open the app in Chrome on Android. After saving 1 receipt (or opening the app 3 times), the glass **Install OjaProof on your phone** card appears on the Home screen (or tap **More → Install app** / **Settings → Install app**).
   - Tap **Install app** and confirm the native Android install prompt. Verify OjaProof opens in standalone display mode (`display: "standalone"`) with its `#0b6b4f` theme colour and maskable icon.
3. **Install on iOS Safari**:
   - Open the app in Safari on iPhone or iPad. Tap **Install app** on the Home card or under **More → Install app**.
   - Verify the **Install on iPhone or iPad** bottom sheet opens with step-by-step instructions (**1. Tap the Share button → 2. Choose Add to Home Screen → 3. Tap Add**). If opened in a non-Safari iOS browser, verify the sheet prompts you to open the link in Safari first.
4. **Install on Desktop Chrome / Edge**:
   - Open `http://localhost:4173` in Chrome or Edge. Click **Install app** in the UI (or the install icon in the browser address bar) and confirm the standalone window launches.
5. **Test Offline Cold Start**:
   - In DevTools → **Network**, set throttling to **Offline** (or turn on Airplane Mode on a phone).
   - Reload or launch the installed PWA from the home screen and navigate across `/`, `/new`, `/history`, `/customers`, and `/more/settings`. Confirm the app shell, self-hosted fonts, and icons load offline from the service worker precache while `/api/*` and `/v/*` are excluded from `navigateFallback`.
6. **Test Service Worker Update Prompt**:
   - Make a small change, run `npm run build`, and refresh/revisit the open app.
   - Verify the non-destructive **Update ready** prompt (`PwaUpdateSheet`) appears and tapping **Update now** activates the new service worker and reloads cleanly.

### 12. Run Hardcode Audit, i18n Audit, Lint & Production Build
Run the following commands in the project root and confirm zero errors:
```powershell
npm run audit
npm run audit:i18n
npm run lint
npm run build
```
