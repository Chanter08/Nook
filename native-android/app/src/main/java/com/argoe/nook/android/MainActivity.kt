package com.argoe.nook.android

import android.os.Bundle
import android.content.Intent
import android.content.Context
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.compose.BackHandler
import androidx.activity.enableEdgeToEdge
import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.foundation.Image
import androidx.compose.ui.res.painterResource
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.Alignment
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.dp
import androidx.compose.ui.platform.LocalContext
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.launch
import org.json.JSONObject

class MainActivity : ComponentActivity() {
    internal val fileChooser by lazy { NookFileChooser(this) }
    private var pushRoute by mutableStateOf<String?>(null)
    private fun readPushRoute(intent:Intent){
        pushRoute=if(intent.action=="com.argoe.nook.android.SETTINGS")"Reminders" else intent.getStringExtra("nookPushRoute")?.takeIf{it in setOf("Weekly plan","Chores","Pantry","Calendar","Reminders")}
        intent.removeExtra("nookPushRoute")
    }
    override fun onDestroy(){fileChooser.cancel();super.onDestroy()}
    override fun onNewIntent(intent:Intent){super.onNewIntent(intent);setIntent(intent);readPushRoute(intent)}
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        fileChooser // register the activity result before STARTED
        readPushRoute(intent)
        enableEdgeToEdge()
        setContent {
            MaterialTheme(colorScheme = if (isSystemInDarkTheme()) darkColorScheme(primary=Color(0xFFA4F4CF)) else lightColorScheme(primary=Color(0xFF006045),surface=Color(0xFFF5F5F4))) {
                SharedNookApp(this,pushRoute){pushRoute=null}
            }
        }
    }
}

class Session(context: Context) {
    val preferences = context.getSharedPreferences("nook-native", Context.MODE_PRIVATE)
    var address by mutableStateOf(preferences.getString("server","").orEmpty())
        private set
    fun api() = NookApi(address)
    suspend fun connect(raw: String) {
        val api = NookApi(raw)
        api.get("/api/pantry").getJSONArray("items")
        address = api.origin.toString()
        preferences.edit().putString("server",address).apply()
    }
    fun disconnect() {
        preferences.edit().remove("server").apply()
        address = ""
    }
}

val LocalSession = staticCompositionLocalOf<Session> { error("Session missing") }
val LocalNavigate = staticCompositionLocalOf<(String)->Unit> { error("Navigation missing") }
val LocalBack = staticCompositionLocalOf<()->Unit> { {} }

@OptIn(ExperimentalMaterial3Api::class)
@Composable fun NookApp(pushRoute:String?=null,consumePush:()->Unit={}) {
    val context = LocalContext.current
    val session = remember { Session(context.applicationContext) }
    val stack = remember(session.address) { mutableStateListOf("Home") }
    LaunchedEffect(pushRoute,session.address){
        if(pushRoute!=null){if(session.address.isNotEmpty()){stack.clear();stack.add("Home");stack.add(pushRoute)};consumePush()}
    }
    val route = stack.last()
    val tabs = listOf("Home","Meals","Pantry","Shopping","Household")
    val icons = listOf(Icons.Default.Home,Icons.Default.List,Icons.Default.Menu,Icons.Default.ShoppingCart,Icons.Default.Person)
    val go: (String)->Unit = { target -> stack.add(target) }
    val back: ()->Unit = { if (stack.size>1) stack.removeAt(stack.lastIndex) }
    BackHandler(stack.size>1,onBack=back)
    CompositionLocalProvider(LocalSession provides session,LocalNavigate provides go,LocalBack provides back) {
        Scaffold(
            topBar = { TopAppBar(title={ Text(if(session.address.isEmpty()) "Welcome to Nook" else route.substringBefore("/").replace("Recipe","Recipe").replace("Plant","Plant")) },
                navigationIcon={ if(stack.size>1) IconButton(onClick=back){ Icon(Icons.Default.ArrowBack,"Back") } }) },
            bottomBar = {
                if(session.address.isNotEmpty()) NavigationBar {
                    tabs.forEachIndexed { index,tab ->
                        NavigationBarItem(selected=stack.first()==tab,onClick={stack.clear();stack.add(tab)},icon={ Icon(icons[index],tab) },label={ Text(tab) })
                    }
                }
            }
        ) { padding ->
            Box(Modifier.fillMaxSize().padding(padding)) {
                if(session.address.isEmpty()) SetupScreen()
                else key(route) {
                    when {
                        route=="Home" -> HomeScreen()
                        route=="Meals" -> MealsScreen()
                        route=="Pantry" -> PantryScreen()
                        route=="Shopping" -> ShoppingScreen()
                        route=="Household" -> HouseholdScreen()
                        route=="Weekly plan" -> WeekScreen()
                        route=="Auto-plan" -> PlannerScreen()
                        route=="Discover" -> DiscoverScreen()
                        route=="New recipe" -> RecipeEditor()
                        route=="Receipt" -> ReceiptScreen()
                        route=="Finances" || route.startsWith("Finances/") -> FinanceScreen(route.substringAfter("/", "").toIntOrNull())
                        route=="Utilities" -> UtilitiesScreen()
                        route=="Chores" -> CrudScreen(choresSpec)
                        route=="Maintenance" -> CrudScreen(maintenanceSpec)
                        route=="Plants" -> PlantsScreen()
                        route=="Calendar" -> CalendarScreen()
                        route=="Reminders" -> ReminderScreen()
                        route.startsWith("Recipe/") -> RecipeScreen(route.substringAfter("/").toInt())
                        route.startsWith("Plant/") -> PlantScreen(route.substringAfter("/").toInt())
                        else -> Text("Screen not found")
                    }
                }
            }
        }
    }
}

