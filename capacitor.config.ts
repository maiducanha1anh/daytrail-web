import type { CapacitorConfig } from '@capacitor/cli'

const config: CapacitorConfig = {
  appId: 'com.daytrail.app',
  appName: 'DayTrail',
  webDir: 'dist',
  // The API only trusts these exact app origins: https://localhost here and capacitor://localhost on iPhone.
  server: { androidScheme: 'https', hostname: 'localhost' },
  plugins: {
    LocalNotifications: { iconColor: '#234438', smallIcon: 'ic_notification' },
  },
}

export default config
