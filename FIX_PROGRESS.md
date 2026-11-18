# OjaProof UI/UX Fixes & Installable PWA — Progress

## Root Cause Findings (Step 1 Inspection)
1. **Translation Key Mismatches & Missing Keys (`src/content/en/*.json` & `src/content/index.ts`)**:
   - Several namespaces and nested objects in `src/content/en/*.json` did not match the dotted key paths called by components (for example, `common.greeting.*`, `common.nav.newReceipt`, `common.home.receiptsCount`, `common.home.offlineBadgeCopy`, `settings.more.*`, `settings.business.*`, `receipt.recordTypes.*`, `receipt.paymentMethods.*`, `receipt.textShare.*`, `reports.csvColumns.*`, `customers.form.*`, `errors.config.*`).
   - `t()` in `src/content/index.ts` only accepted string leaf values (`typeof val === 'string'`) and did not resolve plural objects (`{ one: "...", other: "..." }`) when a numeric `count` parameter was provided.
   - `t()` silently returned the raw key string on missing lookups instead of failing loudly in development (`[[missing:key]]` + single warning per key) and there was no build-time i18n key audit (`scripts/audit-i18n.mjs`).

---

## Steps Checklist

- [x] **Step 1 — Fix Raw Translation Keys (`src/content/index.ts`, `src/config/env.ts`, `src/content/en/*.json`, `src/content/{pcm,yo,ha,ig}/*.json`, `src/modules/proof/utils/greeting.ts`, `src/modules/proof/screens/HomeScreen.tsx`, `scripts/audit-i18n.mjs`, `package.json`)**
- [x] **Step 2 — Fix Number Keypad Overlap on Auth Screens (`WelcomeScreen.tsx`, `LoginScreen.tsx`, `RegisterScreen.tsx`, `PinPad.tsx`, `src/App.css`, `src/config/constants.ts`)**
- [x] **Step 3 — Back Navigation and Home Access (`src/core/components/PageHeader.tsx`, `BusinessProfileScreen.tsx`, `ReportsScreen.tsx`, `SettingsScreen.tsx`, `FaqScreen.tsx`, `PrivacyScreen.tsx`, `TermsScreen.tsx`, `CustomerProfileScreen.tsx`, `ReceiptPreviewScreen.tsx`, `src/App.css`)**
- [x] **Step 4 — Bottom Nav Fix (`src/core/AppShell.tsx`, `src/config/theme.css`, `src/App.css`)**
- [x] **Step 5 — Installable PWA (`public/icon-source.svg`, `pwa-assets.config.ts`, `public/pwa-*.png`, `public/maskable-icon-512x512.png`, `public/apple-touch-icon-180x180.png`, `vite.config.ts`, `index.html`, `netlify.toml`, `src/core/pwa/useInstallPrompt.ts`, `src/core/pwa/InstallPromptCard.tsx`, `src/core/pwa/IosInstallSheet.tsx`, `HomeScreen.tsx`, `MoreScreen.tsx`, `SettingsScreen.tsx`)**
- [x] **Step 6 — Docs & Final Verification (`TESTING.md`, `README.md`, `WIRE_PROGRESS.md`, `FIX_PROGRESS.md`, `npm run audit`, `npm run audit:i18n`, `npm run lint`, `npm run build`)**
- [x] **Step 7 — Issuer Business Disclosure on Verify Page, Landing Trust Section & FAQ (`src/modules/proof/screens/VerifyReceiptScreen.tsx`, `src/modules/landing/LandingPage.tsx`, `src/content/en/verify.json`, `src/content/en/landing.json`, `src/content/en/faq.json`, `src/config/constants.ts`, `src/App.css`, `scripts/audit-i18n.mjs`)**
  - Result: `npm run audit`, `npm run audit:i18n`, `npm run lint`, and `npm run build` all pass with exit code 0.
