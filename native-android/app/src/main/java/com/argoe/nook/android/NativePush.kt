package com.argoe.nook.android

import android.Manifest
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import android.webkit.CookieManager
import androidx.core.app.NotificationCompat
import androidx.core.content.ContextCompat
import androidx.work.*
import com.google.firebase.FirebaseApp
import com.google.firebase.messaging.FirebaseMessaging
import com.google.firebase.messaging.FirebaseMessagingService
import com.google.firebase.messaging.RemoteMessage
import com.google.android.gms.tasks.Task
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.suspendCancellableCoroutine
import org.json.JSONObject
import kotlin.coroutines.resume
import kotlin.coroutines.resumeWithException

private suspend fun <T> Task<T>.awaitNook():T=suspendCancellableCoroutine { continuation ->
    addOnCompleteListener { result ->
        if(result.isCanceled) continuation.cancel()
        else if(result.isSuccessful) continuation.resume(result.result)
        else continuation.resumeWithException(result.exception ?: IllegalStateException("Firebase request failed"))
    }
}
internal fun pushDestination(route:String?,key:String):String=when(route){
    "/pantry"->if(key.startsWith("pantry:"))"Pantry" else "Reminders"
    "/plans"->when{key.startsWith("event:")->"Calendar";key.startsWith("meal:")->"Weekly plan";else->"Reminders"}
    "/us"->if(key.startsWith("chore:"))"Chores" else "Reminders"
    else->"Reminders"
}
/** Picks only Nook's sign-in cookie out of what the shared WebView holds for the server. */
internal fun sessionCookie(cookies:String?):String?=cookies?.split(";")?.map{it.trim()}?.firstOrNull{it.startsWith("nook-session=")&&it.length>13}
object NativePush {
    private const val refreshWork="nook-fcm-refresh"
    private fun prefs(ctx:Context)=ctx.getSharedPreferences("nook-native",Context.MODE_PRIVATE)
    fun available(ctx:Context)=FirebaseApp.getApps(ctx).any{it.name=="[DEFAULT]"}
    private fun client(ctx:Context):NookApi=NookApi(prefs(ctx).getString("server","").orEmpty())
    private fun credentials(ctx:Context):Pair<String,String>? {
        val p=prefs(ctx)
        val id=p.getString("pushId",null)?:return null
        val secret=p.getString("pushSecret",null)?:return null
        if(p.getString("pushOrigin",null)!=p.getString("server",null))return null
        return id to secret
    }
    // People sign in on the web screens; reminders belong to that same signed-in device.
    private fun session(api:NookApi)=runCatching{sessionCookie(CookieManager.getInstance().getCookie(api.origin.toString()))}.getOrNull()
    private suspend fun link(api:NookApi,creds:Pair<String,String>){
        val cookie=session(api)?:return
        api.request("/api/push/subscriptions/"+creds.first,pushToken=creds.second,sessionCookie=cookie)
    }
    private fun forget(ctx:Context)=prefs(ctx).edit().remove("pushId").remove("pushSecret").remove("pushOrigin").commit()
    suspend fun enable(ctx:Context,settings:JSONObject){
        check(available(ctx)){"Firebase is not configured in this build."}
        val p=prefs(ctx)
        val api=client(ctx)
        val origin=p.getString("server",null)
        val firebase=FirebaseMessaging.getInstance()
        val token=firebase.token.awaitNook()
        var existing=credentials(ctx)
        if(existing!=null){
            try{
                api.request("/api/push/native/android/"+existing.first+"/token","PUT",obj("token" to token),pushToken=existing.second)
                api.request("/api/push/subscriptions/"+existing.first,"PUT",settings,pushToken=existing.second)
                link(api,existing)
            }catch(e:ApiFailure){
                if(e.status!=404)throw e
                forget(ctx)
                existing=null
            }
        }
        if(existing==null){
            val result=JSONObject(api.request("/api/push/native/android","POST",obj("token" to token,"preferences" to settings),sessionCookie=session(api)))
            check(p.getString("server",null)==origin){"Server changed during registration."}
            p.edit().putString("pushId",result.getString("id")).putString("pushSecret",result.getString("token")).putString("pushOrigin",origin).commit()
        }
        firebase.isAutoInitEnabled=true
        cancelReminders(ctx)
        p.edit().putInt("reminderHour",settings.getInt("reminderHour"))
            .putBoolean("reminderMeals",settings.getBoolean("mealsEnabled")).putBoolean("reminderChores",settings.getBoolean("choresEnabled"))
            .putBoolean("reminderEvents",settings.getBoolean("eventsEnabled")).putBoolean("reminderPantry",settings.getBoolean("pantryEnabled")).apply()
        scheduleRefresh(ctx)
    }
    suspend fun disable(ctx:Context){
        val creds=credentials(ctx)
        if(creds!=null){
            try{client(ctx).request("/api/push/subscriptions/"+creds.first,"DELETE",pushToken=creds.second)}
            catch(e:ApiFailure){if(e.status!=404)throw e}
        }
        forget(ctx)
        WorkManager.getInstance(ctx).cancelUniqueWork(refreshWork)
        val manager=ctx.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        manager.activeNotifications.filter{it.notification.channelId=="nook-server-push"}.forEach{manager.cancel(it.id)}
        if(available(ctx)){
            val firebase=FirebaseMessaging.getInstance()
            firebase.isAutoInitEnabled=false
            try{firebase.deleteToken().awaitNook()}catch(c:CancellationException){throw c}catch(_:Exception){}
        }
    }
    suspend fun resetUnregisteredToken(ctx:Context){
        check(credentials(ctx)==null){"Disable server push first."}
        check(available(ctx)){"Firebase is not configured in this build."}
        val firebase=FirebaseMessaging.getInstance()
        firebase.isAutoInitEnabled=false
        firebase.deleteToken().awaitNook()
    }
    suspend fun test(ctx:Context){
        val creds=credentials(ctx)?:error("Enable push first.")
        client(ctx).request("/api/push/subscriptions/"+creds.first+"/test","POST",pushToken=creds.second)
    }
    fun scheduleRefresh(ctx:Context){
        if(credentials(ctx)==null)return
        val work=OneTimeWorkRequestBuilder<PushTokenWorker>().setConstraints(Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build()).build()
        WorkManager.getInstance(ctx).enqueueUniqueWork(refreshWork,ExistingWorkPolicy.REPLACE,work)
    }
    suspend fun refresh(ctx:Context){
        val creds=credentials(ctx)?:return
        if(!available(ctx))return
        val token=FirebaseMessaging.getInstance().token.awaitNook()
        if(credentials(ctx)!=creds)return
        val api=client(ctx)
        try{
            api.request("/api/push/native/android/"+creds.first+"/token","PUT",obj("token" to token),pushToken=creds.second)
            // Also connects phones that were registered before the household had members.
            link(api,creds)
        }catch(e:ApiFailure){
            // This device was signed out or its member removed: show reminders as off.
            if(e.status==404&&credentials(ctx)==creds)forget(ctx)
            throw e
        }
    }
    fun receive(ctx:Context,data:Map<String,String>){
        val creds=credentials(ctx)?:return
        if(!creds.first.equals(data["subscriptionId"],ignoreCase=true))return
        if(Build.VERSION.SDK_INT>=33&&ContextCompat.checkSelfPermission(ctx,Manifest.permission.POST_NOTIFICATIONS)!=PackageManager.PERMISSION_GRANTED)return
        val key=data["key"]?:return
        val route=pushDestination(data["route"],key)
        val id=key.hashCode()
        val manager=ctx.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        val channel="nook-server-push"
        manager.createNotificationChannel(NotificationChannel(channel,"Nook server reminders",NotificationManager.IMPORTANCE_DEFAULT))
        val intent=Intent(ctx,MainActivity::class.java).putExtra("nookPushRoute",route).addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP or Intent.FLAG_ACTIVITY_SINGLE_TOP)
        val pending=PendingIntent.getActivity(ctx,id,intent,PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
        manager.notify(id,NotificationCompat.Builder(ctx,channel).setSmallIcon(R.drawable.ic_nook_notification)
            .setContentTitle("Nook · "+route).setContentText("You have a household reminder. Tap to view it.")
            .setVisibility(NotificationCompat.VISIBILITY_PRIVATE).setContentIntent(pending).setAutoCancel(true).build())
    }
}
class NookMessagingService:FirebaseMessagingService(){
    override fun onNewToken(token:String){NativePush.scheduleRefresh(applicationContext)}
    override fun onMessageReceived(message:RemoteMessage){NativePush.receive(applicationContext,message.data)}
}
class PushTokenWorker(context:Context,params:WorkerParameters):CoroutineWorker(context,params){
    override suspend fun doWork():Result=try{NativePush.refresh(applicationContext);Result.success()}
    catch(c:CancellationException){throw c}
    catch(e:ApiFailure){if(e.status==404||e.status==409)Result.failure() else Result.retry()}
    catch(_:Exception){Result.retry()}
}
