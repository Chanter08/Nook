package com.argoe.nook.android

import android.annotation.SuppressLint
import android.content.Intent
import android.content.SharedPreferences
import android.graphics.Bitmap
import android.net.Uri
import android.os.Build
import android.view.View
import android.webkit.*
import androidx.activity.compose.BackHandler
import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import androidx.compose.ui.viewinterop.AndroidView
import okhttp3.HttpUrl.Companion.toHttpUrlOrNull

internal fun isNookOrigin(origin:String,target:String?):Boolean {
    val a=origin.toHttpUrlOrNull()?:return false
    val b=target?.toHttpUrlOrNull()?:return false
    return a.isHttps&&b.isHttps&&a.host==b.host&&a.port==b.port&&b.username.isEmpty()&&b.password.isEmpty()
}
internal fun sharedDestination(route:String?):String=when(route){
    "Weekly plan","Calendar"->"/plans"
    "Chores"->"/us"
    "Pantry"->"/pantry"
    else->"/"
}
private const val settingsPath="/__nook_android_settings"
private fun webTarget(origin:String,path:String)=origin.trimEnd('/')+path

// The original React component remains untouched on the server. In Android only,
// substitute its browser-only Web Push controls with an entry to native FCM settings.
// No JS interface or credentials are exposed to page scripts.
private val settingsEntryScript="""
(function(){
  if(window.__nookAndroidSettingsEntry)return;
  window.__nookAndroidSettingsEntry=true;
  const refresh=()=>{
    if(location.pathname!=="/us")return;
    const heading=Array.from(document.querySelectorAll("main section h2")).find(h=>h.textContent.trim()==="Notifications");
    const section=heading&&heading.closest("section");
    if(!section)return;
    const header=heading.parentElement;
    for(const node of Array.from(section.children)){
      if(node!==header&&node.id!=="nook-android-settings-link"&&!node.hidden)node.hidden=true;
    }
    if(!section.querySelector("#nook-android-settings-link")){
      const a=document.createElement("a");
      a.id="nook-android-settings-link";
      a.href="/__nook_android_settings";
      a.className="mt-4 inline-block rounded-full bg-emerald-900 px-4 py-2 text-sm text-white dark:bg-emerald-700";
      a.textContent="Android notification settings";
      section.appendChild(a);
    }
  };
  new MutationObserver(refresh).observe(document.documentElement,{childList:true,subtree:true});
  refresh();
})();
""".trimIndent()

@SuppressLint("SetJavaScriptEnabled")
private fun makeWebView(activity:MainActivity,origin:String,onSettings:()->Unit,onLoading:(Boolean)->Unit,onError:(String?)->Unit):WebView {
    return WebView(activity).apply{
        settings.javaScriptEnabled=true
        settings.domStorageEnabled=true
        settings.allowFileAccess=false
        settings.allowContentAccess=true
        settings.mixedContentMode=WebSettings.MIXED_CONTENT_NEVER_ALLOW
        settings.setSupportMultipleWindows(false)
        settings.javaScriptCanOpenWindowsAutomatically=false
        settings.useWideViewPort=true
        settings.loadWithOverviewMode=false
        settings.safeBrowsingEnabled=true
        CookieManager.getInstance().setAcceptThirdPartyCookies(this,false)
        webViewClient=object:WebViewClient(){
            override fun shouldOverrideUrlLoading(view:WebView,request:WebResourceRequest):Boolean{
                val target=request.url.toString()
                if(!request.isForMainFrame)return !isNookOrigin(origin,target)
                if(isNookOrigin(origin,target)){
                    if(request.url.path==settingsPath){
                        if(request.hasGesture()&&isNookOrigin(origin,view.url))onSettings()
                        return true
                    }
                    return false
                }
                if(request.hasGesture()&&request.url.scheme=="https"){
                    runCatching{activity.startActivity(Intent(Intent.ACTION_VIEW,request.url))}
                }
                return true
            }
            override fun onPageStarted(view:WebView,url:String?,favicon:Bitmap?){
                if(!isNookOrigin(origin,url)){view.stopLoading();onError("Blocked a navigation outside your Nook server.");onLoading(false);return}
                onError(null);onLoading(true)
            }
            override fun onPageFinished(view:WebView,url:String?){
                onLoading(false)
                if(isNookOrigin(origin,url))view.evaluateJavascript(settingsEntryScript,null)
            }
            override fun doUpdateVisitedHistory(view:WebView,url:String?,isReload:Boolean){
                if(isNookOrigin(origin,url))view.evaluateJavascript(settingsEntryScript,null)
            }
            override fun onReceivedError(view:WebView,request:WebResourceRequest,error:WebResourceError){
                if(request.isForMainFrame){onError("Nook could not connect. Check Tailscale and your server.");onLoading(false)}
            }
            override fun onReceivedHttpError(view:WebView,request:WebResourceRequest,errorResponse:WebResourceResponse){
                if(request.isForMainFrame){onError("Nook returned HTTP "+errorResponse.statusCode+".");onLoading(false)}
            }
        }
        webChromeClient=object:WebChromeClient(){
            override fun onShowFileChooser(view:WebView,filePathCallback:ValueCallback<Array<Uri>>,fileChooserParams:FileChooserParams):Boolean{
                if(!isNookOrigin(origin,view.url)){filePathCallback.onReceiveValue(null);return true}
                activity.fileChooser.open(filePathCallback,fileChooserParams)
                return true
            }
            override fun onPermissionRequest(request:PermissionRequest){request.deny()}
        }
        loadUrl(webTarget(origin,"/"))
    }
}

