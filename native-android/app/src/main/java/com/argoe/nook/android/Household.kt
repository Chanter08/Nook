package com.argoe.nook.android

import androidx.compose.foundation.layout.*
import androidx.compose.foundation.background
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.Alignment
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.dp
import androidx.compose.ui.platform.LocalContext
import org.json.JSONObject
import java.time.LocalDate
import java.time.YearMonth
import java.time.temporal.ChronoUnit
import java.time.Instant
import android.net.Uri

@Composable fun FinanceScreen(target:Int?){
    val api=LocalSession.current.api()
    var month by remember{mutableStateOf(if(target==null)today().take(7) else "")}
    var receiptOnly by remember{mutableStateOf(false)}
    var revision by remember{mutableIntStateOf(0)}
    var adding by remember{mutableStateOf(false)}
    var edit by remember{mutableStateOf<JSONObject?>(null)}
    var deleting by remember{mutableStateOf<JSONObject?>(null)}
    var recurringEdit by remember{mutableStateOf<JSONObject?>(null)}
    var recurringAdd by remember{mutableStateOf(false)}
    Remote(revision,load={api.list("/api/household/expenses") to api.list("/api/household/recurring-expenses")}){data,reload->
        val (expenses,recurring)=data
        val visible=expenses.filter{(month.isEmpty()||it.text("expenseDate").startsWith(month))&&(!receiptOnly||it.text("notes").contains("Recorded from a reviewed shopping receipt."))}
        Page{
            Section("Expenses"){
                Text(money(visible.sumOf{it.num("amount")?:0.0}),style=MaterialTheme.typography.headlineLarge)
                Text("Outstanding: "+money(expenses.filter{it.isNull("paidDate")}.sumOf{it.num("amount")?:0.0}))
                Choice("Month",month,listOf("")+(expenses.map{it.text("expenseDate").take(7)}+today().take(7)).distinct().sortedDescending()){month=it}
                Toggle("Receipt expenses only",receiptOnly,{receiptOnly=it})
                Button(onClick={adding=true},modifier=Modifier.fillMaxWidth()){Text("Add expense")}
                TextButton(onClick=reload){Text("Refresh ledger")}
            }
            if(target!=null){
                val found=expenses.find{it.id()==target}
                Section("Imported expense #"+target){
                    if(found==null)Text("Not found in refreshed ledger. Do not import the receipt again.")else{
                        Text(found.text("description")+" · "+money(found.num("amount")?:0.0))
                        Text(found.text("expenseDate"))
                        TextButton(onClick={month=found.text("expenseDate").take(7);receiptOnly=false}){Text("Show purchase month")}
                    }
                }
            }
            Section("By category"){visible.groupBy{it.text("category")}.entries.sortedByDescending{it.value.sumOf{e->e.num("amount")?:0.0}}.forEach{(category,rows)->Text(category+" · "+money(rows.sumOf{it.num("amount")?:0.0}))}}
            visible.forEach{item->
                Section(item.text("description")){
                    Text(money(item.num("amount")?:0.0),style=MaterialTheme.typography.titleLarge)
                    Text(item.text("category")+" · "+item.text("expenseDate"))
                    Text(if(item.isNull("paidDate"))"Unpaid" else "Paid "+item.text("paidDate"))
                    if(!item.isNull("notes"))Text(item.text("notes"))
                    if(item.isNull("paidDate"))Action("Mark paid"){
                        val payload=obj(*expenseFields.map{f->f.key to item.opt(f.key)}.toTypedArray()).put("paidDate",today())
                        api.send("/api/household/expenses/"+item.id(),payload,"PUT");revision++
                    }
                    Row{TextButton(onClick={edit=item}){Text("Edit")};TextButton(onClick={deleting=item}){Text("Delete")}}
                }
            }
            Section("Recurring bills"){
                Button(onClick={recurringAdd=true},modifier=Modifier.fillMaxWidth()){Text("Add schedule")}
                recurring.forEach{r->
                    Text(r.text("description")+" · "+money(r.num("amount")?:0.0)+" / month")
                    Text(if(r.optBoolean("isActive"))"Next "+r.text("nextDate") else "Paused")
                    TextButton(onClick={recurringEdit=r}){Text("Edit schedule")}
                }
            }
        }
    }
    if(adding||edit!=null)EditorDialog(if(adding)"Add expense" else "Edit expense",expenseFields,edit,{adding=false;edit=null}){p->api.request("/api/household/expenses"+(edit?.let{"/"+it.id()}?:""),if(edit==null)"POST" else "PUT",p);revision++}
    deleting?.let{item->DeleteConfirm(item.text("description"),{deleting=null}){api.request("/api/household/expenses/"+item.id(),"DELETE");revision++}}
    if(recurringAdd||recurringEdit!=null)EditorDialog("Recurring schedule",if(recurringEdit==null)recurringFields else recurringFields.filter{it.key!="nextDate"},recurringEdit,{recurringAdd=false;recurringEdit=null}){p->
        recurringEdit?.let{p.put("nextDate",it.text("nextDate"))}
        api.request("/api/household/recurring-expenses"+(recurringEdit?.let{"/"+it.id()}?:""),if(recurringEdit==null)"POST" else "PUT",p);revision++
    }
}

