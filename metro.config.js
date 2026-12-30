const path = require('path');
const { getDefaultConfig } = require('expo/metro-config');

/** @type {import('expo/metro-config').MetroConfig} */
const config = getDefaultConfig(__dirname);

// Batasi worker Metro agar Windows tidak memukul batas file descriptor (EMFILE) saat bundel paralel.
config.maxWorkers = 2;

// expo-sqlite uses a WebAssembly worker on web.
config.resolver.assetExts.push('wasm');

// Fix tslib ESM/CJS default interop in Expo Router Node SSR when bundling echarts/zrender:
// tslib/package.json routes "import" -> "node" to modules/index.js which fails under Metro require.
const tslibEs6 = path.resolve(__dirname, 'node_modules/tslib/tslib.es6.js');
const previousResolveRequest = config.resolver.resolveRequest;
config.resolver.resolveRequest = (context, moduleName, platform) => {
  if (moduleName === 'tslib') {
    return { type: 'sourceFile', filePath: tslibEs6 };
  }
  if (previousResolveRequest) {
    return previousResolveRequest(context, moduleName, platform);
  }
  return context.resolveRequest(context, moduleName, platform);
};

module.exports = config;
