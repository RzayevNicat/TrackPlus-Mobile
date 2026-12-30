/// <reference types="node" />
import * as fs from 'node:fs';
import * as path from 'node:path';

import type { ConfigContext, ExpoConfig } from 'expo/config';

type Plugin = NonNullable<ExpoConfig['plugins']>[number];
type Options = Record<string, Record<string, unknown> | undefined>;

const root = __dirname;
/** EAS build serverində profil adı avtomatik verilir; lokal işlətmədə boşdur */
const isProduction = process.env.EAS_BUILD_PROFILE === 'production';

const installed = (mod: string) => {
  try {
    require.resolve(`${mod}/package.json`, { paths: [root] });
    return true;
  } catch {
    return false;
  }
};

/**
 * app.json əsas konfiqurasiyadır; bura onu mühitə görə tamamlayır:
 *  - Production build-də HTTP (cleartext) trafik bağlıdır, dev/preview-da LAN API üçün açıqdır.
 *  - Production build üçün EXPO_PUBLIC_API_URL (https), real paket adı və google-services.json mütləqdir:
 *    yoxdursa build başlamadan xəta verir.
 *  - Android preview / production build üçün GOOGLE_MAPS_API_KEY mütləqdir (xəritə və ünvan axtarışı).
 *  - Firebase (push) plugin-ləri yalnız Google faylı mövcud olanda əlavə olunur.
 *    EAS-də fayllar `eas env` / secret file dəyişənləri ilə verilir: GOOGLE_SERVICES_JSON, GOOGLE_SERVICE_INFO_PLIST.
 */
export default ({ config }: ConfigContext): ExpoConfig => {
  const apiUrl = (process.env.EXPO_PUBLIC_API_URL ?? '').trim();
  const androidFile = process.env.GOOGLE_SERVICES_JSON ?? './google-services.json';
  const hasAndroid = !!process.env.GOOGLE_SERVICES_JSON || fs.existsSync(path.join(root, 'google-services.json'));
  const iosFile = process.env.GOOGLE_SERVICE_INFO_PLIST ?? './GoogleService-Info.plist';
  const hasIos = !!process.env.GOOGLE_SERVICE_INFO_PLIST || fs.existsSync(path.join(root, 'GoogleService-Info.plist'));

  // Preview-da http icazəlidir, amma ünvan mütləqdir: yoxdursa APK heç bir serverə qoşula bilməz
  if (process.env.EAS_BUILD_PROFILE === 'preview' && !/^https?:\/\//i.test(apiUrl)) {
    throw new Error('Preview build üçün EXPO_PUBLIC_API_URL təyin olunmalıdır (eas env:set preview ...), məs. http://192.168.x.x:5119');
  }

  // google-services.json .gitignore-dadır və EAS-ə getmir: dəyişən verilməsə push səssizcə sönülü qalardı
  if (process.env.EAS_BUILD_PROFILE === 'preview' && !hasAndroid && process.env.EAS_BUILD_PLATFORM !== 'ios') {
    throw new Error('Preview build üçün GOOGLE_SERVICES_JSON fayl dəyişəni lazımdır (eas env:set preview --type file ...), yoxsa push işləmir.');
  }

  if (isProduction) {
    if (!/^https:\/\//i.test(apiUrl)) {
      throw new Error('Production build üçün EXPO_PUBLIC_API_URL təyin olunmalı və https:// ilə başlamalıdır (eas env).');
    }
    const ids = [config.android?.package, config.ios?.bundleIdentifier];
    if (ids.some((id) => !id || id.includes('changeme'))) {
      throw new Error('app.json-da android.package və ios.bundleIdentifier real dəyərlə əvəz olunmalıdır (indi placeholder).');
    }
    if (!hasAndroid) {
      throw new Error('Production build üçün google-services.json (və ya GOOGLE_SERVICES_JSON dəyişəni) tapılmadı.');
    }
  }

  // Tək Google açarı: Android-də xəritə üçün native build-ə yazılır (iOS-da Apple Maps açarsız işləyir),
  // ünvan axtarışı (Places, Geocoding) isə onu JS-dən istifadə edir
  const mapsKey = (process.env.GOOGLE_MAPS_API_KEY ?? '').trim();
  if (!mapsKey && process.env.EAS_BUILD_PLATFORM !== 'ios') {
    if (isProduction || process.env.EAS_BUILD_PROFILE === 'preview') {
      throw new Error('Android build üçün GOOGLE_MAPS_API_KEY təyin olunmalıdır (eas env), yoxsa xəritə açılmır.');
    }
    console.warn('[config] GOOGLE_MAPS_API_KEY təyin olunmayıb: Android-də xəritə əvəzinə link göstəriləcək, ünvan axtarışı işləməyəcək');
  }

  const firebase = (hasAndroid || hasIos) && installed('@react-native-firebase/app');

  const plugins: Plugin[] = (config.plugins ?? []).map((p): Plugin => {
    if (Array.isArray(p) && p[0] === 'expo-build-properties') {
      const opts = (p[1] ?? {}) as Options;
      return [
        p[0],
        {
          ...opts,
          android: { ...(opts.android ?? {}), usesCleartextTraffic: !isProduction },
          // iOS-da React Native Firebase static framework tələb edir
          ...(firebase ? { ios: { ...(opts.ios ?? {}), useFrameworks: 'static' } } : {}),
        },
      ];
    }
    return p;
  });
  if (firebase) {
    plugins.push('@react-native-firebase/app');
    if (installed('@react-native-firebase/messaging')) plugins.push('@react-native-firebase/messaging');
    plugins.push('./plugins/withFcmDefaultChannel');
  }

  plugins.push('./plugins/withMonitoringTool');

  // Açarsız xəritə tətbiqi çökdürür, ona görə açar yoxdursa tətbiq xəritə əvəzinə link göstərir
  if (mapsKey) plugins.push(['react-native-maps', { androidGoogleMapsApiKey: mapsKey }]);

  return {
    ...config,
    android: { ...config.android, ...(hasAndroid ? { googleServicesFile: androidFile } : {}) },
    ios: { ...config.ios, ...(hasIos ? { googleServicesFile: iosFile } : {}) },
    plugins,
    // Profildə push vəziyyəti yalnız dev/preview build-də göstərilir
    extra: { ...config.extra, showPushStatus: !isProduction, hasGoogleMapsKey: !!mapsKey, googlePlacesKey: mapsKey },
  } as ExpoConfig;
};
