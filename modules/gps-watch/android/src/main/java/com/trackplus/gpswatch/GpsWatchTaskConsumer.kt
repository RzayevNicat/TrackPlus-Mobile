package com.trackplus.gpswatch

import android.app.AlarmManager
import android.app.PendingIntent
import android.app.job.JobParameters
import android.app.job.JobService
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.location.LocationManager
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.os.PersistableBundle
import android.os.SystemClock
import android.util.Log
import androidx.core.content.ContextCompat
import expo.modules.interfaces.taskManager.TaskConsumer
import expo.modules.interfaces.taskManager.TaskInterface
import expo.modules.interfaces.taskManager.TaskManagerUtilsInterface

/**
 * expo-location GPS sönülü olanda JS-i heç vaxt oyatmır (yeni nöqtə yoxdur), JS taymeri isə arxa fonda dayanır.
 * Bu tapşırıq JS-i iki halda işə salır: GPS söndürüləndə / yandırılanda və növbəti göndəriş vaxtı çatanda.
 * Nəyin göndəriləcəyinə JS qərar verir (src/tracking/check.ts).
 */
class GpsWatchTaskConsumer(
  context: Context,
  taskManagerUtils: TaskManagerUtilsInterface?
) : TaskConsumer(context, taskManagerUtils) {
  private var task: TaskInterface? = null
  private var pendingIntent: PendingIntent? = null
  private var receiver: BroadcastReceiver? = null
  private var gpsOn = true
  private val handler = Handler(Looper.getMainLooper())

  /** Dəqiq vaxtda işləyir (proses yaşayanda); dinləyicili dəqiq alarm üçün ayrıca icazə tələb olunmur */
  private val exactAlarm = AlarmManager.OnAlarmListener { onIntervalElapsed() }

  override fun taskType(): String = "gpsWatch"

  @Synchronized
  override fun didRegister(registeredTask: TaskInterface) {
    task = registeredTask
    pendingIntent = taskManagerUtils.createTaskIntent(context, registeredTask)
    gpsOn = isGpsOn()
    registerReceiver()
    schedule(delayFromOptions())
  }

  @Synchronized
  override fun setOptions(options: Map<String, Any>) {
    schedule(delayFromOptions())
  }

  @Synchronized
  override fun didUnregister() {
    alarmManager()?.let { alarms ->
      alarms.cancel(exactAlarm)
      pendingIntent?.let { alarms.cancel(it) }
    }
    pendingIntent?.cancel()
    receiver?.let {
      try {
        context?.unregisterReceiver(it)
      } catch (e: IllegalArgumentException) {
        Log.w(TAG, "Receiver was not registered", e)
      }
    }
    receiver = null
    pendingIntent = null
    task = null
  }

  /** Ehtiyat alarm: telefon yuxu rejimində olanda və ya proses bağlananda da çatdırılır */
  override fun didReceiveBroadcast(intent: Intent) = onIntervalElapsed()

  override fun didExecuteJob(jobService: JobService, params: JobParameters): Boolean {
    val current = task ?: return false
    current.execute(Bundle(), null) { jobService.jobFinished(params, false) }
    return true
  }

  @Synchronized
  private fun onIntervalElapsed() {
    if (task == null) return
    // JS cavab verməsə belə zəncir qırılmır; JS uğurla işləyəndə dəqiq vaxtı özü yazır
    schedule(intervalMs())
    runJs()
  }

  private fun runJs() {
    val current = task ?: return
    val appContext = context?.applicationContext ?: return
    taskManagerUtils.scheduleJob(appContext, current, listOf(PersistableBundle()))
  }

  private fun registerReceiver() {
    val appContext = context ?: return
    if (receiver != null) return
    val created = object : BroadcastReceiver() {
      override fun onReceive(context: Context, intent: Intent) = onProvidersChanged()
    }
    ContextCompat.registerReceiver(
      appContext,
      created,
      IntentFilter(LocationManager.PROVIDERS_CHANGED_ACTION),
      ContextCompat.RECEIVER_NOT_EXPORTED
    )
    receiver = created
  }

  @Synchronized
  private fun onProvidersChanged() {
    // Bir söndürmə üçün bir neçə broadcast gəlir (gps, network): yalnız ümumi vəziyyət dəyişəndə işləyir
    val now = isGpsOn()
    if (now == gpsOn) return
    gpsOn = now
    runJs()
  }

  /** Location.hasServicesEnabledAsync ilə eyni qayda */
  private fun isGpsOn(): Boolean {
    val manager = context?.getSystemService(Context.LOCATION_SERVICE) as? LocationManager ?: return false
    return manager.isProviderEnabled(LocationManager.GPS_PROVIDER) ||
      manager.isProviderEnabled(LocationManager.NETWORK_PROVIDER)
  }

  private fun alarmManager() = context?.getSystemService(Context.ALARM_SERVICE) as? AlarmManager

  private fun option(key: String): Long? = (task?.options?.get(key) as? Number)?.toLong()

  private fun intervalMs(): Long = maxOf(option(INTERVAL_MS) ?: DEFAULT_INTERVAL_MS, MIN_DELAY_MS)

  private fun delayFromOptions(): Long {
    val interval = intervalMs()
    val nextAt = option(NEXT_AT_MS) ?: return interval
    // Telefonun saatı dəyişdirilsə belə gözləmə bir intervaldan (və kiçik ehtiyatdan) çox olmur
    return (nextAt - System.currentTimeMillis()).coerceIn(MIN_DELAY_MS, interval + MAX_GRACE_MS)
  }

  private fun schedule(delayMs: Long) {
    val alarms = alarmManager() ?: return
    val at = SystemClock.elapsedRealtime() + delayMs
    try {
      pendingIntent?.let { alarms.setAndAllowWhileIdle(AlarmManager.ELAPSED_REALTIME_WAKEUP, at, it) }
      alarms.setExact(AlarmManager.ELAPSED_REALTIME_WAKEUP, at, TAG, exactAlarm, handler)
    } catch (e: RuntimeException) {
      Log.w(TAG, "Could not schedule the next check", e)
    }
  }

  companion object {
    const val INTERVAL_MS = "intervalMs"
    const val NEXT_AT_MS = "nextAtMs"
    private const val TAG = "GpsWatch"
    private const val DEFAULT_INTERVAL_MS = 15 * 60_000L
    private const val MIN_DELAY_MS = 1_000L
    private const val MAX_GRACE_MS = 30_000L
  }
}
