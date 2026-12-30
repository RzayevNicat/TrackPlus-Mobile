package com.trackplus.gpswatch

import android.annotation.SuppressLint
import android.content.ActivityNotFoundException
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.PowerManager
import android.provider.Settings
import expo.modules.interfaces.taskManager.TaskManagerInterface
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/**
 * GPS vəziyyətini və göndəriş intervalını izləyən expo-task-manager tapşırığını başladır / dayandırır.
 * Arxa fonda işləməyə mane olan batareya məhdudiyyətini də yoxlayır (src/permissions/battery.ts).
 */
class GpsWatchModule : Module() {
  private val taskManager: TaskManagerInterface
    get() = appContext.legacyModule<TaskManagerInterface>()
      ?: throw IllegalStateException("expo-task-manager tapılmadı")

  override fun definition() = ModuleDefinition {
    Name("GpsWatch")

    /** Tapşırığı başladır; artıq işləyirsə yalnız növbəti yoxlama vaxtını dəyişir. */
    AsyncFunction("startAsync") { taskName: String, intervalMs: Double, nextAtMs: Double ->
      taskManager.registerTask(
        taskName,
        GpsWatchTaskConsumer::class.java,
        mapOf<String, Any>(
          GpsWatchTaskConsumer.INTERVAL_MS to intervalMs,
          GpsWatchTaskConsumer.NEXT_AT_MS to nextAtMs
        )
      )
    }

    AsyncFunction("stopAsync") { taskName: String ->
      if (taskManager.taskHasConsumerOfClass(taskName, GpsWatchTaskConsumer::class.java)) {
        taskManager.unregisterTask(taskName, GpsWatchTaskConsumer::class.java)
      }
    }

    /** Arxa fonda daimi izləmə bildirişini və lokasiya yenilənməsini başladır (bax: TrackingServiceStarter) */
    AsyncFunction("startTrackingServiceAsync") { taskName: String, options: Map<String, Any> ->
      TrackingServiceStarter.start(requireContext(), taskManager, taskName, options)
    }

    /** true: tətbiqin batareya rejimi "Unrestricted"-dir */
    AsyncFunction("isBatteryUnrestrictedAsync") {
      val context = requireContext()
      val power = context.getSystemService(Context.POWER_SERVICE) as PowerManager
      power.isIgnoringBatteryOptimizations(context.packageName)
    }

    /** Sistemin icazə pəncərəsini açır; telefonda belə pəncərə yoxdursa tətbiqin ayarlar səhifəsini. */
    AsyncFunction("requestBatteryUnrestrictedAsync") {
      val packageUri = Uri.parse("package:${requireContext().packageName}")
      try {
        openRequest(packageUri)
      } catch (e: ActivityNotFoundException) {
        openAppDetails(packageUri)
      } catch (e: SecurityException) {
        openAppDetails(packageUri)
      }
    }
  }

  private fun requireContext(): Context =
    appContext.reactContext ?: throw IllegalStateException("React context tapılmadı")

  // Tətbiqin əsas işi arxa fonda lokasiya göndərməkdir, Doze bunu dayandırır
  @SuppressLint("BatteryLife")
  private fun openRequest(packageUri: Uri) =
    appContext.throwingActivity.startActivity(
      Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS, packageUri)
    )

  private fun openAppDetails(packageUri: Uri) =
    appContext.throwingActivity.startActivity(
      Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, packageUri)
    )
}