@Composable fun SharedNookApp(activity:MainActivity,pushRoute:String?,consumePush:()->Unit){
    val session=remember{Session(activity.applicationContext)}
    CompositionLocalProvider(LocalSession provides session){
        Box(Modifier.fillMaxSize().systemBarsPadding().imePadding()){
            if(session.address.isEmpty())SetupScreen()
            else key(session.address){SharedNookSession(activity,session,pushRoute,consumePush)}
        }
    }
}

@Composable private fun SharedNookSession(activity:MainActivity,session:Session,pushRoute:String?,consumePush:()->Unit){
    val origin=session.address
    var web by remember{mutableStateOf<WebView?>(null)}
    var showSettings by remember{mutableStateOf(false)}
    var loading by remember{mutableStateOf(true)}
    var error by remember{mutableStateOf<String?>(null)}
    var confirm by remember{mutableStateOf(false)}
    var registered by remember{mutableStateOf(session.preferences.contains("pushId"))}
    DisposableEffect(session){
        val listener=SharedPreferences.OnSharedPreferenceChangeListener{p,key->if(key=="pushId")registered=p.contains("pushId")}
        session.preferences.registerOnSharedPreferenceChangeListener(listener)
        onDispose{session.preferences.unregisterOnSharedPreferenceChangeListener(listener)}
    }
    LaunchedEffect(pushRoute,web){
        val view=web
        if(pushRoute!=null&&view!=null){
            if(pushRoute=="Reminders")showSettings=true
            else{showSettings=false;view.loadUrl(webTarget(origin,sharedDestination(pushRoute)))}
            consumePush()
        }
    }
    BackHandler{
        when{
            showSettings->showSettings=false
            error!=null->{error=null;web?.loadUrl(webTarget(origin,"/"))}
            web?.canGoBack()==true->web?.goBack()
            else->activity.finish()
        }
    }
    Box(Modifier.fillMaxSize()){
        AndroidView(
            factory={makeWebView(activity,origin,{showSettings=true},{loading=it},{error=it}).also{web=it}},
            modifier=Modifier.fillMaxSize(),
            onReset=null,
            onRelease={view->activity.fileChooser.cancel();view.stopLoading();view.destroy()},
            update={it.visibility=if(showSettings)View.INVISIBLE else View.VISIBLE}
        )
        if(!showSettings&&loading)LinearProgressIndicator(Modifier.fillMaxWidth().align(Alignment.TopCenter))
        if(!showSettings&&error!=null)Surface(Modifier.fillMaxSize()){
            Column(Modifier.padding(24.dp),verticalArrangement=Arrangement.Center,horizontalAlignment=Alignment.CenterHorizontally){
                Text(error.orEmpty())
                Button(onClick={error=null;web?.loadUrl(webTarget(origin,"/"))}){Text("Retry")}
                TextButton(onClick={showSettings=true}){Text("Nook settings")}
            }
        }
        if(showSettings)Surface(Modifier.fillMaxSize()){
            Column(Modifier.fillMaxSize()){
                Row(Modifier.fillMaxWidth().padding(12.dp),verticalAlignment=Alignment.CenterVertically){
                    TextButton(onClick={showSettings=false}){Text("Back")}
                    Text("Nook settings",style=MaterialTheme.typography.titleLarge)
                }
                Box(Modifier.weight(1f)){ReminderScreen()}
                TextButton(onClick={confirm=true},enabled=!registered,modifier=Modifier.align(Alignment.CenterHorizontally)){Text("Change server")}
                if(registered)Text("Disable server push before changing servers.",Modifier.padding(12.dp),style=MaterialTheme.typography.bodySmall)
            }
        }
        if(confirm)AlertDialog(onDismissRequest={confirm=false},title={Text("Change Nook server?")},
            text={Text("Household data stays on your server. Local reminders will be disabled.")},
            confirmButton={TextButton(onClick={cancelReminders(activity);confirm=false;session.disconnect()}){Text("Disconnect")}},
            dismissButton={TextButton(onClick={confirm=false}){Text("Cancel")}})
    }
}