@Composable fun Page(content: @Composable ColumnScope.()->Unit) {
    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(16.dp),verticalArrangement=Arrangement.spacedBy(12.dp),content=content)
}
@Composable fun Section(title: String, content: @Composable ColumnScope.()->Unit) {
    ElevatedCard(Modifier.fillMaxWidth()) {
        Column(Modifier.padding(16.dp),verticalArrangement=Arrangement.spacedBy(8.dp)) {
            Text(title,style=MaterialTheme.typography.titleMedium)
            content()
        }
    }
}
@Composable fun Input(label:String,value:String,onChange:(String)->Unit,enabled:Boolean=true) {
    OutlinedTextField(value,onChange,Modifier.fillMaxWidth(),label={Text(label)},singleLine=true,enabled=enabled)
}
@Composable fun Toggle(label:String,checked:Boolean,onChange:(Boolean)->Unit,enabled:Boolean=true) {
    Row(Modifier.fillMaxWidth(),verticalAlignment=Alignment.CenterVertically) {
        Text(label,Modifier.weight(1f)); Switch(checked,onChange,enabled=enabled)
    }
}
@Composable fun Choice(label:String,value:String,options:List<String>,onChange:(String)->Unit) {
    var expanded by remember { mutableStateOf(false) }
    Box {
        OutlinedButton(onClick={expanded=true},modifier=Modifier.fillMaxWidth()) { Text(label + ": " + value.ifBlank{"Select"}) }
        DropdownMenu(expanded,{expanded=false}) { options.forEach { option -> DropdownMenuItem(text={Text(option.ifBlank{"All"})},onClick={onChange(option);expanded=false}) } }
    }
}
@Composable fun Action(label:String,enabled:Boolean=true,onClick:suspend ()->Unit) {
    val scope=rememberCoroutineScope()
    var busy by remember { mutableStateOf(false) }
    var failure by remember { mutableStateOf<String?>(null) }
    Button(onClick={busy=true;scope.launch{
        try { onClick() } catch(c:CancellationException){throw c} catch(e:Exception){failure=e.message ?: "Request failed"} finally{busy=false}
    }},enabled=enabled&&!busy,modifier=Modifier.fillMaxWidth()) { Text(if(busy) "Working…" else label) }
    failure?.let { error -> AlertDialog(onDismissRequest={failure=null},title={Text("Nook")},text={Text(error)},confirmButton={TextButton(onClick={failure=null}){Text("OK")}}) }
}
@Composable fun LinkRow(label:String,target:String,subtitle:String="") {
    val go=LocalNavigate.current
    OutlinedButton(onClick={go(target)},modifier=Modifier.fillMaxWidth()) {
        Column(Modifier.weight(1f)) { Text(label); if(subtitle.isNotEmpty()) Text(subtitle,style=MaterialTheme.typography.bodySmall) }
        Text("›")
    }
}
@Composable fun <T> Remote(revision:Any=0,load:suspend ()->T,content:@Composable (T,()->Unit)->Unit) {
    var refresh by remember { mutableIntStateOf(0) }
    var data by remember { mutableStateOf<T?>(null) }
    var error by remember { mutableStateOf<String?>(null) }
    LaunchedEffect(revision,refresh) {
        try { data=load();error=null } catch(c:CancellationException){throw c} catch(e:Exception){error=e.message ?: "Request failed"}
    }
    Column(Modifier.fillMaxSize()) {
        error?.let { Text(it,Modifier.padding(12.dp),color=MaterialTheme.colorScheme.error); TextButton(onClick={refresh++}){Text("Retry")} }
        val value=data
        if(value!=null) content(value){refresh++}
        else if(error==null) Box(Modifier.fillMaxSize(),contentAlignment=Alignment.Center){CircularProgressIndicator()}
    }
}
@Composable fun SetupScreen() {
    val session=LocalSession.current
    var raw by remember { mutableStateOf("") }
    Page {
        Image(painterResource(R.drawable.nook_brand_mark),contentDescription="Nook",modifier=Modifier.size(64.dp).align(Alignment.CenterHorizontally))
        Text("Your home, in your pocket.",style=MaterialTheme.typography.headlineMedium)
        Text("Connect to your existing Nook server. All household data stays on that server.")
        Input("HTTPS server address",raw,{raw=it})
        Action("Connect to Nook",raw.isNotBlank()){session.connect(raw)}
        Text("Use a trusted private LAN or Tailscale HTTPS endpoint with a valid certificate. The current backend is not account-authenticated. Never expose it directly to the public internet.",style=MaterialTheme.typography.bodySmall)
    }
}
@Composable fun HomeScreen() {
    val api=LocalSession.current.api()
    Page {
        Text("Our home",style=MaterialTheme.typography.headlineLarge)
        Text(today(),style=MaterialTheme.typography.bodyMedium)
        Section("Today & upcoming") {
            LinkRow("Weekly meal plan","Weekly plan")
            LinkRow("Auto-plan a week","Auto-plan")
            LinkRow("Calendar","Calendar")
            LinkRow("Chores","Chores")
        }
        Section("Your household") {
            LinkRow("Pantry","Pantry")
            LinkRow("Shopping list","Shopping")
            LinkRow("Finances","Finances")
            LinkRow("Utilities","Utilities")
            LinkRow("Plants","Plants")
            LinkRow("Maintenance","Maintenance")
        }
    }
}
@Composable fun HouseholdScreen() {
    val session=LocalSession.current
    val ctx=LocalContext.current
    var confirm by remember { mutableStateOf(false) }
    Page {
        Section("Manage") {
            listOf("Finances","Utilities","Plants","Chores","Maintenance","Calendar","Reminders").forEach { LinkRow(it,it) }
        }
        Section("Connection") {
            Text(session.address)
            OutlinedButton(onClick={confirm=true},enabled=!session.preferences.contains("pushId")){Text("Change server")}
            if(session.preferences.contains("pushId"))Text("Disable server push in Reminders before changing servers.")
            Text("Native Android preview · 0.1.0",style=MaterialTheme.typography.bodySmall)
        }
    }
    if(confirm) AlertDialog(onDismissRequest={confirm=false},title={Text("Disconnect?")},text={Text("Your household data remains on the server. Local reminders will be disabled.")},confirmButton={TextButton(onClick={cancelReminders(ctx);session.disconnect();confirm=false}){Text("Disconnect")}},dismissButton={TextButton(onClick={confirm=false}){Text("Cancel")}})
}
@Composable fun CalendarScreen() {
    val api=LocalSession.current.api()
    Remote(load={api.list("/api/calendar/upcoming")}) { events,reload ->
        Page {
            TextButton(onClick=reload){Text("Refresh")}
            if(events.isEmpty()) Text("No upcoming events")
            events.forEach { e -> Section(e.text("title")){Text(e.text("start"));Text(e.text("end"))} }
        }
    }
}
