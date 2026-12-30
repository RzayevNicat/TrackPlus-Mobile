const { AndroidConfig, withAndroidManifest } = require('expo/config-plugins');

/**
 * FCM bildirişləri üçün standart Android kanalı (kanal özü tətbiqdə `ensureNotificationChannel` ilə yaradılır).
 * Bu olmasa Firebase sönük "Miscellaneous" kanalından istifadə edir.
 */
module.exports = (config, { channelId = 'default' } = {}) =>
  withAndroidManifest(config, (c) => {
    const manifest = c.modResults.manifest;
    manifest.$['xmlns:tools'] = manifest.$['xmlns:tools'] ?? 'http://schemas.android.com/tools';
    const app = AndroidConfig.Manifest.getMainApplicationOrThrow(c.modResults);
    app['meta-data'] = app['meta-data'] ?? [];
    const name = 'com.google.firebase.messaging.default_notification_channel_id';
    const existing = app['meta-data'].find((m) => m.$['android:name'] === name);
    if (existing) {
      existing.$['android:value'] = channelId;
      existing.$['tools:replace'] = 'android:value';
    } else {
      app['meta-data'].push({
        $: { 'android:name': name, 'android:value': channelId, 'tools:replace': 'android:value' },
      });
    }
    return c;
  });
