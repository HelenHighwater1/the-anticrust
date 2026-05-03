# Cursor Prompt: Thermador Oven Controller App

## Project Overview

Build a personal **Expo (React Native)** app to control and monitor my Thermador smart oven (model **MED301RWS**) using the **Home Connect REST API**. This is a personal-use app — it will never go on the App Store. It needs to run well on both an **iPhone** and an **iPad** (the iPad will sit on my kitchen counter as a dedicated display). The design should feel **warm, kitchen-y, and cozy** — earthy tones, clean typography, not overly techy.

---

## Tech Stack

- **Expo SDK** (latest stable) with Expo Router for navigation
- **React Native** with TypeScript
- **expo-auth-session** or **expo-web-browser** for OAuth (choose whichever is the cleanest approach for the Home Connect Authorization Code Grant flow — see auth section below)
- **expo-secure-store** for storing OAuth tokens securely
- **React Query (TanStack Query)** for API state management and polling
- **StyleSheet** for styling — keep it simple and easy to edit

---

## Home Connect API — Key Details

**Base URL:** `https://api.home-connect.com`  
**Auth URL:** `https://api.home-connect.com/security/oauth/authorize`  
**Token URL:** `https://api.home-connect.com/security/oauth/token`  
**Simulator Base URL:** `https://simulator.home-connect.com` (for development/testing)

### Authentication — OAuth2 Authorization Code Grant Flow

1. User taps "Connect Oven" on first launch
2. App opens the Home Connect login page (use `expo-auth-session` with `useAutoDiscovery` or `expo-web-browser` with `openAuthSessionAsync` — pick the cleanest approach that handles the redirect back to the app correctly)
3. On success, receive `access_token` (expires in 86400s / 24h) and `refresh_token`
4. Store both tokens securely using `expo-secure-store`
5. Automatically refresh the access token using the refresh token before it expires
6. All API requests use `Authorization: Bearer {access_token}` header

**Required OAuth Scopes:**
```
IdentifyAppliance Oven-Monitor Oven-Control Oven-Settings
```

**Redirect URI:** Always use `thermadorapp://oauth/callback` — for both development and production. Do NOT use `exp://`. Expo Go cannot handle custom OAuth redirect schemes, so this app must be run as an **Expo Development Build** (see Developer Notes below).

Use `makeRedirectUri({ scheme: 'thermadorapp', path: 'oauth/callback' })` from `expo-auth-session` to generate this URI in code.

**Token refresh endpoint:**
```
POST https://api.home-connect.com/security/oauth/token
Body: grant_type=refresh_token&refresh_token={refresh_token}&client_id={client_id}&client_secret={client_secret}
```

---

## Appliance Info

- **Model:** MED301RWS (Thermador single wall oven)
- **Type:** Oven
- The app should fetch the list of paired appliances on first login via:
  ```
  GET /api/homeappliances
  ```
  Then let the user select their oven if multiple appliances exist, and save the `haId` (home appliance ID) to storage.

---

## Key API Endpoints to Implement

### Get appliance status
```
GET /api/homeappliances/{haId}/status
```
Returns: door state, operation state, current cavity temperature, remote control enabled

### Get available programs
```
GET /api/homeappliances/{haId}/programs/available
```

### Get active program
```
GET /api/homeappliances/{haId}/programs/active
```

### Start a program (preheat example)
```
PUT /api/homeappliances/{haId}/programs/active
Body:
{
  "data": {
    "key": "Cooking.Oven.Program.HeatingMode.HotAir",
    "options": [
      { "key": "Cooking.Oven.Option.SetpointTemperature", "value": 375, "unit": "°F" },
      { "key": "BSH.Common.Option.Duration", "value": 600 }
    ]
  }
}
```

### Stop the active program
```
DELETE /api/homeappliances/{haId}/programs/active
```

### Common oven program keys for MED301RWS:
- `Cooking.Oven.Program.HeatingMode.HotAir` — Convection
- `Cooking.Oven.Program.HeatingMode.TopBottomHeating` — Bake
- `Cooking.Oven.Program.HeatingMode.PizzaSetting` — Pizza
- `Cooking.Oven.Program.HeatingMode.PreHeating` — Preheat only
- `Cooking.Oven.Program.HeatingMode.Broil` — Broil

### Real-time events (Server-Sent Events)
```
GET /api/homeappliances/{haId}/events
```
Listen to this SSE stream for live updates. Key events:
- `BSH.Common.Status.OperationState` — oven state (Inactive, Running, Finished, Pause, etc.)
- `Cooking.Oven.Status.CurrentCavityTemperature` — live temperature
- `Cooking.Oven.Event.PreheatFinished` — preheat complete
- `BSH.Common.Status.DoorState` — door open/closed

Use a long-lived SSE connection and reconnect automatically on disconnect.

---

## App Screens & Features

