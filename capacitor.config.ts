/**
 * Capacitor configuration for the Tressle Android APK wrapper.
 * Loads the live cross-platform web app so updates deploy immediately on refresh.
 * Native mobile authentication and custom screens can be layered in later.
 */
const config = {
  appId: 'app.pendiv.android',
  appName: 'Tressle',
  webDir: 'dist',
  backgroundColor: '#000000',
  appendUserAgent: 'PendivAndroid',
  server: {
    url: 'https://tressles.vercel.app',
    cleartext: false,
    androidScheme: 'https',
    allowNavigation: ['tressles.vercel.app', '*.tressles.vercel.app'],
  },
  android: {
    backgroundColor: '#000000',
    allowMixedContent: false,
    captureInput: true,
    webContentsDebuggingEnabled: false,
  },
};

export default config;
