import type { CapacitorConfig } from '@capacitor/cli'

const config: CapacitorConfig = {
  appId: 'pl.brawldaily.app',
  appName: 'BrawlDaily',
  webDir: 'public',
  server: {
    // The existing Next.js application is server-rendered and uses PostgreSQL/API routes.
    // Keep the Android shell connected to the same production deployment; do not export
    // or duplicate the web application as a static bundle.
    url: 'https://brawldaily-pl.vercel.app',
    cleartext: false,
    allowNavigation: ['brawldaily-pl.vercel.app'],
  },
  android: {
    allowMixedContent: false,
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 0,
      backgroundColor: '#070d1c',
      showSpinner: false,
    },
    StatusBar: {
      backgroundColor: '#070d1c',
      style: 'DARK',
    },
  },
}

export default config
