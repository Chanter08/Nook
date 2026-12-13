package com.argoe.nook.android

import android.app.Activity
import android.content.ClipData
import android.content.Intent
import android.net.Uri
import android.provider.MediaStore
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import androidx.activity.result.contract.ActivityResultContracts
import androidx.core.content.FileProvider
import java.io.File

// Retain the callback only for the current picker. No raw file paths are exposed
// to the WebView. Camera output uses a temporary content URI owned by Nook.
class NookFileChooser(private val activity:MainActivity){
    private var callback:ValueCallback<Array<Uri>>?=null
    private var cameraUri:Uri?=null
    private var cameraFile:File?=null
    private val launcher=activity.registerForActivityResult(ActivityResultContracts.StartActivityForResult()){ result->
        val cb=callback
        callback=null
        val data=result.data
        val capture=cameraFile
        val captured=cameraUri
        cameraFile=null;cameraUri=null
        val uris=if(result.resultCode!=Activity.RESULT_OK)null else{
            val selected=mutableListOf<Uri>()
            data?.clipData?.let{clip->for(i in 0 until clip.itemCount)selected.add(clip.getItemAt(i).uri)}
            if(selected.isEmpty())data?.data?.let{selected.add(it)}
            if(selected.isEmpty()&&captured!=null&&capture!=null&&capture.length()>0)selected.add(captured)
            selected.filter{it.scheme=="content" && (it.authority!=activity.packageName+".files" || it==captured)}.distinct().toTypedArray().takeIf{it.isNotEmpty()}
        }
        if(captured==null||uris?.contains(captured)!=true)capture?.delete()
        cb?.onReceiveValue(uris)
    }
    fun cancel(){
        callback?.onReceiveValue(null);callback=null
        cameraFile?.delete();cameraFile=null;cameraUri=null
    }
    fun open(cb:ValueCallback<Array<Uri>>,params:WebChromeClient.FileChooserParams){
        cancel()
        callback=cb
        try{
            val types=params.acceptTypes.flatMap{it.split(",")}.map{it.trim()}.filter{it.contains("/")}.distinct()
            val picker=Intent(Intent.ACTION_GET_CONTENT).addCategory(Intent.CATEGORY_OPENABLE).apply{
                type=if(types.size==1)types[0] else "*/*"
                if(types.size>1)putExtra(Intent.EXTRA_MIME_TYPES,types.toTypedArray())
                putExtra(Intent.EXTRA_ALLOW_MULTIPLE,params.mode==WebChromeClient.FileChooserParams.MODE_OPEN_MULTIPLE)
            }
            val image=types.any{it.startsWith("image/")}
            val camera=if(image&&params.mode!=WebChromeClient.FileChooserParams.MODE_OPEN_MULTIPLE){
                val folder=File(activity.cacheDir,"photos").apply{mkdirs()}
                folder.listFiles()?.filter{System.currentTimeMillis()-it.lastModified()>86400000L}?.forEach{it.delete()}
                val file=File.createTempFile("web-camera-",".jpg",folder)
                val uri=FileProvider.getUriForFile(activity,activity.packageName+".files",file)
                cameraFile=file;cameraUri=uri
                Intent(MediaStore.ACTION_IMAGE_CAPTURE).putExtra(MediaStore.EXTRA_OUTPUT,uri).apply{
                    clipData=ClipData.newRawUri("Nook photo",uri)
                    addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_GRANT_WRITE_URI_PERMISSION)
                }
            }else null
            val chooser=Intent.createChooser(picker,"Choose a file").apply{
                if(camera!=null)putExtra(Intent.EXTRA_INITIAL_INTENTS,arrayOf(camera))
            }
            launcher.launch(chooser)
        }catch(e:Exception){cancel()}
    }
}
