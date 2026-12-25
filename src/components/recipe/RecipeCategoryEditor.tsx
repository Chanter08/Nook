import { useState } from "react";
import { getRecipeOptions, updateRecipeCategories } from "@/api/recipes";

export default function RecipeCategoryEditor({id, categories, onSaved}: {id:number; categories:string[]; onSaved:(categories:string[])=>void}) {
  const [open,setOpen]=useState(false);
  const [options,setOptions]=useState<string[]>([]);
  const [selected,setSelected]=useState<string[]>([]);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  async function edit(){
    setBusy(true);setError("");setSelected(categories);
    try {const data=await getRecipeOptions();setOptions([...new Set([...data.mealTypes,...categories])].sort());setOpen(true);}
    catch(e){setError(e instanceof Error?e.message:"Couldn't load categories.");}
    finally{setBusy(false);}
  }
  async function save(){
    setBusy(true);setError("");
    try {const saved=await updateRecipeCategories(id,selected);onSaved(saved);setOpen(false);}
    catch(e){setError(e instanceof Error?e.message:"Couldn't update categories.");}
    finally{setBusy(false);}
  }
  return <section className="mb-4">
    {!open?<button type="button" disabled={busy} onClick={()=>void edit()} className="min-h-10 text-sm font-medium text-emerald-800 dark:text-emerald-300">Edit categories</button>:
      <div className="nook-card space-y-3 rounded-2xl p-3">
        <p className="text-sm font-semibold">Recipe categories</p>
        <p className="text-xs text-stone-500 dark:text-stone-400">Bread, dough, sides, sauces and other components aren't selected as complete meals by the automatic planner.</p>
        <div className="flex flex-wrap gap-2">{options.map(c=><button type="button" key={c} disabled={busy} aria-pressed={selected.includes(c)} onClick={()=>setSelected(old=>old.includes(c)?old.filter(x=>x!==c):[...old,c])} className={"rounded-full px-3.5 py-2 text-sm "+(selected.includes(c)?"bg-emerald-900 text-white":"bg-fill")}>{c}</button>)}</div>
        <div className="flex gap-2"><button type="button" disabled={busy} onClick={()=>void save()} className="nook-primary min-h-10 rounded-full px-4 text-sm font-medium disabled:opacity-50">Save categories</button><button type="button" disabled={busy} onClick={()=>{setOpen(false);setError("");}} className="nook-fill min-h-10 rounded-full px-4 text-sm font-medium">Cancel</button></div>
      </div>}
    {error&&<p role="alert" className="mt-2 text-sm text-red-600 dark:text-red-300">{error}</p>}
  </section>;
}
