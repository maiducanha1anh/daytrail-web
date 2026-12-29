import type { CapacitorConfig } from '@capacitor/cli'

const config: CapacitorConfig = {
  appId: 'com.daytrail.app',
  appName: 'DayTrail',
  webDir: 'dist',
  // The API only trusts this exact app origin (https://localhost).
  server: { androidScheme: 'https', hostname: 'localhost' },
  plugins: {
    LocalNotifications: { iconColor: '#234438', smallIcon: 'ic_notification' },
  },
}

export default config
