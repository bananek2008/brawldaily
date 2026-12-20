import type { ExpoConfig } from 'expo/config';

const config: ExpoConfig = {
  name: 'BrawlDaily',
  slug: 'brawldaily-mobile',
  version: '1.0.0',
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
    versionCode: Number(process.env.ANDROID_VERSION_CODE ?? 1),
    adaptiveIcon: {
      foregroundImage: './assets/adaptive-icon.png',
      backgroundColor: '#070D1C',
    },
    edgeToEdgeEnabled: true,
  },
  ios: {
    bundleIdentifier: 'pl.brawldaily.app',
    supportsTablet: true,
  },
  updates: { enabled: false },
  runtimeVersion: '1.0.0',
};

export default config;