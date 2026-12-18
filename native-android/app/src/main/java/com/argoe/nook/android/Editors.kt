package com.argoe.nook.android

import androidx.compose.foundation.layout.*
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import org.json.JSONObject

data class Field(val key:String,val label:String,val default:String="",val options:List<String> = emptyList(),val type:String="text",val required:Boolean=false)
data class Spec(val title:String,val path:String,val name:String,val fields:List<Field>,val subtitle:List<String> = emptyList(),val complete:String?=null,val history:String?=null)
fun fieldsPayload(fields:List<Field>,values:Map<String,String>):JSONObject {
    val result=JSONObject()
    fields.forEach { f ->
        val v=values[f.key].orEmpty().trim()
        require(!f.required || v.isNotEmpty()) { f.label+" is required." }
        val value:Any? = when(f.type){
            "number" -> if(v.isEmpty()) null else v.toDoubleOrNull()?.takeIf{it.isFinite()&&it>=0} ?: error("Invalid "+f.label)
            "int" -> if(v.isEmpty()) null else v.toIntOrNull()?.takeIf{it>=0} ?: error("Invalid "+f.label)
            "bool" -> v=="true"
            "date" -> if(v.isBlank()) null else java.time.LocalDate.parse(v).toString()
            else -> v.ifBlank{null}
        }
        result.put(f.key,value?:JSONObject.NULL)
    }
    return result
}
@Composable fun EditorDialog(title:String,fields:List<Field>,initial:JSONObject?=null,onDismiss:()->Unit,onSave:suspend(JSONObject)->Unit) {
    val values=remember(initial,fields){ mutableStateMapOf<String,String>().apply{fields.forEach{f -> put(f.key,initial?.text(f.key)?:f.default)}} }
    AlertDialog(onDismissRequest=onDismiss,title={Text(title)},text={
        Column(Modifier.heightIn(max=480.dp).verticalScroll(androidx.compose.foundation.rememberScrollState()),verticalArrangement=Arrangement.spacedBy(8.dp)){
            fields.forEach { f ->
                val v=values[f.key].orEmpty()
                when {
                    f.type=="bool" -> Toggle(f.label,v=="true",{values[f.key]=it.toString()})
                    f.options.isNotEmpty() -> Choice(f.label,v,f.options){values[f.key]=it}
                    else -> Input(f.label,v,{values[f.key]=it})
                }
            }
        }
    },confirmButton={Action("Save"){onSave(fieldsPayload(fields,values));onDismiss()}},dismissButton={TextButton(onClick=onDismiss){Text("Cancel")}})
}
val choreFields=listOf(Field("title","Title",required=true),Field("assignedTo","Assigned to"),Field("dueDate","Due date YYYY-MM-DD",type="date"),Field("recurrence","Repeat","None",listOf("None","Daily","Weekly","Monthly")))
val choresSpec=Spec("Chores","/api/chores","title",choreFields,listOf("assignedTo","dueDate","recurrence"),"chore")
val maintenanceSpec=Spec("Maintenance","/api/household/maintenance","title",listOf(Field("title","Task",required=true),Field("asset","Asset",required=true),Field("modelNumber","Model"),Field("warrantyUntil","Warranty date YYYY-MM-DD",type="date"),Field("manualUrl","Manual URL"),Field("dueDate","Due date YYYY-MM-DD",type="date"),Field("intervalDays","Interval days",type="int"),Field("notes","Notes")),listOf("asset","dueDate","lastCompletedDate"),"maintenance","/history")
val plantFields=listOf(Field("name","Name",required=true),Field("species","Species"),Field("variety","Variety"),Field("location","Location"),Field("acquiredDate","Acquired YYYY-MM-DD",type="date"),Field("growingIn","Growing in","",listOf("","pot","ground")),Field("rainExposure","Rain exposure","",listOf("","exposed","sheltered","indoor")),Field("sunExposure","Sun exposure","",listOf("","full","partial","shade")),Field("notes","Notes"))
val pantryFields=listOf(Field("name","Product",required=true),Field("quantity","Total quantity",type="number"),Field("unit","Unit"),Field("packageType","Package type","",listOf("","can","pack","bottle","bag","box","jar")),Field("packageSize","Quantity per package",type="number"),Field("storageLocation","Location","Pantry",listOf("Pantry","Fridge","Freezer","Cleaning","Bathroom","Pet","Medicine","Other"),required=true),Field("category","Category"),Field("expiryDate","Expiry YYYY-MM-DD",type="date"),Field("lowStockThreshold","Low stock threshold",type="number"),Field("notes","Notes"))
val shoppingFields=listOf(Field("name","Product",required=true),Field("quantity","Total quantity",type="number"),Field("unit","Unit"),Field("packageType","Package type","",listOf("","can","pack","bottle","bag","box","jar","carton","tub")),Field("packageSize","Quantity per package",type="number"),Field("category","Category"),Field("notes","Notes"))
val expenseFields=listOf(Field("description","Description",required=true),Field("category","Category","Groceries",listOf("Groceries","Electricity & water","Internet & subscriptions","Home maintenance","Pets","Household","Other","Cleaning","Toiletries","Pharmacy")),Field("amount","Amount EUR",type="number",required=true),Field("expenseDate","Expense date YYYY-MM-DD",today(),type="date",required=true),Field("paidDate","Paid date (blank = unpaid)",today(),type="date"),Field("dueDate","Due date YYYY-MM-DD",type="date"),Field("notes","Notes"))
val recurringFields=listOf(Field("description","Description",required=true),Field("category","Category","Internet & subscriptions",listOf("Groceries","Electricity & water","Internet & subscriptions","Home maintenance","Pets","Household","Other")),Field("amount","Monthly EUR",type="number",required=true),Field("nextDate","First/next billing date",java.time.LocalDate.now().plusMonths(1).withDayOfMonth(1).toString(),type="date",required=true),Field("isActive","Active","true",type="bool"))
val readingFields=listOf(Field("utilityType","Utility","Electricity",listOf("Electricity","Water")),Field("meterName","Meter","Main",required=true),Field("reading","Cumulative reading",type="number",required=true),Field("readingDate","Reading date",today(),type="date",required=true),Field("notes","Notes"))
@Composable fun DeleteConfirm(title:String,close:()->Unit,delete:suspend()->Unit){
    AlertDialog(onDismissRequest=close,title={Text("Delete "+title+"?")},text={Text("This removes the item from the shared household server.")},confirmButton={Action("Delete"){delete();close()}},dismissButton={TextButton(onClick=close){Text("Cancel")}})
}
@Composable fun CrudScreen(spec:Spec) {
    val api=LocalSession.current.api()
    var revision by remember{mutableIntStateOf(0)}
    var edit by remember{mutableStateOf<JSONObject?>(null)}
    var adding by remember{mutableStateOf(false)}
    var deleting by remember{mutableStateOf<JSONObject?>(null)}
    var history by remember{mutableStateOf<List<JSONObject>?>(null)}
    Remote(revision,load={api.list(spec.path)}){rows,reload->
        Page {
            Button(onClick={adding=true},modifier=Modifier.fillMaxWidth()){Text("Add "+spec.title.lowercase().removeSuffix("s"))}
            TextButton(onClick=reload){Text("Refresh")}
            if(rows.isEmpty()) Text("No records")
            rows.forEach { item ->
                Section(item.text(spec.name)) {
                    Text(spec.subtitle.map{item.text(it)}.filter{it.isNotBlank()}.joinToString(" · "))
                    when(spec.complete){
                        "chore" -> Action(if(item.optBoolean("isCompleted"))"Restore" else "Complete") {
                            api.request(spec.path+"/"+item.id()+"/"+if(item.optBoolean("isCompleted"))"restore" else "complete","PATCH"); revision++
                        }
                        "maintenance" -> Action("Mark completed"){api.send(spec.path+"/"+item.id()+"/complete",obj("completedDate" to today(),"notes" to null));revision++}
                    }
                    if(spec.history!=null) Action("History"){history=api.list(spec.path+"/"+item.id()+spec.history)}
                    Row {
                        TextButton(onClick={edit=item}){Text("Edit")}
                        TextButton(onClick={deleting=item}){Text("Delete")}
                    }
                }
            }
        }
    }
    if(adding||edit!=null) EditorDialog(if(adding)"Add" else "Edit",spec.fields,edit,{adding=false;edit=null}){payload->
        api.request(spec.path+(edit?.let{"/"+it.id()}?:""),if(edit==null)"POST" else "PUT",payload);revision++
    }
    deleting?.let{item->DeleteConfirm(item.text(spec.name),{deleting=null}){api.request(spec.path+"/"+item.id(),"DELETE");revision++}}
    history?.let{rows->AlertDialog(onDismissRequest={history=null},title={Text("Service history")},text={Column{if(rows.isEmpty())Text("No history");rows.forEach{Text(it.text("completedDate")+" "+it.text("notes"))}}},confirmButton={TextButton(onClick={history=null}){Text("Close")}})}
}
