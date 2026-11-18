# OjaProof Landing Progress

- [x] Inspection and implementation plan — inspected routing, session loading, app shell width, content loader, audits, PWA install helpers, FAQ content, build scripts, and SEO entry point. The 480px desktop cap belongs to `.app-frame` in `src/App.css`; the landing will render outside `AppShell`.
- [x] Routing — `src/App.tsx`, `src/config/constants.ts`, `src/core/AppShell.tsx`, `src/modules/auth/SessionProvider.tsx`, `src/modules/auth/sessionContext.ts`, `src/core/pwa/useInstallPrompt.ts`, and `src/modules/proof/screens/MoreScreen.tsx`.
- [x] Content — `src/content/en/landing.json`, `src/content/{pcm,yo,ha,ig}/landing.json`, `src/content/index.ts`, `scripts/audit-i18n.mjs`, `src/config/env.ts`, and `.env.example`.
- [x] Layout and design — `src/modules/landing/LandingPage.tsx`, `src/modules/landing/landing.css`, `src/modules/landing/illustrations/index.tsx`, `src/modules/landing/useDocumentMeta.ts`, `src/config/theme.css`, `src/index.css`, and `src/App.css`.
- [x] SEO and indexing — `scripts/generate-seo.mjs`, `package.json`, `vite.config.ts`, `src/vite-env.d.ts`, `index.html`, `public/robots.txt`, `public/sitemap.xml`, `public/og-image.svg`, and `public/og-image.png`.
- [x] Performance and accessibility — lazy route loading, reserved SVG aspect ratios, focus/keyboard behavior, reduced-motion handling, live demo announcements, and responsive viewport checks.
- [x] Audits and docs — `scripts/audit-hardcoded.mjs`, `scripts/audit-i18n.mjs`, `README.md`, and `TESTING.md`.
- [x] Validation — `npm run audit`, `npm run audit:i18n`, `npm run lint`, and `npm run build` all pass. Responsive checks at 320, 360, 390, 430, 600, 768, 820, 1024, 1280, and 1536px found no horizontal overflow. Browser checks verified changed/reset SHA-256 status, menu Escape handling, `/about` canonical/index metadata, and `/login` noindex metadata. The generated PNG is 1200×630.

## Decisions

- Keep the public landing outside the app's 480px `.app-frame`.
- Root waits for session initialization before choosing landing, Home, Login, or Welcome, avoiding a wrong-page flash. An explicit expired-session state distinguishes 401 from offline/network failure so existing browser offline access is retained.
- Robots and sitemap paths are read from the `ROUTES` object. Privacy and Terms are allowed explicitly in robots.txt while private `/more` screens remain disallowed.
- The existing PWA asset-generator dependency tree already includes `sharp`; the build generates the requested 1200×630 PNG without adding a dependency.
- A prior-login flag takes precedence over the public landing if the session has expired.
