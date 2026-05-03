# Oven App

A personal Expo (React Native) app for controlling and monitoring a Thermador smart oven via the [Home Connect REST API](https://api-docs.home-connect.com/). Designed to run on iPhone and iPad.

See [overview.md](overview.md) for the full design spec and [to-do.md](to-do.md) for the build checklist.

## Setup

### 1. Install dependencies

```bash
npm install
```

### 2. Configure Home Connect credentials

Create your Home Connect developer app at [developer.home-connect.com](https://developer.home-connect.com) (Authorization Code Grant flow, redirect URI `thermadorapp://oauth/callback`), then:

```bash
cp .env.example .env
```

Edit `.env` and fill in your `HOME_CONNECT_CLIENT_ID` and `HOME_CONNECT_CLIENT_SECRET`. Set `HOME_CONNECT_USE_SIMULATOR=true` to point at the Home Connect simulator instead of the real API.

`.env` is gitignored — never commit it.

### 3. Configure Apple Developer Team (iOS only)

```bash
cp ios/Config.local.xcconfig.example ios/Config.local.xcconfig
```

Edit `ios/Config.local.xcconfig` and replace `YOUR_APPLE_TEAM_ID` with your Apple Developer Team ID (find it at [developer.apple.com/account](https://developer.apple.com/account) → Membership).

Then open `ios/ovenapp.xcworkspace` in Xcode, select the `ovenapp` target → **Signing & Capabilities**, and pick the matching team. Xcode will write your team ID into `project.pbxproj` locally — **do not commit that change**.

`ios/Config.local.xcconfig` is gitignored.

### 4. Build the development client (one time per device)

The app uses a custom URL scheme (`thermadorapp://`) for OAuth, which Expo Go cannot handle, so you need a dev build:

```bash
npx expo run:ios
```

After that, `npx expo start` works as normal and the app on your device updates live.

## Run tests

```bash
npm test
```
