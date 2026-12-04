# Building airX for real phones

The app is built with Expo's build service (EAS). Nothing is installed from an app store until you choose to publish.

## What you need

| For                         | Account                                               | Cost                         |
| --------------------------- | ----------------------------------------------------- | ---------------------------- |
| Any build                   | Expo account (expo.dev)                               | Free tier is enough to start |
| Android test app (APK link) | Nothing else                                          | Free                         |
| iPhone test app             | Apple Developer Program, enrolled as the airX company | $99 per year                 |
| Google Play listing         | Google Play Console                                   | $25 once                     |
| A working app               | A test server address and a test customer account     | From the backend team        |

The app talks to the airX gateway. Sign in has no offline mode, so a build without a reachable server can only show the welcome and sign in screens.

## One time setup (on any computer with Node 22 or newer)

```
npm install
npm install -g eas-cli
eas login                 # the airX Expo account
eas init                  # links this project to that account (adds a project id to app.json)
```

Open `eas.json` and replace `https://REPLACE-WITH-TEST-SERVER` (preview) and `https://REPLACE-WITH-LIVE-SERVER` (production) with the real gateway addresses. Keep `EXPO_PUBLIC_ENABLE_SAMPLE_DATA` as `"false"`.

## Android test app (fastest way to try it)

```
eas build -p android --profile preview
```

When it finishes (about 15 to 20 minutes) Expo shows a link and a QR code. Open it on any Android phone to install. You can send the same link to testers.

## iPhone test app

Each test iPhone must be registered once:

```
eas device:create         # gives a link; open it on each iPhone
eas build -p ios --profile preview
```

Or use TestFlight, which needs no device registration and works for up to 10,000 testers:

```
eas build -p ios --profile production
eas submit -p ios
```

EAS creates the Apple certificates for you when asked (answer yes).

## Store releases

```
eas build -p android --profile production    # .aab for Google Play
eas build -p ios --profile production        # for the App Store
eas submit -p android
eas submit -p ios
```

Version numbers go up by themselves on each production build.

## Push notifications

- iPhone: EAS sets up the Apple push key during the first iOS build.
- Android: create a Firebase project for `com.airx.remittance`, download `google-services.json`, put it in the project folder and add `"googleServicesFile": "./google-services.json"` under `android` in `app.json`. The airX backend already sends pushes through Firebase.
- Still missing in the backend: an endpoint where the app registers each phone's push token. `lib/push.ts` has the call ready to switch on.

## Before the first store release

- Confirm the app id `com.airx.remittance` (it can't change after publishing).
- App Store and Play listings need: privacy policy link, support email, screenshots, and the data safety form (the app collects name, contact details, ID photos, financial info, and uses the camera and Face ID).
- Have a native speaker review the Amharic and Afaan Oromo text.
