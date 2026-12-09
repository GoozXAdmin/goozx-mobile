module.exports = {
  preset: "jest-expo/node",
  setupFiles: ["<rootDir>/jest.setup.js"],
  moduleNameMapper: {
    "^@/(.*)$": "<rootDir>/$1",
    "^@airx/shared/lib/(.*)$": "<rootDir>/lib/web-shared/$1",
  },
  testMatch: ["**/__tests__/**/*.test.(ts|tsx)"],
};
