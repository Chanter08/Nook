package com.argoe.nook.android

import android.content.Context
import android.net.Uri
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import androidx.core.content.FileProvider
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import androidx.compose.ui.platform.LocalContext
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import kotlinx.coroutines.delay
import kotlinx.coroutines.CancellationException
import org.json.JSONObject
import java.io.ByteArrayOutputStream
import java.io.File
import java.security.MessageDigest

fun JSONObject.quantityLabel():String {
    val q=num("quantity") ?: return "In stock"
    val p=num("packageSize")
    return if(p!=null&&p>0&&!isNull("packageType")) number(q/p)+" "+text("packageType")+" × "+number(p)+" "+text("unit") else number(q)+" "+text("unit")
}
@Composable fun PantryScreen(){
    val api=LocalSession.current.api()
    var query by remember{mutableStateOf("")}
    var location by remember{mutableStateOf("All")}
    var filter by remember{mutableStateOf("All")}
    var revision by remember{mutableIntStateOf(0)}
    var adding by remember{mutableStateOf(false)}
    var edit by remember{mutableStateOf<JSONObject?>(null)}
    var deleting by remember{mutableStateOf<JSONObject?>(null)}
    Remote(revision,load={api.get("/api/pantry")}){pantry,reload->
        Page{
            Section("Stock overview"){
                Text(pantry.text("itemCount")+" items · "+pantry.text("lowStockCount")+" low · "+pantry.text("expiringSoonCount")+" expiring")
                Choice("Stock",filter,listOf("All","Low stock","Expiring")){filter=it}
                Choice("Location",location,listOf("All","Pantry","Fridge","Freezer","Cleaning","Bathroom","Pet","Medicine","Other")){location=it}
                LinkRow("Scan shopping receipt","Receipt")
                Button(onClick={adding=true},modifier=Modifier.fillMaxWidth()){Text("Add product")}
                Input("Search pantry",query,{query=it})
                TextButton(onClick=reload){Text("Refresh")}
            }
            pantry.rows("items").filter{(location=="All"||it.text("storageLocation")==location)&&it.text("name").contains(query,true)&&(filter=="All"||filter=="Low stock"&&it.optBoolean("isLowStock")||filter=="Expiring"&&it.optBoolean("isExpiringSoon"))}.forEach{item->
                Section(item.text("name")){
                    Text(item.quantityLabel()+" · "+item.text("storageLocation"))
                    if(!item.isNull("expiryDate"))Text("Expires "+item.text("expiryDate"))
                    if(item.optBoolean("isLowStock"))Text("Low stock",color=MaterialTheme.colorScheme.error)
                    if(item.optBoolean("isExpiringSoon"))Text("Expiring soon",color=MaterialTheme.colorScheme.error)
                    Action("Add to shopping"){api.send("/api/shopping/items",obj("name" to item.text("name"),"shoppingCatalogItemId" to item.opt("shoppingCatalogItemId"),"unit" to item.text("unit").ifBlank{null},"category" to item.text("category").ifBlank{null}))}
                    Row{TextButton(onClick={edit=item}){Text("Edit")};TextButton(onClick={deleting=item}){Text("Delete")}}
                }
            }
        }
    }
    if(adding||edit!=null)EditorDialog(if(adding)"Add product" else "Edit product",pantryFields,edit,{adding=false;edit=null}){p->
        edit?.let{p.put("shoppingCatalogItemId",it.opt("shoppingCatalogItemId")?:JSONObject.NULL)}
        api.request("/api/pantry/items"+(edit?.let{"/"+it.id()}?:""),if(edit==null)"POST" else "PUT",p);revision++
    }
    deleting?.let{item->DeleteConfirm(item.text("name"),{deleting=null}){api.request("/api/pantry/items/"+item.id(),"DELETE");revision++}}
}
class ShoppingStore(context:Context,origin:String){
    private val key=MessageDigest.getInstance("SHA-256").digest(origin.toByteArray()).joinToString(""){ "%02x".format(it) }
    private val prefs=context.getSharedPreferences("nook-shopping-"+key,Context.MODE_PRIVATE)
    fun cached()=runCatching{JSONObject(prefs.getString("snapshot","{}")!!)}.getOrDefault(JSONObject())
    fun pending()=runCatching{JSONObject(prefs.getString("pending","{}")!!)}.getOrDefault(JSONObject())
    fun cache(value:JSONObject){prefs.edit().putString("snapshot",value.toString()).commit()}
    fun savePending(value:JSONObject){check(prefs.edit().putString("pending",value.toString()).commit()){"Could not save offline change"}}
}
@Composable fun ShoppingScreen(){
    val session=LocalSession.current
    val api=session.api()
    val ctx=LocalContext.current
    val store=remember(session.address){ShoppingStore(ctx,session.address)}
    var snapshot by remember{mutableStateOf(store.cached())}
    var pending by remember{mutableStateOf(store.pending())}
    var status by remember{mutableStateOf("Refreshing…")}
    var busy by remember{mutableStateOf(false)}
    var revision by remember{mutableIntStateOf(0)}
    var adding by remember{mutableStateOf(false)}
    var clear by remember{mutableStateOf(false)}
    var editing by remember{mutableStateOf<JSONObject?>(null)}
    suspend fun sync(){
        if(busy)return
        busy=true
        try{
            // A stale or failing queued write must never prevent the list GET.
            val fresh=api.get("/api/shopping")
            require(fresh.optJSONArray("items")!=null&&fresh.optJSONArray("completedItems")!=null){"Invalid shopping list response"}
            store.cache(fresh);snapshot=fresh;status="Loaded"
            val keys=pending.keys().asSequence().toList().take(3)
            keys.forEach{k->
                val desired=pending.getBoolean(k)
                try{
                    api.request("/api/shopping/items/"+k+"/"+if(desired)"complete" else "uncomplete","PATCH")
                }catch(e:ApiFailure){if(e.status!=404)throw e}
                // Keep the pending projection until an authoritative GET succeeds.
            }
            if(keys.isNotEmpty()){
                val updated=api.get("/api/shopping")
                require(updated.optJSONArray("items")!=null&&updated.optJSONArray("completedItems")!=null){"Invalid shopping list response"}
                store.cache(updated);snapshot=updated
                val next=JSONObject(pending.toString()).apply{keys.forEach{remove(it)}}
                store.savePending(next);pending=next
            }
            status=if(pending.length()==0)"Synced" else "Loaded; changes pending sync"
        }catch(c:CancellationException){throw c}catch(e:Exception){status="Offline or sync failed: "+(e.message?:"request failed")}finally{busy=false}
    }
    LaunchedEffect(revision){sync();while(true){delay(30000);sync()}}
    val all=(snapshot.rows("items")+snapshot.rows("completedItems")).distinctBy{it.id()}
    val completed= snapshot.rows("completedItems").map{it.id()}.toSet()
    fun isDone(item:JSONObject)=if(pending.has(item.id().toString()))pending.getBoolean(item.id().toString()) else item.id() in completed
    fun queue(item:JSONObject,done:Boolean){
        val next=JSONObject(pending.toString()).apply{put(item.id().toString(),done)}
        store.savePending(next);pending=next;revision++
    }
    Page{
        Text(status,style=MaterialTheme.typography.bodySmall)
        if(pending.length()>0)Text(pending.length().toString()+" changes pending sync")
        Row{TextButton(onClick={revision++},enabled=!busy){Text("Refresh")};TextButton(onClick={adding=true},enabled=!busy){Text("Add item")};TextButton(onClick={clear=true},enabled=!busy&&pending.length()==0){Text("Clear completed")}}
        Section("To buy"){
            val rows=all.filter{!isDone(it)}
            if(rows.isEmpty())Text(if(snapshot.optJSONArray("items")==null)"Shopping list not loaded. Tap Refresh." else "Nothing to buy")
            rows.forEach{item->Row{Box(Modifier.weight(1f)){Toggle(item.text("name")+" · "+item.quantityLabel(),false,{done->queue(item,done)},enabled=!busy)};TextButton(onClick={editing=item},enabled=!busy&&pending.length()==0&&status=="Synced"){Text("Edit")}}}
        }
        Section("Completed"){all.filter(::isDone).forEach{item->Row{Box(Modifier.weight(1f)){Toggle(item.text("name"),true,{done->queue(item,done)},enabled=!busy)};TextButton(onClick={editing=item},enabled=!busy&&pending.length()==0&&status=="Synced"){Text("Edit")}}}}
        Text("Check/uncheck changes are stored on this device and retried while the list is open. Adding, editing and clearing items require a connection.",style=MaterialTheme.typography.bodySmall)
    }
    if(adding)EditorDialog("Add shopping item",shoppingFields,onDismiss={adding=false}){p->api.send("/api/shopping/items",p);revision++}
    editing?.let{item->EditorDialog("Edit shopping item",shoppingFields,item,{editing=null}){p->
        api.send("/api/shopping/items/"+item.id(),p,"PUT");revision++
    }}
    if(clear)DeleteConfirm("completed shopping items",{clear=false}){api.request("/api/shopping/completed","DELETE");revision++}
}
suspend fun jpegFromUri(context:Context,uri:Uri):ByteArray=withContext(Dispatchers.IO){
    val bounds=BitmapFactory.Options().apply{inJustDecodeBounds=true}
    context.contentResolver.openInputStream(uri)?.use{BitmapFactory.decodeStream(it,null,bounds)}
    require(bounds.outWidth>0&&bounds.outHeight>0){"Invalid photo"}
    var sample=1
    while(maxOf(bounds.outWidth,bounds.outHeight)/sample>2600)sample*=2
    val opts=BitmapFactory.Options().apply{inSampleSize=sample}
    val bitmap=context.contentResolver.openInputStream(uri)?.use{BitmapFactory.decodeStream(it,null,opts)}?:error("Could not read photo")
    try{ByteArrayOutputStream().use{out->check(bitmap.compress(Bitmap.CompressFormat.JPEG,90,out));out.toByteArray()}}finally{bitmap.recycle()}
}
@Composable fun PhotoChooser(onPhoto:(Uri)->Unit){
    val context=LocalContext.current
    var cameraUri by remember{mutableStateOf<Uri?>(null)}
    val photo=rememberLauncherForActivityResult(ActivityResultContracts.GetContent()){uri->uri?.let(onPhoto)}
    val camera=rememberLauncherForActivityResult(ActivityResultContracts.TakePicture()){success->if(success)cameraUri?.let(onPhoto)}
    Row(horizontalArrangement=Arrangement.spacedBy(8.dp)){
        OutlinedButton(onClick={photo.launch("image/*")}){Text("Choose photo")}
        OutlinedButton(onClick={
            val directory=File(context.cacheDir,"photos").apply{mkdirs()}
            val file=File.createTempFile("nook-",".jpg",directory)
            val uri=FileProvider.getUriForFile(context,context.packageName+".files",file)
            cameraUri=uri
            runCatching{camera.launch(uri)}.onFailure{android.widget.Toast.makeText(context,"No camera application available",android.widget.Toast.LENGTH_LONG).show()}
        }){Text("Camera")}
    }
}
@Composable fun ReceiptScreen(){
    val api=LocalSession.current.api()
    val ctx=LocalContext.current
    var uri by remember{mutableStateOf<Uri?>(null)}
    var scan by remember{mutableStateOf<JSONObject?>(null)}
    var result by remember{mutableStateOf<JSONObject?>(null)}
    var verified by remember{mutableStateOf(false)}
    var expense by remember{mutableStateOf(true)}
    var stock by remember{mutableStateOf(true)}
    var merchant by remember{mutableStateOf("")}
    var total by remember{mutableStateOf("")}
    var date by remember{mutableStateOf(today())}
    var category by remember{mutableStateOf("Groceries")}
    val selected=remember{mutableStateMapOf<Int,Boolean>()}
    val names=remember{mutableStateMapOf<Int,String>()}
    val quantities=remember{mutableStateMapOf<Int,String>()}
    Page{
        if(result!=null){
            Section("Receipt imported"){
                Text("Imported "+(result!!.optInt("imported")+result!!.optInt("merged"))+" products.")
                if(!result!!.isNull("expenseId")){
                    val id=result!!.getInt("expenseId")
                    Text("Expense #"+id+" "+if(verified)"verified in Finances." else "reported saved, but ledger verification is unavailable. Do not import again.")
                    LinkRow("View expense","Finances/"+id)
                }else Text("No expense was recorded.")
                LinkRow("Back to pantry","Pantry")
            }
        }else if(scan==null){
            Section("Receipt photo"){
                PhotoChooser{uri=it}
                Text(if(uri==null)"Choose or photograph the receipt." else "Photo selected. Review the extracted information before saving.")
                Action("Analyze receipt",uri!=null){
                    val s=api.upload("/api/pantry/receipt/scan","receipt",jpegFromUri(ctx,uri!!))
                    scan=s;merchant=s.text("storeName","Shopping receipt");date=s.text("purchaseDate",today())
                    total=if(s.text("currency").equals("EUR",true))s.num("totalPaid")?.toString().orEmpty() else ""
                    selected.clear();names.clear();quantities.clear()
                    s.rows("items").forEachIndexed{i,item->selected[i]=item.optBoolean("isLikelyInventoryItem");names[i]=item.text("name");quantities[i]=item.text("quantity")}
                }
            }
        }else{
            val s=scan!!
            Section("Review expense"){
                Toggle("Record paid expense",expense,{expense=it})
                if(expense){
                    Input("Store / description",merchant,{merchant=it});Input("Total paid EUR",total,{total=it})
                    Choice("Category",category,listOf("Groceries","Household","Pets","Cleaning","Toiletries","Pharmacy","Other")){category=it}
                    if(!s.text("currency").equals("EUR",true))Text("Confirm the actual total in EUR. No conversion is assumed.")
                }
                Input("Purchase date YYYY-MM-DD",date,{date=it})
            }
            Section("Review products"){
                Toggle("Add products to pantry",stock,{stock=it})
                if(stock)s.rows("items").forEachIndexed{i,item->
                    Toggle(item.text("receiptText"),selected[i]==true,{selected[i]=it})
                    if(selected[i]==true){Input("Product",names[i].orEmpty(),{names[i]=it});Input("Quantity "+item.text("unit"),quantities[i].orEmpty(),{quantities[i]=it});Text(item.text("storageLocation"))}
                }
            }
            Action("Confirm import",expense||stock&&selected.values.any{it}){
                val hash=s.text("receiptHash");require(hash.length==64){"Server must support receipt references"}
                val payment=if(expense)obj("description" to merchant.trim().also{require(it.isNotBlank())},"category" to category,"amount" to (total.toDoubleOrNull()?.takeIf{it.isFinite()&&it>=0}?:error("Enter a valid EUR total")),"currency" to "EUR")else null
                val items=if(stock)s.rows("items").mapIndexedNotNull{i,item->if(selected[i]!=true)null else obj("name" to names[i].orEmpty().trim().also{require(it.isNotBlank())},"quantity" to (quantities[i]?.toDoubleOrNull()?.takeIf{it.isFinite()&&it>=0}?:error("Invalid quantity")),"unit" to item.opt("unit"),"category" to item.opt("category"),"storageLocation" to item.opt("storageLocation"),"notes" to item.text("receiptText"))}else emptyList()
                val saved=api.send("/api/pantry/receipt/import",obj("receiptHash" to hash,"purchaseDate" to java.time.LocalDate.parse(date).toString(),"expense" to payment,"items" to arr(items)))
                result=saved
                if(!saved.isNull("expenseId"))verified=runCatching{api.list("/api/household/expenses").any{it.id()==saved.getInt("expenseId")}}.getOrDefault(false)
            }
            Text("Already imported stock? Turn off pantry import. Do not resubmit a receipt after an ambiguous response.",style=MaterialTheme.typography.bodySmall)
        }
    }
}