data class MeterPoint(val id:Int,val date:LocalDate,val value:Double)
data class MonthUsage(val month:YearMonth,val usage:Double?,val covered:Long)
object UtilityMath {
    fun electricity(kwh:Double,days:Int,residents:Int,fee:Double):Double {
        val fraction=days/365.0
        val rates=if(residents>0)listOf(.1047,.1298,.1607,.342,.6076)else listOf(.1365,.1673,.2023,.418,.686)
        val widths=listOf(2000.0,4000.0,4000.0,10000.0,Double.POSITIVE_INFINITY)
        var left=kwh.coerceAtLeast(0.0);var total=fee*fraction
        widths.zip(rates).forEach{(width,rate)->val units=minOf(left,width*fraction);total+=units*rate;left-=units}
        return total
    }
    fun water(m3:Double,days:Int,residents:Int,fee:Double):Double {
        val fraction=days/365.0;val first=minOf(m3.coerceAtLeast(0.0),33*maxOf(1,residents)*fraction)
        return first*(if(residents>0)1.3965 else 2.185)+maxOf(0.0,m3-first)*5.1395+fee*fraction
    }
    private fun distinct(rows:List<MeterPoint>)=rows.filter{it.value.isFinite()&&it.value>=0}.sortedWith(compareBy<MeterPoint>{it.date}.thenBy{it.id}).groupBy{it.date}.values.map{it.last()}
    fun daily(rows:List<MeterPoint>):Double? {
        val sorted=distinct(rows);if(sorted.size<2)return null
        val a=sorted[sorted.lastIndex-1];val b=sorted.last()
        val days=ChronoUnit.DAYS.between(a.date,b.date)
        return if(days>0&&b.value>=a.value)(b.value-a.value)/days else null
    }
    fun monthly(rows:List<MeterPoint>,current:YearMonth=YearMonth.now()):List<MonthUsage>{
        val intervals=distinct(rows).zipWithNext().filter{(a,b)->b.value>=a.value}
        return (11 downTo 0).map{offset->
            val month=current.minusMonths(offset.toLong());val start=month.atDay(1);val end=month.plusMonths(1).atDay(1)
            var usage=0.0;var coverage=0L
            intervals.forEach{(a,b)->
                val days=ChronoUnit.DAYS.between(a.date,b.date)
                val overlap=maxOf(0,ChronoUnit.DAYS.between(maxOf(a.date,start),minOf(b.date,end)))
                if(days>0){usage+=(b.value-a.value)*overlap/days;coverage+=overlap}
            }
            MonthUsage(month,usage.takeIf{coverage>0},coverage)
        }
    }
}
fun List<JSONObject>.points()=mapNotNull{r->runCatching{MeterPoint(r.id(),LocalDate.parse(r.text("readingDate")),r.num("reading")?:error("Invalid reading"))}.getOrNull()}
@Composable fun UsageGraph(rows:List<MeterPoint>,unit:String,color:Color){
    val months=UtilityMath.monthly(rows);val max=maxOf(1.0,months.maxOf{it.usage?:0.0})
    if(months.all{it.usage==null}){Text("Add two readings to see monthly consumption.");return}
    Row(Modifier.fillMaxWidth().height(150.dp),horizontalArrangement=Arrangement.spacedBy(3.dp),verticalAlignment=Alignment.Bottom){
        months.forEach{m->Column(Modifier.weight(1f),horizontalAlignment=Alignment.CenterHorizontally){
            Box(Modifier.weight(1f).fillMaxWidth(),contentAlignment=Alignment.BottomCenter){
                if(m.usage!=null)Box(Modifier.fillMaxWidth().fillMaxHeight(maxOf(.015f,(m.usage/max).toFloat())).background(color.copy(alpha=if(m.covered<m.month.lengthOfMonth()) .45f else 1f),RoundedCornerShape(topStart=3.dp,topEnd=3.dp)))
            }
            Text(m.month.month.name.take(1),style=MaterialTheme.typography.labelSmall)
        }}
    }
    Text("12 months · "+unit+" · Pale = partial coverage. Unknown is not zero.",style=MaterialTheme.typography.bodySmall)
    months.takeLast(4).forEach{m->Text(m.month.toString()+" · "+(m.usage?.let{number(it)+" "+unit} ?: "Unknown")+" · "+m.covered+"/"+m.month.lengthOfMonth()+" days")}
}
@Composable fun UtilitiesScreen(){
    val api=LocalSession.current.api()
    val prefs=LocalSession.current.preferences
    var days by remember{mutableStateOf(prefs.getString("billDays","60").orEmpty())}
    var residents by remember{mutableStateOf(prefs.getString("residents","2").orEmpty())}
    var fee by remember{mutableStateOf(prefs.getString("electricFee","65").orEmpty())}
    var waterFee by remember{mutableStateOf(prefs.getString("waterFee","59").orEmpty())}
    var manualE by remember{mutableStateOf("")}
    var manualW by remember{mutableStateOf("")}
    var em by remember{mutableStateOf("")}
    var wm by remember{mutableStateOf("")}
    var revision by remember{mutableIntStateOf(0)}
    var adding by remember{mutableStateOf(false)}
    var edit by remember{mutableStateOf<JSONObject?>(null)}
    var delete by remember{mutableStateOf<JSONObject?>(null)}
    LaunchedEffect(days,residents,fee,waterFee){prefs.edit().putString("billDays",days).putString("residents",residents).putString("electricFee",fee).putString("waterFee",waterFee).apply()}
    Remote(revision,load={api.list("/api/household/readings")}){rows,reload->
        val en=rows.filter{it.text("utilityType")=="Electricity"}.map{it.text("meterName")}.distinct().sorted()
        val wn=rows.filter{it.text("utilityType")=="Water"}.map{it.text("meterName")}.distinct().sorted()
        val eMeter=em.takeIf{it in en}?:en.firstOrNull{it.equals("Main",true)}?:en.firstOrNull().orEmpty()
        val wMeter=wm.takeIf{it in wn}?:wn.firstOrNull{it.equals("Main",true)}?:wn.firstOrNull().orEmpty()
        val eRows=rows.filter{it.text("utilityType")=="Electricity"&&it.text("meterName")==eMeter}.points()
        val wRows=rows.filter{it.text("utilityType")=="Water"&&it.text("meterName")==wMeter}.points()
        val d=days.toIntOrNull()?.takeIf{it in 1..365}?:60
        val people=residents.toIntOrNull()?.takeIf{it in 0..20}
        fun assumption(raw:String,points:List<MeterPoint>)=if(raw.isBlank())UtilityMath.daily(points)?.times(d) else raw.toDoubleOrNull()?.takeIf{it.isFinite()&&it>=0}
        val eu=assumption(manualE,eRows);val wu=assumption(manualW,wRows)
        val ef=fee.toDoubleOrNull();val wf=waterFee.toDoubleOrNull()?.takeIf{it.isFinite()&&it>=0}
        val e=if(eu!=null&&people!=null&&ef!=null)UtilityMath.electricity(eu,d,people,ef)else null
        val w=if(wu!=null&&people!=null&&wf!=null)UtilityMath.water(wu,d,people,wf)else null
        Page{
            Section("Estimated "+d+"-day bill"){
                Text(if(e!=null&&w!=null)money(e+w)else "Not enough data",style=MaterialTheme.typography.headlineLarge)
                Text("Electricity · "+(e?.let{money(it)}?:"—")+" · "+(eu?.let{number(it)+" kWh"}?:"unknown"))
                Text("Water · "+(w?.let{money(it)}?:"—")+" · "+(wu?.let{number(it)+" m³"}?:"unknown"))
                Text("Planning only. Same prorated tariff bands and service charges as the web app. Excludes eco-reduction, solar credits, annual reconciliation and other adjustments.",style=MaterialTheme.typography.bodySmall)
            }
            Section("Bill assumptions"){
                Choice("Billing days",days,listOf("30","60","90","180","365")){days=it}
                Input("Registered residents (0 = domestic)",residents,{residents=it})
                Choice("Annual electricity fee EUR",fee,listOf("65","140","195")){fee=it}
                Input("Annual water fee EUR",waterFee,{waterFee=it})
                Input("Assumed electricity kWh",manualE,{manualE=it});Input("Assumed water m³",manualW,{manualW=it})
                Text("Blank usage fields use latest valid daily rates. Confirm account assumptions.")
            }
            Section("Electricity"){
                Choice("Meter",eMeter,en){em=it};UsageGraph(eRows,"kWh",Color(0xFFD99024))
            }
            Section("Water"){
                Choice("Meter",wMeter,wn){wm=it};UsageGraph(wRows,"m³",Color(0xFF3389C8))
            }
            Button(onClick={adding=true},modifier=Modifier.fillMaxWidth()){Text("Add reading")}
            TextButton(onClick=reload){Text("Refresh")}
            rows.forEach{r->Section(r.text("utilityType")+" · "+r.text("meterName")){
                Text(r.text("readingDate")+" · "+r.text("reading"))
                Row{TextButton(onClick={edit=r}){Text("Edit")};TextButton(onClick={delete=r}){Text("Delete")}}
            }}
        }
    }
    if(adding||edit!=null)EditorDialog("Meter reading",readingFields,edit,{adding=false;edit=null}){p->api.request("/api/household/readings"+(edit?.let{"/"+it.id()}?:""),if(edit==null)"POST" else "PUT",p);revision++}
    delete?.let{r->DeleteConfirm("reading",{delete=null}){api.request("/api/household/readings/"+r.id(),"DELETE");revision++}}
}
@Composable fun PlantsScreen(){
    val api=LocalSession.current.api()
    var revision by remember{mutableIntStateOf(0)}
    var adding by remember{mutableStateOf(false)}
    var bulk by remember{mutableStateOf(setOf<Int>())}
    var event by remember{mutableStateOf("Watered")}
    Remote(revision,load={api.list("/api/plants")}){plants,reload->
        Page{
            Button(onClick={adding=true},modifier=Modifier.fillMaxWidth()){Text("Add plant")}
            TextButton(onClick=reload){Text("Refresh")}
            Section("Bulk care"){
                Choice("Action",event,listOf("Watered","Fed","Pruned","Repotted","Treated","Other")){event=it}
                Action("Log care for "+bulk.size+" plants",bulk.isNotEmpty()){
                    api.send("/api/plants/care/bulk",obj("plantIds" to arr(bulk),"eventType" to event,"occurredAtUtc" to Instant.now().toString(),"notes" to null));bulk=emptySet();revision++
                }
            }
            plants.forEach{p->Section(p.text("name")){
                Text(p.text("species")+" · "+p.text("location"))
                Toggle("Select for bulk care",p.id() in bulk,{on->bulk=if(on)bulk+p.id()else bulk-p.id()})
                LinkRow("Plant details","Plant/"+p.id())
            }}
        }
    }
    if(adding)EditorDialog("Add plant",plantFields,onDismiss={adding=false}){p->api.send("/api/plants",p);revision++}
}
@Composable fun PlantScreen(id:Int){
    val api=LocalSession.current.api();val ctx=LocalContext.current;val back=LocalBack.current
    var revision by remember{mutableIntStateOf(0)}
    var edit by remember{mutableStateOf(false)}
    var delete by remember{mutableStateOf(false)}
    var advice by remember{mutableStateOf<JSONObject?>(null)}
    var analysis by remember{mutableStateOf<JSONObject?>(null)}
    var photo by remember{mutableStateOf<Uri?>(null)}
    var notes by remember{mutableStateOf("")}
    var issue by remember{mutableStateOf("")}
    Remote(revision,load={api.get("/api/plants/"+id)}){detail,reload->
        val p=detail.getJSONObject("plant")
        Page{
            Text(p.text("name"),style=MaterialTheme.typography.headlineLarge)
            Text(p.text("species")+" · "+p.text("location"))
            Row{TextButton(onClick={edit=true}){Text("Edit")};TextButton(onClick={delete=true}){Text("Delete")};TextButton(onClick=reload){Text("Refresh")}}
            Section("Care advice"){
                Action("Get weather-based advice"){advice=api.get("/api/plants/"+id+"/advice")}
                advice?.let{a->Text(a.text("title"),style=MaterialTheme.typography.titleMedium);Text(a.text("summary"));a.strings("reasons").forEach{Text(it)}}
                listOf("Watered","Fed","Pruned","Repotted").forEach{event->Action("Log "+event){api.send("/api/plants/"+id+"/care",obj("eventType" to event,"occurredAtUtc" to Instant.now().toString(),"notes" to null));revision++;advice=null}}
            }
            Section("Photo and observation"){
                PhotoChooser{photo=it;analysis=null}
                Action("Analyze plant photo",photo!=null){analysis=api.upload("/api/plants/analyze","image",jpegFromUri(ctx,photo!!),mapOf("plantName" to p.text("name"),"species" to p.text("species")))}
                analysis?.let{a->Text(a.text("summary"));a.strings("possibleIssues").forEach{Text(it)};a.strings("suggestedActions").forEach{Text(it)}}
                Input("Notes",notes,{notes=it});Input("Issue summary",issue,{issue=it})
                Action("Save observation",photo!=null||notes.isNotBlank()){
                    if(photo!=null)api.upload("/api/plants/"+id+"/observations","image",jpegFromUri(ctx,photo!!),mapOf("observedAtUtc" to Instant.now().toString(),"notes" to notes,"issueSummary" to issue))
                    else{
                        val body=okhttp3.MultipartBody.Builder().setType(okhttp3.MultipartBody.FORM).addFormDataPart("observedAtUtc",Instant.now().toString()).addFormDataPart("notes",notes).addFormDataPart("issueSummary",issue).build()
                        api.request("/api/plants/"+id+"/observations","POST",multipart=body)
                    }
                    photo=null;notes="";issue="";analysis=null;revision++
                }
            }
            Section("Care history"){detail.rows("careEvents").forEach{Text(it.text("eventType")+" · "+it.text("occurredAtUtc"))}}
            Section("Observations"){detail.rows("observations").forEach{Text(it.text("observedAtUtc")+" · "+it.text("notes")+" "+it.text("issueSummary"))}}
        }
        if(edit)EditorDialog("Edit plant",plantFields,p,{edit=false}){payload->api.request("/api/plants/"+id,"PUT",payload);revision++}
        if(delete)DeleteConfirm(p.text("name"),{delete=false}){api.request("/api/plants/"+id,"DELETE");back()}
    }
}
