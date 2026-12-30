package com.trackplus.gpswatch

import android.Manifest
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.location.LocationManager
import android.os.Build
import android.os.Bundle
import android.util.Log
import androidx.core.content.ContextCompat
import expo.modules.interfaces.taskManager.TaskManagerInterface

/**
 * expo-location tətbiq ekranda deyilsə foreground service-i heç yoxlamadan rədd edir. Android isə istisna hallarda buna
 * icazə verir: batareya rejimi "Unrestricted"-dirsə və ya yüksək prioritetli FCM mesajı yenicə gəlibsə.
 * Burada expo-location-un öz servisi və öz tapşırığı işə salınır, ona görə dayandırma və tətbiq açılanda davam etmə
 * əvvəlki kimi expo-location-dadır.
 */
internal object TrackingServiceStarter {
  private const val TAG = "GpsWatch"
  // expo-location hazır AAR kimi qoşulur, ona görə siniflərə adı ilə müraciət olunur
  private const val SERVICE_CLASS = "expo.modules.location.services.LocationTaskService"
  private const val CONSUMER_CLASS = "expo.modules.location.taskConsumers.LocationTaskConsumer"
  private const val FOREGROUND_SERVICE = "foregroundService"

  /** @return false: servis başlamadı, tapşırıq da dəyişmədi */
  fun start(
    context: Context,
    taskManager: TaskManagerInterface,
    taskName: String,
    options: Map<String, Any>
  ): Boolean {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O || !canUseLocation(context)) return false
    val consumer = Class.forName(CONSUMER_CLASS)
    val notification = options[FOREGROUND_SERVICE] as? Map<*, *> ?: return false
    val intent = serviceIntent(context, taskManager.appScopeKey, taskName, notification)
    try {
      context.startForegroundService(intent)
    } catch (e: IllegalStateException) {
      // ForegroundServiceStartNotAllowedException: istisna yoxdur
      Log.w(TAG, "Tracking service is not allowed to start from the background", e)
      return false
    } catch (e: SecurityException) {
      Log.w(TAG, "Tracking service could not be started", e)
      return false
    }
    // Tapşırıq servisi özü başlatmır (tətbiq arxa fondadır), yalnız lokasiya yenilənməsini qurur
    taskManager.registerTask(taskName, consumer, options)
    return true
  }

  /** expo-location-un LocationTaskConsumer-dəki intent-i ilə eynidir: bildiriş kanalı da eyni qalır */
  private fun serviceIntent(context: Context, appScopeKey: String?, taskName: String, notification: Map<*, *>) =
    Intent().setClassName(context, SERVICE_CLASS).putExtras(
      Bundle().apply {
        putString("appId", appScopeKey)
        putString("taskName", taskName)
        putBoolean("killService", false)
        putBundle(
          "serviceOptions",
          Bundle().apply {
            putString("notificationTitle", notification["notificationTitle"] as? String)
            putString("notificationBody", notification["notificationBody"] as? String)
          }
        )
      }
    )

  /**
   * Servis başladıqdan sonra startForeground rədd edilsə Android tətbiqi bağlayır, ona görə şərtlər əvvəlcədən yoxlanır:
   * arxa fonda "location" servisi üçün "Həmişə icazə ver" və yanılı GPS lazımdır.
   */
  private fun canUseLocation(context: Context): Boolean {
    val foreground = isGranted(context, Manifest.permission.ACCESS_FINE_LOCATION) ||
      isGranted(context, Manifest.permission.ACCESS_COARSE_LOCATION)
    val background = Build.VERSION.SDK_INT < Build.VERSION_CODES.Q ||
      isGranted(context, Manifest.permission.ACCESS_BACKGROUND_LOCATION)
    val manager = context.getSystemService(Context.LOCATION_SERVICE) as? LocationManager
    val gpsOn = manager != null && (
      manager.isProviderEnabled(LocationManager.GPS_PROVIDER) ||
        manager.isProviderEnabled(LocationManager.NETWORK_PROVIDER)
      )
    return foreground && background && gpsOn
  }

  private fun isGranted(context: Context, permission: String): Boolean =
    ContextCompat.checkSelfPermission(context, permission) == PackageManager.PERMISSION_GRANTED
}
