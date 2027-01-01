const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);
// SQLite in the browser preview. The phone builds do not use it.
config.resolver.assetExts.push('wasm');
module.exports = config;
