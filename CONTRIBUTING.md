# Contributing

## Before you commit

```bash
npm run format
npm run check      # typecheck + lint, must pass with no errors or warnings
```

## Code style

- TypeScript everywhere. Prefer the types from `lib/web/api-types.ts` over `any`. Use `any` only where server data has no type yet.
- Prettier formats the code (`.prettierrc.json`, 140 columns). Don't format by hand.
- Build screens from the parts in `components/ui.tsx` (`AText`, `Button`, `Card`, `Field`, `DetailRow`, `Checkbox`, ...) so spacing, type and colors stay consistent. Take colors from `useTheme()` instead of writing hex values in screens (white text on a purple or pink fill is the exception).
- Hooks follow the React rules: no hooks inside conditions, and effects list their dependencies. For work that should run once when a screen opens, use `useOnMount` from `lib/hooks.ts`.
- Comments explain why, not what. Keep them short and current.

## Design rules

- Colors: airX pink `#F64AC8` and purple only. No green, no gradients, no dark backgrounds.
- Font: Geist.
- Write the name as "airX".
- Transfer statuses shown to people are "Successfully sent" and "Delivered" only.
- All text shown to people goes through `t("...")`. Shared text lives in `lib/web-shared/translations.ts`; screen text goes in `lib/app-strings.ts`. Add every new string in all three languages.

## Shared logic (`lib/web`, `lib/web-shared`)

These folders hold the API client, validation, fees and rates, bill pay setup and translations. Keep server calls and business rules here rather than in screens. Browser style features these files rely on (storage, settings, relative API addresses) are provided by `lib/platform/setup.ts`.

In `lib/web/api-client.ts` and `lib/web/exchange-rates.ts`, built in sample answers run only when `ENABLE_SAMPLE_FALLBACK` is on (`EXPO_PUBLIC_ENABLE_SAMPLE_DATA=true`). Any new sample answer must be behind the same check.

## Adding a screen

1. Add a file under `app/`; its path is its route.
2. Put server calls and rules in `lib/`, not in the screen.
3. Add any new text to `lib/app-strings.ts` (English, Amharic, Afaan Oromo).
4. Check it in light and dark appearance and on a small phone (iPhone SE size).

## Phone check

`scripts/phone-check.py` signs up, verifies, sends money and pays a bill in a demo web build, at real phone sizes.

```bash
EXPO_PUBLIC_DEMO_MODE=true EXPO_PUBLIC_ENABLE_SAMPLE_DATA=true EXPO_PUBLIC_API_ORIGIN=https://demo.invalid \
  npx expo export --platform web
npx serve dist -l 8080 &
pip install playwright && python3 -m playwright install chromium
python3 scripts/phone-check.py "iPhone SE" 375 667 se
python3 scripts/phone-check.py "Pixel 7" 412 915 pixel7
```

Screenshots and a summary go to `check-output/`.

## Commits

Small commits with a clear message in the present tense, for example `Add bill pay receipt` or `Fix bank logo on Android`.
