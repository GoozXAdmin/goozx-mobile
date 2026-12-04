# airX Mobile App

iOS and Android app for airX Remittance, built with Expo (React Native) and TypeScript.

The app talks to the airX gateway API. Its shared logic (API client, validation, fees and rates, translations) lives in `lib/web` and `lib/web-shared`; the screens and phone features (Face ID / fingerprint lock, camera ID capture, share sheet, haptics) are built on top.

## Requirements

- Node.js 22 or newer
- The Expo Go app on a phone, or Xcode / Android Studio for simulators
- An Expo account for cloud builds (EAS)

## Quick start

```bash
npm install
cp .env.example .env        # set EXPO_PUBLIC_API_ORIGIN to the gateway address
npx expo start              # scan the QR code with Expo Go, or press i / a
```

To try the app without an airX server, use demo mode: `cp .env.demo .env`. See `docs/TRY-ON-ANDROID.md` and `docs/TRY-ON-IPHONE.md`.

## Environment

| Variable                         | Purpose                                                                                                                                                       |
| -------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `EXPO_PUBLIC_API_ORIGIN`         | Gateway server address. All `/api/v1/...` calls go here.                                                                                                      |
| `EXPO_PUBLIC_ENABLE_SAMPLE_DATA` | `true` lets built in sample answers stand in for the server. With `false`, a server that can't be reached shows an error. Must be `false` for any real build. |
| `EXPO_PUBLIC_DEMO_MODE`          | `true` runs a small built in demo server on the device (`lib/platform/demo-mode.ts`). Must be `false` for any real build.                                     |

`eas.json` sets these for each build profile, so store builds never use sample data or demo mode.

## Scripts

| Command             | What it does                                         |
| ------------------- | ---------------------------------------------------- |
| `npm start`         | Start the Expo dev server                            |
| `npm run typecheck` | TypeScript check                                     |
| `npm run lint`      | ESLint (Expo rules + Prettier)                       |
| `npm run format`    | Format all files with Prettier                       |
| `npm run check`     | Typecheck and lint together; run before every commit |

## Project structure

```
app/                      Screens. Each file is a route (expo-router).
  (auth)/                 Sign in, sign up, forgot password
  (tabs)/                 Home, Activity, Send, Rates, Profile
  send/                   Send money flow: bank, amount, recipient, review, checkout, success; bill pay
  verify/                 Identity verification (KYC) steps
  settings/, legal/       Account settings, policies
  transaction/[id].tsx    Transfer details
components/               Shared UI
  ui.tsx                  Design system: text, buttons, cards, fields, rows, checkbox
  kyc-ui.tsx              Verification form parts (pickers, dates, ID photo slots)
  bank-logo.tsx, world-route.tsx, send-steps.tsx, code-input.tsx, lock-screen.tsx, ...
lib/
  web/, web-shared/       Shared logic: API client, validation, fees and rates, translations
  platform/setup.ts       Gives the shared logic storage, fetch and settings on the phone
  platform/demo-mode.ts   Demo server, only active when EXPO_PUBLIC_DEMO_MODE=true
  send-flow.ts            Send money steps used by the screens
  kyc.tsx, kyc-status.ts  Verification state and the "verified before sending" rule
  auth-context.tsx        Sign in session, inactivity logout, biometric lock
  data.ts                 Home, activity and rate data
  i18n.tsx, app-strings.ts  Languages (English, Amharic, Afaan Oromo)
  theme.tsx               Colors, type, light and dark appearance
  validation.ts           Name checks for account holder, cardholder and verification names
  hooks.ts, share.ts, haptics.ts, push.ts, promotions.ts, legal.ts, banks.ts
scripts/phone-check.py    End to end check of the demo build at real phone sizes
docs/                     Build guide, iPhone and Android test guides, open items
```

## How it fits together

1. `index.js` loads `lib/platform/setup.ts` first. It supplies `localStorage`, `sessionStorage` and `NEXT_PUBLIC_*` settings, and sends relative `/api/v1/...` requests to `EXPO_PUBLIC_API_ORIGIN`. Login tokens are kept in the iPhone Keychain / Android Keystore.
2. The shared API client and validation code in `lib/web` handle server calls, sign in tokens and form rules.
3. Screens in `app/` call small wrappers in `lib/` (for example `send-flow.ts`, `kyc.tsx`), which call the shared logic. The screens contain layout and interaction only.

Key rules: sending requires approved identity verification; recipient accounts are checked with the server before sending; card details are checked on the device and never sent to the airX server.

Data kept on the phone (receipts, saved recipients, unfinished transfer details, the biometric setting) belongs to one account. When a different account signs in, `auth-context.tsx` removes the previous account's data. Activity and Home show only the signed in account's transfers; loading the full history from the server (`GET /transactions/user/:userId`) is still to be connected.

## Builds

See `docs/BUILD.md` for Android test builds, iPhone builds, TestFlight and store releases.

## Open items

See `docs/OPEN-ITEMS.md` for backend dependencies and known limits before the first store release.

## Contributing

See `CONTRIBUTING.md`.
