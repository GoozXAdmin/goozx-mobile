# Try airX on an Android phone with Expo Go (free, no server needed)

You need: a computer (Windows or Mac) and an Android phone.
For iPhone, see `TRY-ON-IPHONE.md`.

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

## 2. Expo account (once, recommended)

A free Expo account lets the phone connect from any network, so you don't depend on the Wi-Fi setup.

1. Create a free account at **expo.dev**.
2. On the computer, in the terminal: `npx expo login` and sign in. It shows "Logged in as ...".

## 3. Phone setup (once)

Install **Expo Go**. It must support **SDK 58**:

- Try the Play Store first.
- If the app says the project needs a newer Expo Go, open **expo.dev/go** on the phone, pick SDK 58 for Android, download it and allow the install.

Sign in to Expo Go with the same Expo account.

## 4. Start the app

1. On the computer: `npx expo start --tunnel`
   - Check that `env: load .env` appears near the top. If it doesn't, repeat step 1.4.
   - Wait for the QR code.
2. On the phone, open Expo Go and tap **Scan QR code**, then scan it. (Or tap the project in Expo Go's list while you're signed in.)
3. The first load takes about a minute. airX opens with a pink **Demo** label on the welcome screen.

Without an Expo account, `npx expo start` also works when the phone and computer are on the same Wi-Fi and Windows Firewall allows Node.js. If the phone keeps spinning and then says "Could not connect", use the Expo account and `--tunnel`.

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

## What Expo Go can't do

- **Push notifications** are not available in Expo Go. They work in the real airX build.
- **Fingerprint unlock** works in Expo Go on most Android phones. Turn it on in Profile, close the app fully and reopen it.

## When the test server is ready

Delete the `.env` file (or set `EXPO_PUBLIC_DEMO_MODE=false`), set `EXPO_PUBLIC_API_ORIGIN` to the server address in a new `.env` (see `.env.example`), and start again.
