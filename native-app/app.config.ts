import type { ExpoConfig } from 'expo/config';

const rawBuildNumber = Number(process.env.ANDROID_VERSION_CODE ?? process.env.GITHUB_RUN_NUMBER ?? 0);
const buildNumber = Number.isSafeInteger(rawBuildNumber) && rawBuildNumber >= 0 ? rawBuildNumber : 0;
// Keep every native APK above the previous Android application's versionCode.
// The release workflow has its own counter, so leave a dedicated 13,000 base.
const androidVersionCode = 13000 + buildNumber;

const config: ExpoConfig = {
  name: 'BrawlDaily',
  slug: 'brawldaily-mobile',
  version: '1.0.2',
  orientation: 'portrait',
  userInterfaceStyle: 'dark',
  scheme: 'brawldaily',
  icon: './assets/icon.png',
  splash: {
    image: './assets/splash.png',
    resizeMode: 'contain',
    backgroundColor: '#0B0813',
  },
  assetBundlePatterns: ['**/*'],
  plugins: [
    'expo-secure-store',
    ['expo-image-picker', {
      photosPermission: 'BrawlDaily potrzebuje dostępu do zdjęć, aby dodawać grafiki do edytora i panelu administratora.',
    }],
  ],
  android: {
    package: 'pl.brawldaily.app',
    versionCode: androidVersionCode,
    blockedPermissions: ['android.permission.RECORD_AUDIO'],
    adaptiveIcon: {
      foregroundImage: './assets/adaptive-icon.png',
      backgroundColor: '#070D1C',
    },
  },
  ios: {
    bundleIdentifier: 'pl.brawldaily.app',
    supportsTablet: true,
  },
  updates: { enabled: false },
  runtimeVersion: '1.0.2',
};

export default config;
