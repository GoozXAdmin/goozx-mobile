# Try airX on an iPhone with Expo Go (free, no server needed)

You need: a computer (Windows or Mac), an iPhone, and a free Expo account.
For Android, see `TRY-ON-ANDROID.md`.

## 1. Computer setup (once)

1. Install **Node.js 22 or newer** (the "LTS" button) from nodejs.org.
2. Unzip `airx-mobile.zip`, for example onto the Desktop.
3. Open a terminal **inside the airx-mobile folder** (the one that contains `package.json`):
   - VS Code: File, Open Folder, choose airx-mobile, then Terminal, New Terminal.
   - Mac: right click the folder, choose "New Terminal at Folder".
4. Turn on demo mode by copying the demo settings:
   - VS Code on Windows (Git Bash), or Mac: `cp .env.demo .env`
   - Windows Command Prompt: `copy .env.demo .env`
5. Install the app's parts (takes a few minutes): `npm install`

## 2. Expo account (once)

Expo Go on iPhone only opens projects when the same Expo account is signed in on the computer and on the phone.

1. Create a free account at **expo.dev**.
2. On the computer, in the terminal: `npx expo login` and sign in. It shows "Logged in as ...".

## 3. iPhone setup (once)

1. Install **Expo Go** from the App Store. It is free and listed under Developer Tools. Look alikes such as "Expo Go Guide" are not the right app.
2. Open Expo Go and sign in with the **same** Expo account. If it asks what you'll use it for, any option is fine.

## 4. Start the app

1. On the computer: `npx expo start --tunnel`
   - Check that `env: load .env` appears near the top. If it doesn't, repeat step 1.4.
   - Wait for the QR code.
2. On the iPhone, open the **Camera** app (not Expo Go) and point it at the QR code. Tap the banner that appears.
   - Or open Expo Go: the running project is listed there while you're signed in. Tap it.
3. Allow anything Expo Go asks for (local network, camera).
4. The first load takes about a minute. airX opens with a pink **Demo** label on the welcome screen.

If Expo Go says the project needs a newer SDK, the App Store version of Expo Go has not caught up with the app's Expo version (SDK 58) yet. Test on Android meanwhile and try again later.

Press **r** in the terminal to reload the app. Press **Ctrl+C** to stop.

## Using the demo

- **Ready made accounts** (password `Demo1234!`):
  - `verified@airx.test`: already verified, goes straight to sending money.
  - `new@airx.test`: not verified yet, goes through identity verification.
- You can also create your own account with Sign up. It is approved about 20 seconds after you submit identity verification.
- Every verification code is **123456**.
- Recipient accounts that exist in the demo (any bank): `1000234567890` (Tigist Alemu), `1000112233445` (Dawit Bekele), `0911234567` (Hanna Girma). Any other number shows "Account not found".
- Accounts and verification are saved on the phone, so they're still there after you close the app.
- Nothing is real: no money moves and no server is used.

## What Expo Go can't do on iPhone

- **Face ID** asks for the phone passcode instead. Apple only allows Face ID in an app's own build, so it works in the real airX build.
- **Push notifications** are not available in Expo Go.

Everything else (screens, sign up, verification with the camera, sending money, bill pay, languages, dark mode) works as it will in the real app.

## When the test server is ready

Delete the `.env` file (or set `EXPO_PUBLIC_DEMO_MODE=false`), set `EXPO_PUBLIC_API_ORIGIN` to the server address in a new `.env` (see `.env.example`), and start again.
