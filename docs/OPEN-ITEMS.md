# Open items and known limits

Items to resolve before the first store release, mostly on the backend side.

## Identity verification (KYC)

- There is no automatic check that an ID is real. Upload checks only the image type and the 10 MB size limit.
- The backend pre check (`checkCipCompleteness`) checks that information is complete, not that it is authentic. A compliance staff member reviews each submission by hand, so new users wait before they can send.
- No liveness selfie is collected.
- Recommendation: integrate an identity verification provider (for example Persona, Onfido, Veriff or Jumio) for document authenticity, data extraction, selfie face match and liveness. The app would add a selfie step.

## Input validation

- Checked in the app: sign up name, email, phone and password rules; date of birth (real date, 18 or older); SSN format for US residents; ZIP code; routing number checksum; account number confirmation; card expiry and CVV; bill reference pattern and limits; names letters only (account holder, cardholder, verification); recipient name confirmed by the server.
- Not checked: card number Luhn check, ID number formats, and whether the name entered matches the name on the ID photo.

## Promotions and referrals

- The Promotions screen shows sample data with a Sample label (`lib/promotions.ts`).
- The backend has an admin promotions engine and a referrals table, and the sign up request accepts a referral code, but they are not connected: the referral code is never saved, no referral records are created, rewards are never credited, promo codes are never applied to transfers, and there are no customer endpoints for promotions or referrals.
- Needed: a referral code per user stored on the server, sign up links that fill in the code, a reward on the referred user's first completed transfer, anti abuse rules (no self referral, verified users only, minimum amount, device and payment checks), and customer endpoints. The screen is ready to switch to real data (replace `getPromotions()`).
- The referral code currently built from the email can keep odd characters (abebe.kebede becomes AIRX-ABEBE.).

## Bill pay

- Bills are paid from the airX USD wallet, but the app has no way to add money to it. Without a balance, bills fail with "Insufficient wallet balance".
- The SMS code is valid for 10 minutes.

## Recipient account check

- The backend's `/remittances/bank-account-lookup` (old name `/send/validate-recipient`) looks up a test table (`mock_receiver_accounts`), not the banks. A real account name check with each bank, or through a switch such as EthSwitch, is needed before launch.
- The recipient screen says "We use real-time bank lookup", which is not true until that is in place.
- The app only accepts an account when the server confirms it. If the server can't be reached, it shows "unable to verify" instead of accepting the number.

## Transaction history

- Activity and Home load the account's transfers from `GET /remittances/mine` (the same request the website uses) and keep the last list on the phone. A transfer sent from this phone shows at once, before the server lists it.
- If the server can't be reached, Activity shows the saved list with a message. Demo mode has no server history and shows the transfers made on this phone.
- The server lists a transfer only when it was recorded with the customer's sign in. Transfers that were started but never paid are not recorded that way from the app.
- Receipts, saved recipients, unfinished transfer details and the biometric setting are stored on the phone for one account. When a different account signs in, the previous account's data is removed.

## Push notifications

- The backend has no endpoint for the app to register a phone's notification token, so no notifications can be delivered yet. `lib/push.ts` has the registration call ready to switch on.
- Android also needs a Firebase project file (`google-services.json`); see `BUILD.md`.

## Card payments

- Card details are checked on the phone and are not sent to the server; only the transaction id is sent. How card payments will be processed needs to be confirmed before launch.

## Demo mode

- `lib/platform/demo-mode.ts` answers API calls with sample data when `EXPO_PUBLIC_DEMO_MODE=true` (Expo Go testing and browser previews). It is off in `eas.json` builds. A "Demo" label shows on the welcome screen when it is on.
- Demo mode knows three recipient accounts: `1000234567890` (Tigist Alemu), `1000112233445` (Dawit Bekele), `0911234567` (Hanna Girma).
- Verification is approved automatically about 20 seconds after submitting, and the Under review screen says so. With the real server, the compliance team approves it and sending stays locked until then.
- Sample answers (bank list, fees, rates, payments, verification codes) are used only when `EXPO_PUBLIC_ENABLE_SAMPLE_DATA=true`. Every `eas.json` build sets it to `false`: if the server can't be reached or doesn't have a route, the app shows an error, and the amount step needs the server's quote before it continues.

## Expo Go

- Expo Go testing works on Android and iPhone (`TRY-ON-ANDROID.md`, `TRY-ON-IPHONE.md`). iPhone Expo Go needs the same Expo account signed in on the computer (`npx expo login`) and the phone.
- Expo Go can't show push notifications (the app skips loading them there) or Face ID on iPhone (it falls back to the passcode). Both work in a real airX build.
- Expo Go supports only the newest Expo SDK. When Expo moves past SDK 58, upgrade the app or test with a development build (`eas build --profile development`).
