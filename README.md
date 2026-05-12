# GoozX Mobile App

Expo React Native mobile app for GoozX remittance platform.

## Setup

```bash
npm install
npx expo start
```

## Environment

Create `.env.local`:
```
EXPO_PUBLIC_API_URL=http://localhost:3001/api/v1
```

For physical device testing, replace `localhost` with your machine's IP address.

## Structure

```
app/
  _layout.tsx          # Root layout (AuthProvider)
  index.tsx            # Auth redirect
  (auth)/
    login.tsx          # Email input → user lookup
    otp.tsx            # 6-digit OTP verification
    password.tsx       # Password entry → full login
    register.tsx       # New account registration
  (tabs)/
    _layout.tsx        # Bottom tab navigator
    home.tsx           # Dashboard with rate card, quick actions, recent activity
    send.tsx           # 4-step send money flow (amount → recipient → review → success)
    transactions.tsx   # Transaction list + detail view
    rates.tsx          # Live USD→ETB exchange rates + bank comparison
    profile.tsx        # User profile, MFA status, settings menu, logout
lib/
  api-client.ts        # Typed API client (auth, transactions, rates, recipients, support)
  auth-context.tsx     # React context for authentication state
  storage.ts           # Secure token storage (expo-secure-store)
```

## Tech Stack

- **Expo SDK 52** with Expo Router (file-based routing)
- **React Native 0.76** with New Architecture
- **NativeWind** (Tailwind CSS for React Native)
- **expo-secure-store** for encrypted token storage
- **expo-local-authentication** for biometrics (ready to integrate)

## Running on Device

```bash
# iOS Simulator
npx expo run:ios

# Android Emulator
npx expo run:android

# Expo Go (development)
npx expo start --go
```
