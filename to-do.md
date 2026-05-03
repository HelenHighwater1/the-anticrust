# Thermador Oven App — To-Do

Work through the sections in order; check off each when done. See [overview.md](overview.md) for the full spec.

---

## 1. Project setup

- [x] **What to do**
  - Create Expo app with TypeScript and Expo Router; use the flat structure from overview: `/app`, `/lib`, `/constants`, `/hooks`.
  - Ensure `app.json` has `expo.scheme: "thermadorapp"` for OAuth redirects.
  - Add `.env` support (you already have `.env`; add `.env.example` with placeholder keys). Use expo-constants or babel env plugin — never hardcode credentials.
  - Create `/constants/colors.ts` (off-white, dark slate green, forest green, sage) and `/constants/api.ts` (base URLs, scopes, program keys).
  - Install dependencies: expo-auth-session or expo-web-browser, expo-secure-store, React Query (TanStack Query).

- **Effects on other parts**
  - Everything else depends on this: auth, API, and UI all use constants and env. The custom scheme is required for OAuth to work in a dev build.

- **Testing**
  - None for this section.

---

## 2. Auth (OAuth + storage)

- [x] **What to do**
  - Implement OAuth2 Authorization Code flow in `/lib/auth.ts`: open Home Connect authorize URL, handle redirect to `thermadorapp://oauth/callback`, exchange code for tokens.
  - Store `access_token` and `refresh_token` in expo-secure-store.
  - Implement token refresh (POST to token URL with `grant_type=refresh_token`) and call it before the access token expires (24h).
  - Expose auth state and helpers via `/hooks/useAuth.ts` (e.g. `isAuthenticated`, `login`, `logout`, `getAccessToken`).

- **Effects on other parts**
  - Auth screen will call `login` and redirect after success. API client and SSE client will need the access token for every request; use the token from useAuth or a shared helper that reads from storage.

- **Testing**
  - Unit tests for token refresh logic (mock SecureStore and fetch). Test that refresh is triggered when token is expired or close to expiry.

---

## 3. Home Connect API client

- [x] **What to do**
  - Implement `/lib/homeconnect-api.ts` with typed functions for all endpoints in overview: `GET /api/homeappliances`, `GET .../status`, `GET .../programs/available`, `GET .../programs/active`, `PUT .../programs/active`, `DELETE .../programs/active`.
  - Use base URL from env (real API or simulator via `HOME_CONNECT_USE_SIMULATOR`). Attach `Authorization: Bearer {access_token}` to every request.
  - Define TypeScript interfaces for responses (appliances list, status, programs, options).

- **Effects on other parts**
  - Auth screen uses “get appliances” and stores `haId`. Main screen uses status, available/active programs, start program, and stop program. SSE client uses the same base URL for the events endpoint.

- **Testing**
  - Unit tests with mocked fetch: assert request URL, method, headers, and body for each function; test error handling and response parsing.

---

## 4. SSE client + useOvenStatus

- [x] **What to do**
  - Implement `/lib/sse-client.ts`: connect to `GET /api/homeappliances/{haId}/events`, parse SSE events, and expose operation state, cavity temperature, door state, preheat-finished, etc.
  - Add automatic reconnect with exponential backoff on disconnect.
  - Implement `/hooks/useOvenStatus.ts` that subscribes to the SSE stream and returns current oven state for the main screen.

- **Effects on other parts**
  - Main screen uses `useOvenStatus` for “On/Off” and live temperature, and to show/hide the Stop button. No other screens depend on SSE.

- **Testing**
  - Unit tests with a mocked EventSource (or equivalent): test parsing of key event types and that reconnect is triggered with backoff on disconnect.

---

## 5. Auth screen

- [x] **What to do**
  - Create `/app/auth.tsx`: single “Connect to Home Connect” button that starts the OAuth flow (use the login from useAuth).
  - On success, fetch appliances via API client, pick the first oven (or let user choose if multiple), save `haId` to storage, then navigate to the main screen.
  - Screen is shown only when the user is not authenticated.

- **Effects on other parts**
  - Root layout decides whether to show this screen or the main screen. After this is done, the app never shows auth again unless the user logs out or tokens are cleared.

- **Testing**
  - Optional: component test that the button triggers login and that successful auth leads to appliance fetch and navigation (mock auth and API).

---

## 6. Root layout & auth guard

- [x] **What to do**
  - Implement `/app/_layout.tsx`: check auth state (e.g. from useAuth or stored tokens). If not authenticated, render the auth route/screen; if authenticated, render the main app (index).
  - Use Expo Router so that `auth.tsx` and `index.tsx` are the only two screens and the layout switches between them based on auth.

- **Effects on other parts**
  - This is the single place that decides “auth screen vs main screen.” Auth screen and main screen do not need to know about each other.

- **Testing**
  - None (or a light smoke test that unauthenticated users see auth and authenticated users see main).

---

## 7. Main screen (full UI)

- [x] **What to do**
  - Implement `/app/index.tsx` as the only main screen: oven status (On/Off from SSE), mode selector (Convection, Bake, Broil, Preheat from available programs), temperature selector (+/- 100–500°F in 5° steps), Start button (call API with selected mode and temperature), Stop button (visible when oven is running; call DELETE active program).
  - Use constants for colors and layout; use `useWindowDimensions()` so it works on both iPhone and iPad. Keep all UI in this one file per overview.

- **Effects on other parts**
  - Consumes useAuth (for token/logout if needed), useOvenStatus, and API client. Does not affect auth or SSE client logic.

- **Testing**
  - Optional: component or integration tests for main screen — e.g. Start sends correct program and options, Stop calls delete; mode and temperature selectors update state correctly.

---

## 8. Error handling & polish

- [ ] **What to do**
  - Show a clear “Oven offline” state when the appliance cannot be reached; do not crash or show raw errors.
  - When remote control is disabled on the oven, show: “Enable remote control on your oven panel first.”
  - Catch API errors and show user-friendly toasts or banners (use a simple toast lib or a minimal custom one).
  - Ensure SSE disconnections trigger the existing reconnect logic and that the UI reflects “connecting…” or “reconnecting” if helpful.

- **Effects on other parts**
  - Main screen and possibly auth screen display these messages. API client and SSE client may need to expose error states or callbacks used by the UI.

- **Testing**
  - Covered by earlier unit tests (API and SSE) plus manual verification of offline and “remote control disabled” flows.

---

## 9. Simulator & dev build

- [ ] **What to do**
  - Set up the Home Connect Simulator (simulator.home-connect.com) so the app can be tested without the physical oven; toggle via `HOME_CONNECT_USE_SIMULATOR` in `.env`.
  - Document or verify: create Home Connect developer app, add redirect URI `thermadorapp://oauth/callback`, build and install Expo dev client with `npx expo run:ios` once per device, then use `npx expo start` for development. Confirm that Expo Go is not used (custom scheme requires a dev build).

- **Effects on other parts**
  - Only affects how you run and test the app; no code changes required if env and scheme are already correct.

- **Testing**
  - None.
