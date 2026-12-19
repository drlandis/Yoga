// Metro bundler config: VRM avatar files are glTF binaries and must be bundled as assets.
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);
config.resolver.assetExts.push('vrm');

module.exports = config;
