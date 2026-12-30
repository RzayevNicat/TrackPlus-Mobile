/* eslint-disable @typescript-eslint/no-require-imports */
// Giriş faylı: arxa fon işləri expo-router `_layout`-dan ƏVVƏL qeydə alınmalıdır.
// Tətbiq bağlı ikən push və ya arxa fon lokasiya tapşırığı Android-də JS-i ekransız (headless) işə salır
// və `_layout`-u yükləmir.
const { registerBackgroundHandler } = require('./src/push/push');

require('./src/tracking/trackingTask');
registerBackgroundHandler();

require('expo-router/entry');
