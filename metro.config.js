const path = require("path");
const { getDefaultConfig } = require("expo/metro-config");

const config = getDefaultConfig(__dirname);

// The web logic files in lib/web import "@airx/shared/lib/..." (the website's shared package).
// Point that at lib/web-shared so the files stay unchanged.
const sharedDir = path.resolve(__dirname, "lib/web-shared");
const defaultResolve = config.resolver.resolveRequest;
config.resolver.resolveRequest = (context, moduleName, platform) => {
  if (moduleName.startsWith("@airx/shared/lib/")) {
    const target = path.join(sharedDir, moduleName.slice("@airx/shared/lib/".length));
    return context.resolveRequest(context, target, platform);
  }
  return (defaultResolve || context.resolveRequest)(context, moduleName, platform);
};

module.exports = config;
