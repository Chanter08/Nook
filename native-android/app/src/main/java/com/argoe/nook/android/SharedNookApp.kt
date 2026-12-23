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
import androidx.compose.foundation.Image
import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.res.painterResource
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
    if(location.pathname==="/"){
      const title=document.querySelector("main > header h1");
      if(title&&title.textContent.trim()==="Nook"&&!title.classList.contains("nook-android-brand")){
        title.classList.add("nook-android-brand");
      }
      if(!document.getElementById("nook-android-brand-style")){
        const style=document.createElement("style");
        style.id="nook-android-brand-style";
        const mark="<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 100 100\"><path fill=\"#5EE9B5\" d=\"M16.2,5.95 H45.24 C49.3,10.2 52.1,16.8 55.6,26.8 L72.75,69.44 C75,76.5 78.6,84 81.1,81.7 C85.3,79.1 84.2,62.2 79.1,49 C75.2,38.2 67.5,27.7 63.68,20.66 C58.2,9.3 66,5.95 71.99,5.95 H92.26 C89.8,8.8 88.99,11.2 88.99,14.94 V91.01 C88.99,95.2 90.1,97.7 92.26,100 H66.88 C56,100 52.3,89.3 48.3,77.8 L31.5,28.6 C28.6,20.1 25.8,22.1 24.7,28.5 C22,42.4 31.2,61.1 40.1,76 C51.2,94.2 45.2,100 36.7,100 H16.12 C18.3,97.1 19.4,94.5 19.4,90.1 V15.02 C19.4,10.7 18.3,7.7 16.2,5.95 Z\"/><path fill=\"#006045\" fill-rule=\"evenodd\" d=\"M7.74,0 H40.9 C47,0 49.8,4.5 53.39,14.94 L71.61,68.45 C73.5,73.4 75,76.1 76.03,76.14 C78,74.9 79,63 75.57,51.98 C73,42 66.8,32 60.25,22.1 C55.8,15.2 55.2,8.9 58.2,4.8 C60.8,1.3 64.4,0 68.03,0 H92.26 C88,4.2 86.55,6.6 86.55,11.8 V86.43 C86.55,92.2 88.07,93.4 92.26,97.56 H62.2 C52,97.56 48.5,88 45.4,78.5 L28.47,29.27 C26.3,23.5 24.7,21.42 24.05,21.42 C21.4,22 21.3,36 24.5,45.81 C27.4,56 34.8,67 39.82,75.61 C47.6,89 42,97.56 32.81,97.56 H7.74 C12.1,93.2 13.45,91.4 13.45,86.97 V11.5 C13.45,6.5 12.1,4.4 7.74,0 ZM15.36,3.43 H40.89 C45.3,3.43 47.1,8.2 50.27,16.46 L68.56,70.2 C71.2,77.2 73.1,79.57 76,79.57 C83.6,79.57 82.4,59.2 77.17,45.88 C73.2,35.8 66.4,27 61.39,16.84 C56.2,6.4 63.1,3.43 67.64,3.43 H84.72 C83.4,6.2 83.12,8.2 83.12,10.59 V86.97 C83.12,90.4 83.8,92.6 84.64,94.13 H62 C55.8,94.13 52.3,88.4 49.35,79.65 L33.19,32.32 C29.8,22.2 27.1,17.99 24.58,17.99 C16.2,16.1 18,36.4 20.39,43.6 C24,56.9 31.7,68.2 36.17,76.14 C43.4,88.6 39.9,94.13 32.13,94.13 H15.28 C16.4,91 16.88,88.8 16.88,86.43 V11.2 C16.88,7.3 16.3,5.1 15.36,3.43 Z\"/></svg>";
        const darkMark=mark.replace("#006045","#A4F4CF").replace("#5EE9B5","#009966");
        style.textContent='.nook-android-brand::before{content:"";display:inline-block;width:26px;height:26px;margin-right:8px;vertical-align:-2px;border-radius:6px;background:transparent url("data:image/svg+xml,'+encodeURIComponent(mark)+'") center/70% 70% no-repeat;} .dark .nook-android-brand::before{background-image:url("data:image/svg+xml,'+encodeURIComponent(darkMark)+'");}';
        document.head.appendChild(style);
      }
    }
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
                if(isNookOrigin(origin,url)){
                    view.evaluateJavascript(settingsEntryScript,null)
                    // Runs at launch and after signing in, which reloads the page.
                    NativePush.scheduleRefresh(activity.applicationContext)
                }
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
        // Revalidate the live shell at launch without clearing offline list data.
        loadUrl(webTarget(origin,"/"), mapOf("Cache-Control" to "no-cache"))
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
    var initialLoading by remember{mutableStateOf(true)}
    val darkBrand=isSystemInDarkTheme()
    val brandInk=if(darkBrand) Color(0xFFA4F4CF) else Color(0xFF006045)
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
            factory={makeWebView(activity,origin,{showSettings=true},{loading=it;if(!it)initialLoading=false},{error=it}).also{web=it}},
            modifier=Modifier.fillMaxSize(),
            onReset=null,
            onRelease={view->activity.fileChooser.cancel();view.stopLoading();view.destroy()},
            update={it.visibility=if(showSettings)View.INVISIBLE else View.VISIBLE}
        )
        if(!showSettings&&loading&&!initialLoading)LinearProgressIndicator(Modifier.fillMaxWidth().align(Alignment.TopCenter))
        if(!showSettings&&initialLoading&&error==null)Surface(Modifier.fillMaxSize(),color=if(darkBrand) Color(0xFF1C1917) else Color(0xFFF5F5F4)){
            Column(Modifier.fillMaxSize(),verticalArrangement=Arrangement.Center,horizontalAlignment=Alignment.CenterHorizontally){
                Image(painterResource(R.drawable.nook_brand_mark),contentDescription=null,modifier=Modifier.size(76.dp))
                Spacer(Modifier.height(16.dp))
                Text("Nook",color=brandInk,style=MaterialTheme.typography.headlineMedium)
                Spacer(Modifier.height(24.dp))
                CircularProgressIndicator(Modifier.size(20.dp),color=brandInk,strokeWidth=2.dp)
            }
        }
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
