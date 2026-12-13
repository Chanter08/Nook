package com.argoe.nook.android

import androidx.compose.foundation.layout.*
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import org.json.JSONObject
import java.time.LocalDate

val mealTypes=listOf("Breakfast","Lunch","Dinner","Snack")
val cuisines=listOf("Italian","Mediterranean","Maltese","American","Mexican","Chinese","Japanese","Korean","Thai","Indian","Greek","Middle Eastern","French","British")
@Composable fun MealsScreen(){
    val api=LocalSession.current.api()
    var query by remember{mutableStateOf("")}
    Remote(load={api.list("/api/recipes")}){recipes,reload->
        Page {
            LinkRow("Weekly meal plan","Weekly plan")
            LinkRow("Auto-plan a week","Auto-plan")
            LinkRow("Discover recipes","Discover")
            LinkRow("New recipe","New recipe")
            Input("Search saved recipes",query,{query=it})
            TextButton(onClick=reload){Text("Refresh")}
            recipes.filter{it.text("name").contains(query,true)}.forEach{r->
                LinkRow(r.text("name"),"Recipe/"+r.id(),listOfNotNull(r.num("totalTimeMinutes")?.let{number(it)+" min"},r.num("calories")?.let{number(it)+" kcal"},r.num("proteinGrams")?.let{number(it)+" g protein"}).joinToString(" · "))
            }
        }
    }
}
@Composable fun RecipeScreen(id:Int){
    val api=LocalSession.current.api()
    var servings by remember{mutableIntStateOf(2)}
    var initialized by remember{mutableStateOf(false)}
    var checked by remember{mutableStateOf(setOf<Int>())}
    var step by remember{mutableIntStateOf(-1)}
    var schedule by remember{mutableStateOf(false)}
    var categoryEdit by remember{mutableStateOf(false)}
    var revision by remember{mutableIntStateOf(0)}
    var options by remember{mutableStateOf(emptyList<String>())}
    var categories by remember{mutableStateOf(setOf<String>())}
    var preview by remember{mutableStateOf<JSONObject?>(null)}
    var history by remember{mutableStateOf<List<JSONObject>?>(null)}
    var notice by remember{mutableStateOf("")}
    Remote(revision,load={api.get("/api/recipes/"+id)}){r,_->
        val steps=r.rows("steps")
        LaunchedEffect(r){if(!initialized){servings=r.optInt("servings",2).coerceIn(1,12);initialized=true}}
        Page {
            Text(r.text("name"),style=MaterialTheme.typography.headlineMedium)
            Text(r.text("description"))
            Text(r.strings("mealTypes").joinToString(" · "))
            Action("Edit categories"){options=api.get("/api/recipes/options").strings("mealTypes");categories=r.strings("mealTypes").toSet();categoryEdit=true}
            Section("Ingredients"){
                Row{Text("Servings: "+servings,Modifier.weight(1f));TextButton(onClick={servings=(servings-1).coerceAtLeast(1)}){Text("−")};TextButton(onClick={servings=(servings+1).coerceAtMost(12)}){Text("+")}}
                r.rows("ingredients").forEach{i->
                    Toggle(i.text("name")+" "+(i.num("quantity")?.let{number(it*servings/r.optInt("servings",1).coerceAtLeast(1))} ?: "")+" "+i.text("unit"),i.id() in checked,{keep->checked=if(keep)checked+i.id() else checked-i.id()})
                }
                Action("Add ingredients to shopping"){api.request("/api/shopping/from-recipe/"+id,"POST",obj("recipeIngredientIds" to arr(r.rows("ingredients").map{it.id()})));notice="Added original recipe quantities."}
            }
            Section("Cooking"){
                if(step>=0 && steps.isNotEmpty()){
                    Text("Step "+(step+1)+" of "+steps.size)
                    Text(steps[step].text("instruction"),style=MaterialTheme.typography.titleLarge)
                    Row{TextButton(onClick={step=(step-1).coerceAtLeast(0)}){Text("Previous")};TextButton(onClick={step=if(step+1>=steps.size)-1 else step+1}){Text(if(step+1==steps.size)"Finish" else "Next")}}
                }else{
                    steps.forEach{s->Text(s.text("stepNumber")+". "+s.text("instruction"))}
                    Button(onClick={step=0},enabled=steps.isNotEmpty()){Text("Start cooking guide")}
                }
                Action("Review pantry deductions"){preview=api.get("/api/recipes/"+id+"/cook/preview?servings="+servings)}
                Action("Cooking history"){history=api.list("/api/recipes/"+id+"/cooks")}
                Text("Completing the guide does not deduct stock. Confirm deductions separately.",style=MaterialTheme.typography.bodySmall)
            }
            Button(onClick={schedule=true},modifier=Modifier.fillMaxWidth()){Text("Schedule this meal")}
            if(notice.isNotEmpty()) Text(notice)
        }
    }
    if(categoryEdit)AlertDialog(onDismissRequest={categoryEdit=false},title={Text("Recipe categories")},text={Column(Modifier.heightIn(max=450.dp).verticalScroll(androidx.compose.foundation.rememberScrollState())){(options+categories).distinct().forEach{c->Toggle(c,c in categories,{on->categories=if(on)categories+c else categories-c})}}},confirmButton={Action("Save categories",categories.isNotEmpty()){api.request("/api/recipes/"+id+"/categories","PUT",obj("categories" to arr(categories)));categoryEdit=false;revision++}},dismissButton={TextButton(onClick={categoryEdit=false}){Text("Cancel")}})
    if(schedule) EditorDialog("Schedule meal",listOf(Field("date","Date YYYY-MM-DD",today(),type="date",required=true),Field("mealType","Meal","Dinner",mealTypes)),onDismiss={schedule=false}){p->p.put("recipeId",id);api.send("/api/meal-plan",p);notice="Meal scheduled."}
    preview?.let{p->CookingReview(id,servings,p,{preview=null}){notice=it;preview=null}}
    history?.let{rows->
        AlertDialog(onDismissRequest={history=null},title={Text("Cooking history")},text={Column{rows.forEach{record->
            Text(record.text("cookedAtUtc")+" · "+record.text("servings")+" servings")
            if(record.isNull("undoneAtUtc")) Action("Undo record "+record.id()){api.request("/api/recipes/cooks/"+record.id()+"/undo","POST");history=api.list("/api/recipes/"+id+"/cooks")}
        }}},confirmButton={TextButton(onClick={history=null}){Text("Close")}})
    }
}
@Composable fun CookingReview(id:Int,servings:Int,preview:JSONObject,close:()->Unit,done:(String)->Unit){
    val api=LocalSession.current.api()
    val ingredients=preview.rows("ingredients")
    val pantry=preview.rows("pantryItems")
    val choices=remember(preview){mutableStateMapOf<Int,Int>()}
    val quantities=remember(preview){mutableStateMapOf<Int,String>()}
    AlertDialog(onDismissRequest=close,title={Text("Confirm stock deductions")},text={
        Column(Modifier.heightIn(max=480.dp).verticalScroll(androidx.compose.foundation.rememberScrollState()),verticalArrangement=Arrangement.spacedBy(8.dp)){
            Text("Select only the stock you actually used. Quantity is in the pantry item's unit.")
            ingredients.forEach{i->
                val key=i.getInt("recipeIngredientId")
                Text(i.text("name")+" · "+i.text("requiredQuantity")+" "+i.text("unit"))
                val current=pantry.find{it.id()==choices[key]}
                val labels=listOf("Skip")+pantry.map{it.id().toString()+" · "+it.text("name")+" ("+it.text("unit")+")"}
                Choice("Pantry item",current?.let{it.id().toString()+" · "+it.text("name")+" ("+it.text("unit")+")"} ?: "Skip",labels){s->choices[key]=s.substringBefore(" · ").toIntOrNull()?:0}
                if((choices[key]?:0)>0) Input("Actual quantity",quantities[key].orEmpty(),{quantities[key]=it})
            }
        }
    },confirmButton={Action("Record cooking"){
        val items=ingredients.mapNotNull{i->
            val key=i.getInt("recipeIngredientId");val item=choices[key]?:0
            if(item==0)null else obj("recipeIngredientId" to key,"pantryItemId" to item,"quantity" to (quantities[key]?.toDoubleOrNull()?.takeIf{it.isFinite()&&it>0}?:error("Enter a positive quantity")))
        }
        require(items.isNotEmpty()){"Select at least one deduction."}
        val result=api.send("/api/recipes/"+id+"/cook",obj("servings" to servings,"mealPlanEntryId" to null,"items" to arr(items)))
        done("Recorded cooking #"+result.id())
    }},dismissButton={TextButton(onClick=close){Text("Cancel")}})
}
@Composable fun WeekScreen(){
    val api=LocalSession.current.api()
    var start by remember{mutableStateOf(LocalDate.now())}
    var revision by remember{mutableIntStateOf(0)}
    var move by remember{mutableStateOf<JSONObject?>(null)}
    var delete by remember{mutableStateOf<JSONObject?>(null)}
    Remote(revision.toString()+start,load={api.list("/api/meal-plan/week?start="+start)}){meals,reload->
        Page {
            Row{TextButton(onClick={start=start.minusWeeks(1)}){Text("‹ Week")};Text(start.toString(),Modifier.weight(1f));TextButton(onClick={start=start.plusWeeks(1)}){Text("Week ›")}}
            LinkRow("Auto-plan a week","Auto-plan")
            TextButton(onClick=reload){Text("Refresh")}
            (0..6).forEach{offset->
                val date=start.plusDays(offset.toLong()).toString()
                Section(date){
                    val entries=meals.filter{it.text("date")==date}
                    if(entries.isEmpty())Text("Nothing planned")
                    entries.forEach{meal->
                        val recipe=meal.getJSONObject("recipe")
                        LinkRow(recipe.text("name"),"Recipe/"+recipe.id(),meal.text("mealType")+" · "+meal.text("plannedServings","saved")+" servings")
                        Row{TextButton(onClick={move=meal}){Text("Move")};TextButton(onClick={delete=meal}){Text("Remove")}}
                    }
                }
            }
        }
    }
    move?.let{meal->EditorDialog("Move meal",listOf(Field("date","New date",meal.text("date"),type="date",required=true)),onDismiss={move=null}){p->api.request("/api/meal-plan/"+meal.id()+"/move","PATCH",p);revision++}}
    delete?.let{meal->DeleteConfirm("meal",{delete=null}){api.request("/api/meal-plan/"+meal.id(),"DELETE");revision++}}
}
fun slotKey(slot:JSONObject)=slot.text("date")+"|"+slot.text("mealType")
fun planSelection(slot:JSONObject):JSONObject {
    val s=slot.getJSONObject("suggestion")
    return obj("date" to slot.text("date"),"mealType" to slot.text("mealType"),"recipeId" to if(s.optJSONObject("webRecipe")!=null)0 else s.getInt("recipeId"),"externalId" to s.optJSONObject("webRecipe")?.text("externalId"),"servings" to s.getInt("servings"))
}
@Composable fun PlannerScreen(){
    val api=LocalSession.current.api()
    var start by remember{mutableStateOf(today())}
    var types by remember{mutableStateOf(setOf("Dinner"))}
    var servings by remember{mutableStateOf("2")}
    var mode by remember{mutableStateOf("balanced")}
    var missing by remember{mutableStateOf("5")}
    var maxMinutes by remember{mutableStateOf("")}
    var maxCalories by remember{mutableStateOf("")}
    var minProtein by remember{mutableStateOf("")}
    var dutyMinutes by remember{mutableStateOf("30")}
    var skip by remember{mutableStateOf(setOf<String>())}
    var duty by remember{mutableStateOf(setOf<String>())}
    var preferred by remember{mutableStateOf(cuisines.toSet())}
    var online by remember{mutableStateOf(true)}
    var staples by remember{mutableStateOf(true)}
    var repeats by remember{mutableStateOf(false)}
    var flexible by remember{mutableStateOf(true)}
    var draft by remember{mutableStateOf<JSONObject?>(null)}
    var selected by remember{mutableStateOf(setOf<String>())}
    var rejected by remember{mutableStateOf(setOf<String>())}
    var message by remember{mutableStateOf("")}
    var seed by remember{mutableIntStateOf(0)}
    suspend fun generate(reset:Boolean){
        val old=draft?.rows("slots").orEmpty()
        val excluded=if(reset)emptySet() else rejected+old.filter{slotKey(it) !in selected}.mapNotNull{it.optJSONObject("suggestion")?.text("name")}
        val keep=if(reset)emptyList() else old.filter{slotKey(it) in selected && it.optJSONObject("suggestion")!=null}.map(::planSelection)
        val count=servings.toIntOrNull()?.takeIf{it in 1..12}?:error("Servings must be 1–12")
        val max=missing.toIntOrNull()?.takeIf{it in 0..100}?:error("Invalid missing ingredient limit")
        val payload=obj("start" to LocalDate.parse(start).toString(),"mealTypes" to arr(types),"skipDates" to arr(skip),"dutyDates" to arr(duty),"servings" to count,"discoveryLevel" to mode,"preferredCuisines" to arr(preferred),"maxMissing" to max,"maxMinutes" to maxMinutes.toIntOrNull(),"maxCalories" to maxCalories.toIntOrNull(),"minProtein" to minProtein.toIntOrNull(),"dutyMaxMinutes" to (dutyMinutes.toIntOrNull()?:30),"includeOnline" to online,"assumeStaples" to staples,"allowRepeats" to repeats,"preferMissingLimit" to flexible,"seed" to ++seed,"withDetails" to true,"keepMeals" to arr(keep),"rejectedRecipeNames" to arr(excluded))
        val next=api.send("/api/meal-plan/weekly-draft",payload)
        draft=next;selected=next.rows("slots").filter{it.optJSONObject("suggestion")!=null}.map(::slotKey).toSet();rejected=excluded
    }
    Page {
        if(draft==null){
            Section("Preferences"){
                Input("Start YYYY-MM-DD",start,{start=it;skip=emptySet();duty=emptySet()})
                Input("Servings",servings,{servings=it})
                mealTypes.forEach{type->Toggle(type,type in types,{on->types=if(on)types+type else types-type})}
                Choice("Discovery",mode,listOf("familiar","balanced","adventurous")){mode=it}
                Input("Max missing ingredients",missing,{missing=it})
                Input("Max minutes (optional)",maxMinutes,{maxMinutes=it})
                Input("Max kcal (optional)",maxCalories,{maxCalories=it})
                Input("Min protein g (optional)",minProtein,{minProtein=it})
                Input("Duty-day maximum minutes",dutyMinutes,{dutyMinutes=it})
                Toggle("Include online recipes",online,{online=it});Toggle("Assume staples",staples,{staples=it});Toggle("Allow repeats",repeats,{repeats=it});Toggle("Flexible missing limit",flexible,{flexible=it})
            }
            Section("Days"){
                val date=runCatching{LocalDate.parse(start)}.getOrNull()
                if(date!=null)(0..6).forEach{offset->val d=date.plusDays(offset.toLong()).toString();Text(d);Toggle("Skip",d in skip,{on->skip=if(on)skip+d else skip-d;if(on)duty=duty-d});Toggle("Duty day",d in duty,{on->duty=if(on)duty+d else duty-d;if(on)skip=skip-d})}
            }
            Section("Preferred cuisines"){cuisines.forEach{c->Toggle(c,c in preferred,{on->preferred=if(on)preferred+c else preferred-c})}}
            Action("Generate week",types.isNotEmpty()){generate(true)}
        }else{
            val slots=draft!!.rows("slots")
            Text("Saved candidates: "+draft!!.text("savedCandidates")+" · Online: "+draft!!.text("onlineCandidates"))
            slots.forEach{slot->
                val s=slot.optJSONObject("suggestion")
                Section(slot.text("date")+" · "+slot.text("mealType")){
                    if(s==null)Text(slot.text("reason",slot.text("status")))else{
                        val key=slotKey(slot)
                        Toggle(s.text("name"),key in selected,{on->selected=if(on)selected+key else selected-key})
                        Text(s.text("servings")+" servings · "+s.text("availablePercent")+"% available")
                        Text("Missing: "+s.strings("missingIngredients").joinToString(", "))
                        if(s.strings("unverifiedIngredients").isNotEmpty())Text("Check: "+s.strings("unverifiedIngredients").joinToString(", "))
                        s.optJSONObject("webRecipe")?.let{web->
                            Text(web.text("sourceName")+" · "+web.text("license"))
                            web.optJSONObject("recipe")?.let{recipe->recipe.rows("ingredients").forEach{Text(it.text("name")+" "+it.text("quantity")+" "+it.text("unit"))};recipe.rows("steps").forEach{Text(it.text("instruction"))}}
                        }
                    }
                }
            }
            Action("Regenerate remaining"){generate(false)}
            Action("Regenerate all"){generate(true)}
            Action("Save selected meals",selected.isNotEmpty()){
                val result=api.send("/api/meal-plan/weekly-save",obj("start" to start,"entries" to arr(slots.filter{slotKey(it) in selected}.map(::planSelection))))
                message="Saved "+(result.optJSONArray("ids")?.length()?:0)+" meals";draft=null;selected=emptySet();rejected=emptySet()
            }
            TextButton(onClick={draft=null;selected=emptySet();rejected=emptySet()}){Text("Change preferences")}
        }
        if(message.isNotEmpty()) Text(message)
    }
}
@Composable fun RecipeEditor(){
    val api=LocalSession.current.api()
    val go=LocalNavigate.current
    var name by remember{mutableStateOf("")}
    var description by remember{mutableStateOf("")}
    var servings by remember{mutableStateOf("2")}
    var prep by remember{mutableStateOf("15")}
    var cook by remember{mutableStateOf("30")}
    var type by remember{mutableStateOf("Dinner")}
    var cuisine by remember{mutableStateOf("Mediterranean")}
    var ingredients by remember{mutableStateOf("")}
    var steps by remember{mutableStateOf("")}
    Page {
        Input("Name",name,{name=it});Input("Description",description,{description=it});Input("Servings",servings,{servings=it});Input("Prep minutes",prep,{prep=it});Input("Cook minutes",cook,{cook=it})
        Choice("Meal type",type,mealTypes){type=it};Choice("Cuisine",cuisine,cuisines){cuisine=it}
        OutlinedTextField(ingredients,{ingredients=it},Modifier.fillMaxWidth(),label={Text("Ingredients: name | quantity | unit, one per line")},minLines=4)
        OutlinedTextField(steps,{steps=it},Modifier.fillMaxWidth(),label={Text("Method: one step per line")},minLines=4)
        Action("Save recipe",name.isNotBlank()&&ingredients.isNotBlank()&&steps.isNotBlank()){
            val list=ingredients.lines().filter{it.isNotBlank()}.map{line->val parts=line.split("|").map{it.trim()};obj("name" to parts[0],"quantity" to parts.getOrNull(1)?.toDoubleOrNull(),"unit" to parts.getOrNull(2),"notes" to null)}
            val result=api.send("/api/recipes",obj("name" to name,"description" to description,"servings" to servings.toInt(),"prepTimeMinutes" to prep.toInt(),"cookTimeMinutes" to cook.toInt(),"mealTypes" to arr(listOf(type)),"cuisines" to arr(listOf(cuisine)),"ingredients" to arr(list),"steps" to arr(steps.lines().filter{it.isNotBlank()}.map{obj("instruction" to it)})))
            go("Recipe/"+result.id())
        }
    }
}
@Composable fun DiscoverScreen(){
    val api=LocalSession.current.api();val go=LocalNavigate.current
    var query by remember{mutableStateOf("")}
    var mode by remember{mutableStateOf("available")}
    var source by remember{mutableStateOf("all")}
    var online by remember{mutableStateOf(true)}
    var missing by remember{mutableStateOf("5")}
    var results by remember{mutableStateOf(emptyList<JSONObject>())}
    var unavailable by remember{mutableStateOf(emptyList<String>())}
    var detail by remember{mutableStateOf<JSONObject?>(null)}
    var offset by remember{mutableIntStateOf(0)}
    var saved by remember{mutableStateOf<Int?>(null)}
    suspend fun search(more:Boolean){
        val start=if(more)offset else 0
        val max=missing.toIntOrNull()?.takeIf{it in 0..100}?:error("Invalid missing ingredient limit")
        val response=api.get("/api/meal-plan/suggestions?date="+today()+"&today="+today()+"&mode="+mode+"&source="+source+"&maxMissing="+max+"&external="+online+"&q="+pathEncode(query)+"&offset="+start+"&withSources=true&includeNearMatches=true")
        val next=response.rows("results")
        results=if(more)(results+next).distinctBy{it.optJSONObject("webRecipe")?.text("externalId")?:"saved:"+it.text("recipeId")}else next
        offset=start+next.size;unavailable=response.strings("unavailableSources");detail=null;saved=null
    }
    Page {
        Section("Search and pantry matching"){
            Input("Recipe or ingredient",query,{query=it})
            Choice("Sort",mode,listOf("available","expiry","quick","variety","discover")){mode=it}
            Toggle("Include online recipes",online,{online=it})
            if(online)Choice("Source",source,listOf("all","everyday","open-corpus","forkue","publishers","unitools")){source=it}
            Input("Max missing ingredients",missing,{missing=it})
            Action("Find recipes"){search(false)}
            if(unavailable.isNotEmpty())Text("Unavailable sources: "+unavailable.joinToString(", "))
        }
        detail?.let{web->
            val recipe=web.optJSONObject("recipe")
            Section(recipe?.text("name")?:"Recipe review"){
                Text(web.text("sourceName")+" · "+web.text("license"))
                Text(web.text("sourceUrl"));Text(web.text("licenseUrl"));Text(web.text("attribution"))
                recipe?.rows("ingredients")?.forEach{Text(it.text("name")+" · "+it.text("quantity")+" "+it.text("unit"))}
                recipe?.rows("steps")?.forEach{Text(it.text("instruction"))}
                if(saved!=null)LinkRow("Open saved recipe","Recipe/"+saved)else if(web.optBoolean("canImport",true)&&recipe!=null&&recipe.rows("ingredients").isNotEmpty()&&recipe.rows("steps").isNotEmpty()){
                    Action("Save reviewed recipe"){
                        val payload=JSONObject(recipe.toString())
                        payload.put("description",recipe.text("description")+"\n\nRecipe data: "+web.text("sourceName")+" — "+web.text("sourceUrl")+" · "+web.text("license")+" ("+web.text("licenseUrl")+") · "+web.text("attribution")+" · "+web.text("externalId"))
                        saved=api.send("/api/recipes",payload).id()
                    }
                }else Text("Link-only source. Import unavailable.")
                TextButton(onClick={detail=null;saved=null}){Text("Close review")}
            }
        }
        results.forEach{r->
            val web=r.optJSONObject("webRecipe")
            Section(r.text("name")){
                if(web?.optBoolean("hasIngredientData",true)!=false){
                    Text(r.text("availablePercent")+"% available · "+r.text("servings")+" servings")
                    Text("Missing: "+r.strings("missingIngredients").joinToString(", "))
                    if(r.strings("unverifiedIngredients").isNotEmpty())Text("Check: "+r.strings("unverifiedIngredients").joinToString(", "))
                }
                if(web==null)LinkRow("Open recipe","Recipe/"+r.text("recipeId"))else{
                    Text(web.text("sourceName"))
                    Button(onClick={detail=web;saved=null}){Text("Review recipe")}
                }
            }
        }
        if(results.isNotEmpty())Action("Load more"){search(true)}
    }
}
