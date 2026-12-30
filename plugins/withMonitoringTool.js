const { AndroidConfig, withAndroidManifest } = require('expo/config-plugins');

/**
 * Google Play monitorinq tətbiqindən manifestdə bu bəyannaməni tələb edir (işçi izləmə: enterprise_management).
 * https://support.google.com/googleplay/android-developer/answer/12955211
 */
module.exports = (config) =>
  withAndroidManifest(config, (c) => {
    const app = AndroidConfig.Manifest.getMainApplicationOrThrow(c.modResults);
    AndroidConfig.Manifest.addMetaDataItemToMainApplication(app, 'isMonitoringTool', 'enterprise_management');
    return c;
  });
