package com.argoe.nook.android

import android.Manifest
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.platform.LocalContext
import androidx.core.app.NotificationCompat
import androidx.core.content.ContextCompat
import androidx.work.*
import kotlinx.coroutines.CancellationException
import java.time.ZonedDateTime
import java.time.Duration
import java.util.concurrent.TimeUnit

private const val workName="nook-household-reminders"
private const val channel="nook-reminders"
fun cancelReminders(ctx:Context){
    ctx.getSharedPreferences("nook-native",Context.MODE_PRIVATE).edit().putBoolean("remindersEnabled",false).apply()
    WorkManager.getInstance(ctx).cancelUniqueWork(workName)
    (ctx.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager).cancel(10)
}
fun scheduleReminders(ctx:Context,hour:Int){
    val now=ZonedDateTime.now()
    var next=now.withHour(hour).withMinute(0).withSecond(0).withNano(0)
    if(!next.isAfter(now))next=next.plusDays(1)
    val work=PeriodicWorkRequestBuilder<ReminderWorker>(24,TimeUnit.HOURS)
        .setInitialDelay(Duration.between(now,next).toMillis(),TimeUnit.MILLISECONDS)
        .setConstraints(Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build()).build()
    WorkManager.getInstance(ctx).enqueueUniquePeriodicWork(workName,ExistingPeriodicWorkPolicy.CANCEL_AND_REENQUEUE,work)
}
class ReminderWorker(context:Context,params:WorkerParameters):CoroutineWorker(context,params){
    override suspend fun doWork():Result{
        val ctx=applicationContext
        val prefs=ctx.getSharedPreferences("nook-native",Context.MODE_PRIVATE)
        val server=prefs.getString("server","").orEmpty()
        if(server.isEmpty()||prefs.contains("pushId")||!prefs.getBoolean("remindersEnabled",false))return Result.success()
        if(Build.VERSION.SDK_INT>=33&&ContextCompat.checkSelfPermission(ctx,Manifest.permission.POST_NOTIFICATIONS)!=PackageManager.PERMISSION_GRANTED)return Result.success()
        if(prefs.getString("lastReminderDate","")==today())return Result.success()
        val api=NookApi(server);val lines=mutableListOf<String>()
        try{
            if(prefs.getBoolean("reminderMeals",true)){
                val meals=api.list("/api/meal-plan/week?start="+today()).filter{it.text("date")==today()}
                if(meals.isNotEmpty())lines.add(meals.size.toString()+" meals planned today")
            }
            if(prefs.getBoolean("reminderChores",true)){
                val chores=api.list("/api/chores").count{!it.optBoolean("isCompleted")&&it.text("dueDate").let{d->d.isNotEmpty()&&d<=today()}}
                if(chores>0)lines.add(chores.toString()+" chores due")
            }
            if(prefs.getBoolean("reminderPantry",true)){
                val pantry=api.get("/api/pantry");val low=pantry.optInt("lowStockCount");val expiry=pantry.optInt("expiringSoonCount")
                if(low>0||expiry>0)lines.add(low.toString()+" low stock · "+expiry+" expiring")
            }
            if(prefs.getBoolean("reminderEvents",true)){
                val events=api.list("/api/calendar/upcoming").count{it.text("start").startsWith(today())}
                if(events>0)lines.add(events.toString()+" events today")
            }
            if(prefs.getString("server","")!=server||!prefs.getBoolean("remindersEnabled",false))return Result.success()
            if(lines.isNotEmpty()){
                val manager=ctx.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
                manager.createNotificationChannel(NotificationChannel(channel,"Household reminders",NotificationManager.IMPORTANCE_DEFAULT))
                val intent=PendingIntent.getActivity(ctx,0,Intent(ctx,MainActivity::class.java),PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
                manager.notify(10,NotificationCompat.Builder(ctx,channel).setSmallIcon(R.drawable.ic_nook_notification).setContentTitle("Your Nook reminders")
                    .setContentText(lines.joinToString(" · ")).setStyle(NotificationCompat.BigTextStyle().bigText(lines.joinToString("\n"))).setContentIntent(intent).setAutoCancel(true).build())
            }
            prefs.edit().putString("lastReminderDate",today()).apply()
            return Result.success()
        }catch(c:CancellationException){throw c}catch(e:Exception){return Result.retry()}
    }
}
@Composable fun ReminderScreen(){
    val ctx=LocalContext.current
    val prefs=LocalSession.current.preferences
    var enabled by remember{mutableStateOf(prefs.getBoolean("remindersEnabled",false))}
    var remote by remember{mutableStateOf(prefs.contains("pushId"))}
    var hour by remember{mutableStateOf(prefs.getInt("reminderHour",8).toString())}
    var meals by remember{mutableStateOf(prefs.getBoolean("reminderMeals",true))}
    var chores by remember{mutableStateOf(prefs.getBoolean("reminderChores",true))}
    var events by remember{mutableStateOf(prefs.getBoolean("reminderEvents",true))}
    var pantry by remember{mutableStateOf(prefs.getBoolean("reminderPantry",true))}
    var status by remember{mutableStateOf("")}
    val permission=rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()){granted->status=if(granted)"Permission granted. Save preferences to schedule reminders." else "Notifications not permitted."}
    Page{
        Section("Daily household reminders"){
            Toggle("Enable local reminders",enabled,{enabled=it},enabled=!remote)
            Choice("Approximate reminder hour",hour,(0..23).map{it.toString()}){hour=it}
            Toggle("Meals",meals,{meals=it});Toggle("Chores",chores,{chores=it});Toggle("Events",events,{events=it});Toggle("Pantry",pantry,{pantry=it})
            Action("Save local preferences",!remote){
                if(enabled&&Build.VERSION.SDK_INT>=33&&ContextCompat.checkSelfPermission(ctx,Manifest.permission.POST_NOTIFICATIONS)!=PackageManager.PERMISSION_GRANTED){permission.launch(Manifest.permission.POST_NOTIFICATIONS)}
                else{
                    prefs.edit().putBoolean("remindersEnabled",enabled).putInt("reminderHour",hour.toInt()).putBoolean("reminderMeals",meals).putBoolean("reminderChores",chores).putBoolean("reminderEvents",events).putBoolean("reminderPantry",pantry).apply()
                    if(enabled)scheduleReminders(ctx,hour.toInt())else cancelReminders(ctx)
                    status=if(enabled)"Daily reminders scheduled." else "Reminders disabled."
                }
            }
            if(status.isNotEmpty())Text(status)
            Text("Local reminders check your private server daily. They can be delayed by battery restrictions or VPN availability. Server push uses the settings above, with the reminder hour in Malta time.",style=MaterialTheme.typography.bodySmall)
        }
        Section("Server push (Firebase)"){
            Text(if(remote)"Registered on this device" else if(NativePush.available(ctx))"Not registered" else "Firebase not configured in this build")
            Text("Google transports a generic alert, not recipe names or other household content. The server sends due reminders even if the app is closed. Opening details still needs access to Nook.",style=MaterialTheme.typography.bodySmall)
            Action(if(remote)"Update push preferences" else "Enable server push",NativePush.available(ctx)){
                if(Build.VERSION.SDK_INT>=33&&ContextCompat.checkSelfPermission(ctx,Manifest.permission.POST_NOTIFICATIONS)!=PackageManager.PERMISSION_GRANTED){
                    permission.launch(Manifest.permission.POST_NOTIFICATIONS)
                }else{
                    val settings=obj("mealsEnabled" to meals,"choresEnabled" to chores,"eventsEnabled" to events,"pantryEnabled" to pantry,"reminderHour" to hour.toInt())
                    NativePush.enable(ctx,settings)
                    remote=true;enabled=false;status="Server push preferences saved."
                }
            }
            if(remote){
                Action("Send test notification"){NativePush.test(ctx);status="Test accepted by the server."}
                Action("Disable server push"){NativePush.disable(ctx);remote=false;status="Server push disabled."}
            }else if(NativePush.available(ctx)){
                Action("Reset Firebase token"){NativePush.resetUnregisteredToken(ctx);status="Token reset. Enable server push again."}
            }
        }
    }
}