There are only **two screens** in this app:

### 1. Auth Screen
- Shown only on first launch or if not authenticated
- A single "Connect to Home Connect" button that triggers the OAuth flow
- After auth, automatically fetch the appliance list, save the `haId` of the first oven found, and go directly to the main screen
- Never shown again after successful login

### 2. Main Screen (the only screen the user ever sees)

This is the entire app. It should be a **single, uncluttered screen** with no navigation, no tabs, no modals, no multi-step flows. Everything lives here.

The screen shows:

- **Oven status** — a simple clear indicator of whether the oven is On or Off (driven by the SSE `OperationState` event)
- **Mode selector** — a simple way to pick a heating mode from the available options:
  - Convection (HotAir)
  - Bake (TopBottomHeating)
  - Broil
  - Preheat
- **Temperature selector** — a simple +/- control to set the target temperature (range 100°F–500°F in 5° increments)
- **Start button** — sends the selected mode and temperature to the oven
- **Stop button** — visible when the oven is running, cancels the active program

That's it. Nothing else.

**Philosophy: keep every UI element in a single file (`index.tsx`) so it's easy to read, understand, and modify without jumping between files. Prioritize editability over architectural purity.**

---

## Design

Keep the design **clean and simple** — off-white base with muted green accents, clean readable text, nothing techy or cluttered. Suggested colors:
- Background: off-white `#F2F2F0`
- Dark accent (primary buttons, active states): dark slate green `#3C4547`
- Mid accent (secondary elements, mode selector): forest green `#517361`
- Light accent (subtle highlights, borders): sage `#84988C`
- Text: `#3C4547` (reuse the dark accent for text)

Use large, readable text throughout — this will often be glanced at from across a kitchen counter on an iPad. The layout should work on both iPhone (single column) and iPad (more breathing room) using `useWindowDimensions()`.

---

## Project Structure

Keep it as flat and simple as possible:

```
/app
  _layout.tsx         # Root layout, auth guard only
  index.tsx           # The entire main screen — all UI lives here
  auth.tsx            # The one-time login screen
/lib
  homeconnect-api.ts  # All API calls, typed with TypeScript interfaces
  auth.ts             # OAuth flow, token storage, refresh logic
  sse-client.ts       # SSE event stream connection + reconnection logic
/constants
  colors.ts           # Color palette — easy to edit
  api.ts              # API base URLs, scopes, program keys
/hooks
  useOvenStatus.ts    # Live oven state from SSE stream
  useAuth.ts          # Auth state, login, logout, token refresh
```

---

## Environment Variables

Create a `.env` file (and `.env.example`):
```
HOME_CONNECT_CLIENT_ID=your_client_id_here
HOME_CONNECT_CLIENT_SECRET=your_client_secret_here
HOME_CONNECT_REDIRECT_URI=thermadorapp://oauth/callback
HOME_CONNECT_USE_SIMULATOR=false
```

Use `expo-constants` or `@env` (with `babel-plugin-module-resolver`) to access these safely. **Never hardcode credentials.**

---

## Error Handling

- If oven is offline/disconnected: show a clear "Oven offline" state on the dashboard — don't crash or show raw errors
- If remote control is disabled on the oven itself: show a friendly message "Enable remote control on your oven panel first"
- All API errors should be caught and shown as user-friendly toast/banner messages (use a simple toast library or build one)
- SSE disconnections should auto-reconnect with exponential backoff

---

## Developer Notes / First Steps

Tell the user (me) to do this before running the app:

1. Go to [developer.home-connect.com](https://developer.home-connect.com) and create an account
2. Create a new application — choose "Authorization Code Grant" flow
3. Add **one** redirect URI: `thermadorapp://oauth/callback` — that's it, no others needed
4. Copy the Client ID and Client Secret into `.env`
5. Make sure `app.json` has the custom scheme configured:
   ```json
   {
     "expo": {
       "scheme": "thermadorapp"
     }
   }
   ```
6. Build and install the **Expo Development Build** on your iPhone/iPad (do this once via USB):
   ```bash
   npx expo run:ios
   ```
   This installs a custom dev client on your device that supports the `thermadorapp://` scheme.
7. After that, `npx expo start` works as normal — the app on your device updates live.

**Why not Expo Go?** Expo Go cannot handle custom URI schemes needed for OAuth redirects. The dev build is the correct approach and only needs to be installed once per device.

Also set up the **Home Connect Simulator** (at simulator.home-connect.com) so the app can be tested without needing the physical oven — toggle via the `HOME_CONNECT_USE_SIMULATOR` env variable.

---

## Out of Scope (for now)

- Recipe integration
- Cook history / logging
- Any backend server — this is a fully client-side app

---

*This is a personal-use app. Security is still important (secure token storage, no credential exposure) but App Store compliance, analytics, and crash reporting are not needed.*