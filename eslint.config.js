// ESLint flat config: Expo's recommended rules plus Prettier for formatting.
const { defineConfig } = require("eslint/config");
const expoConfig = require("eslint-config-expo/flat");
const prettierRecommended = require("eslint-plugin-prettier/recommended");

module.exports = defineConfig([
  expoConfig,
  prettierRecommended,
  {
    // Copies of the website's code are kept byte for byte, so they are not linted or reformatted here.
    ignores: ["dist/*", "lib/web/**", "lib/web-shared/**", "lib/world-dots.ts", "docs/**", "scripts/**", "android/**", "ios/**"],
  },
]);
