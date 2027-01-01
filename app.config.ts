import type { ExpoConfig } from 'expo/config';

// Metro needs the network during development. Every other build must not have it.
const development = process.env.APP_VARIANT === 'development';

const config: ExpoConfig = {
  name: 'Fit Entry',
  slug: 'fit-entry',
  version: process.env.APP_VERSION ?? '0.1.0',
  orientation: 'portrait',
  icon: './assets/icon.png',
  userInterfaceStyle: 'automatic',
  backgroundColor: '#17181c',
  ios: {
    bundleIdentifier: 'com.danijelst.fitentry',
    buildNumber: process.env.APP_VERSION_CODE ?? '1',
    supportsTablet: true,
    // The app encrypts only the user's own data, which needs no export papers.
    config: { usesNonExemptEncryption: false },
    infoPlist: {
      CFBundleDevelopmentRegion: 'de',
      // The Files app shows the automatic backups. The database lies elsewhere.
      UIFileSharingEnabled: true,
      LSSupportsOpeningDocumentsInPlace: true,
    },
  },
  android: {
    package: 'com.danijelst.fitentry',
    versionCode: Number(process.env.APP_VERSION_CODE ?? 1),
    adaptiveIcon: { backgroundColor: '#c4122f', foregroundImage: './assets/icon-foreground.png', monochromeImage: './assets/icon-monochrome.png' },
    permissions: [
      'android.permission.USE_EXACT_ALARM',
      'android.permission.health.READ_STEPS',
      'android.permission.health.READ_WEIGHT',
      'android.permission.health.READ_EXERCISE',
      'android.permission.health.READ_BODY_FAT',
      'android.permission.health.READ_LEAN_BODY_MASS',
      'android.permission.health.READ_BODY_WATER_MASS',
      'android.permission.health.READ_BONE_MASS',
      'android.permission.health.READ_BASAL_METABOLIC_RATE',
      'android.permission.health.READ_HEART_RATE',
      'android.permission.health.READ_HEALTH_DATA_HISTORY',
    ],
    blockedPermissions: [
      ...(development ? [] : ['android.permission.INTERNET', 'android.permission.ACCESS_NETWORK_STATE', 'android.permission.SYSTEM_ALERT_WINDOW']),
      'android.permission.READ_EXTERNAL_STORAGE',
      'android.permission.WRITE_EXTERNAL_STORAGE',
      'android.permission.READ_MEDIA_IMAGES',
      'com.google.android.c2dm.permission.RECEIVE',
    ],
  },
  web: { bundler: 'metro' },
  plugins: [
    ['expo-sqlite', { useSQLCipher: true }],
    ['expo-secure-store', { configureAndroidBackup: false, faceIDPermission: 'Fit Entry entsperrt damit deine Trainings.' }],
    ['expo-local-authentication', { faceIDPermission: 'Fit Entry entsperrt damit deine Trainings.' }],
    ['expo-notifications', { icon: './assets/icon-notification.png', color: '#c4122f', enableRemoteNotifications: false }],
    ['expo-splash-screen', { image: './assets/icon-foreground.png', imageWidth: 200, backgroundColor: '#17181c' }],
    'expo-font',
    'expo-sharing',
    'react-native-quick-crypto',
    'react-native-health-connect',
    ['@kingstinct/react-native-healthkit', {
      NSHealthShareUsageDescription: 'Fit Entry zeigt deine Schritte, dein Gewicht und deinen Puls neben deinen Trainings. Die App speichert diese Werte nicht.',
      NSHealthUpdateUsageDescription: false, background: false,
    }],
    ['expo-build-properties', { android: { minSdkVersion: 26, buildArchs: ['arm64-v8a', 'x86_64'], enableMinifyInReleaseBuilds: false } }],
    './plugins/withPrivateData',
    './plugins/withReleaseSigning',
    './plugins/withSqlcipherOpenSSL',
  ],
};

export default config;
