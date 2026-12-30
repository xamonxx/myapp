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
  // SDK 55's router calls queryString.stringify as a named export. The
  // patched query-string 9 entry wraps its named exports in a default object.
  if (moduleName === 'query-string' && context.originModulePath.includes('expo-router' + path.sep)) {
    const entry = require.resolve('query-string', { paths: [path.dirname(context.originModulePath)] });
    return { type: 'sourceFile', filePath: path.join(path.dirname(entry), 'base.js') };
  }
  if (moduleName === 'tslib') {
    return { type: 'sourceFile', filePath: tslibEs6 };
  }
  if (previousResolveRequest) {
    return previousResolveRequest(context, moduleName, platform);
  }
  return context.resolveRequest(context, moduleName, platform);
};

module.exports = config;
