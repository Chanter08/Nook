import PageHeader from "@/components/PageHeader";
import { formatDay } from "@/lib/dates";
import { useEffect, useState } from "react";
import { Camera, ClipboardList, CloudRain, Leaf, Plus, Sprout, SunMedium, Trash2 } from "lucide-react";
import { useNavigate } from "react-router-dom";
import PlantGrowingConditions from "@/components/PlantGrowingConditions";
import { addBulkPlantCareEvent, analyzePlantPhoto, createPlant, deletePlant, getGardenWeather, getPlants } from "@/api/plants";
import { assetUrl } from "@/api/client";
import type { GardenWeatherContext, PlantAnalysis, PlantPayload, PlantSummary } from "@/types/plant";

const emptyPlant: PlantPayload = { name: "", species: "", variety: "", location: "", acquiredDate: null, notes: "", growingIn: null, rainExposure: null, sunExposure: null };
const careTypes = ["Watered", "Fed", "Pruned", "Repotted", "Treated", "Moved", "Other"];

function localDateTimeValue(date: Date) {
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}

export default function PlantsPage() {
  const navigate = useNavigate();
  const [plants, setPlants] = useState<PlantSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState<PlantPayload>(emptyPlant);
  const [error, setError] = useState<string | null>(null);
  const [weather, setWeather] = useState<GardenWeatherContext | null>(null);
  const [identifyImage, setIdentifyImage] = useState<File | null>(null);
  const [identification, setIdentification] = useState<PlantAnalysis | null>(null);
  const [identifying, setIdentifying] = useState(false);
  const [showBulkCare, setShowBulkCare] = useState(false);
  const [selectedPlantIds, setSelectedPlantIds] = useState<number[]>([]);
  const [bulkCareType, setBulkCareType] = useState("Watered");
  const [bulkCareNotes, setBulkCareNotes] = useState("");
  const [bulkCareOccurredAt, setBulkCareOccurredAt] = useState(() => localDateTimeValue(new Date()));
  const [bulkCareSaving, setBulkCareSaving] = useState(false);
  const [bulkCareError, setBulkCareError] = useState<string | null>(null);
  const [bulkCareSuccess, setBulkCareSuccess] = useState<string | null>(null);

  async function refresh() {
    try { setPlants(await getPlants()); setError(null); }
    catch (e) { setError(e instanceof Error ? e.message : "Couldn't load plants."); }
    finally { setLoading(false); }
  }

  useEffect(() => { void refresh(); void getGardenWeather().then(setWeather).catch(() => setWeather(null)); }, []);

  async function identifyPlant() {
    if (!identifyImage) return;

    setIdentifying(true);
    try {
      const result = await analyzePlantPhoto(
        identifyImage,
        form.name.trim(),
        form.species?.trim() || null,
      );

      setIdentification(result);
      setForm((current) => ({
        ...current,
        name: current.name.trim() || result.identification.commonName || "",
        species:
          current.species?.trim() ||
          result.identification.scientificName ||
          null,
        variety:
          current.variety?.trim() ||
          result.identification.variety ||
          null,
      }));
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't identify the plant.");
    } finally {
      setIdentifying(false);
    }
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    try {
      const result = await createPlant({
        ...form,
        species: form.species?.trim() || null,
        variety: form.variety?.trim() || null,
        location: form.location?.trim() || null,
        notes: form.notes?.trim() || null,
      });
      setShowForm(false);
      setForm(emptyPlant);
      setIdentifyImage(null);
      setIdentification(null);
      navigate(`/plants/${result.id}`);
    } catch (e) { setError(e instanceof Error ? e.message : "Couldn't add plant."); }
  }

  function openBulkCare() {
    setSelectedPlantIds([]);
    setBulkCareType("Watered");
    setBulkCareNotes("");
    setBulkCareOccurredAt(localDateTimeValue(new Date()));
    setBulkCareError(null);
    setBulkCareSuccess(null);
    setShowBulkCare(true);
  }

  function togglePlantSelection(id: number) {
    setSelectedPlantIds((current) =>
      current.includes(id) ? current.filter((selectedId) => selectedId !== id) : [...current, id],
    );
  }

  async function submitBulkCare(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (bulkCareSaving || selectedPlantIds.length === 0) return;

    const occurredAt = new Date(bulkCareOccurredAt);
    if (Number.isNaN(occurredAt.getTime())) {
      setBulkCareError("Choose a valid date and time.");
      return;
    }

    setBulkCareSaving(true);
    setBulkCareError(null);
    try {
      const result = await addBulkPlantCareEvent({
        plantIds: selectedPlantIds,
        eventType: bulkCareType,
        occurredAtUtc: occurredAt.toISOString(),
        notes: bulkCareNotes.trim() || null,
      });
      setShowBulkCare(false);
      setBulkCareSuccess(`${bulkCareType} logged for ${result.createdCount} ${result.createdCount === 1 ? "plant" : "plants"}.`);
      await refresh();
    } catch (e) {
      setBulkCareError(e instanceof Error ? e.message : "Couldn't save the care logs.");
    } finally {
      setBulkCareSaving(false);
    }
  }

  async function remove(event: React.MouseEvent, plant: PlantSummary) {
    event.stopPropagation();
    if (!confirm(`Remove ${plant.name} and its history?`)) return;
    try {
      await deletePlant(plant.id);
      await refresh();
    } catch (e) { setError(e instanceof Error ? e.message : "Couldn't remove the plant."); }
  }

  return (
    <main className="mx-auto min-h-dvh w-full max-w-4xl lg:max-w-none px-4 pb-28 pt-6 sm:px-6 lg:px-8 sm:pt-10">
      <PageHeader title="Plants" actions={<>
        {plants.length > 0 && <button type="button" onClick={openBulkCare} className="nook-fill flex h-11 items-center gap-2 rounded-full px-4 text-sm font-medium text-emerald-800 dark:text-emerald-300"><ClipboardList size={18} />Log care</button>}
        <button type="button" aria-label="Add plant" title="Add plant" onClick={() => { setShowForm(true); setIdentifyImage(null); setIdentification(null); }} className="nook-header-action nook-primary"><Plus size={22} /></button>
      </>} />

      {weather && (
        <section className="mb-6 rounded-3xl bg-sky-50 p-5 dark:bg-sky-400/[0.15]">
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-sky-700 dark:text-sky-300">Malta today</p>
              <p className="mt-1 text-xl font-semibold">{weather.today.temperatureMaxC.toFixed(0)}°C · {weather.today.rainProbabilityPercent.toFixed(0)}% rain</p>
            </div>
            {weather.rainNext48HoursMm >= 2 ? <CloudRain className="text-sky-700" size={28}/> : <SunMedium className="text-amber-600" size={28}/>}
          </div>
          <div className="mt-4 grid grid-cols-3 gap-2 text-center text-xs">
            <div className="rounded-2xl bg-white/70 p-3 dark:bg-white/[0.05]"><p className="text-lg font-semibold">{weather.rainNext48HoursMm.toFixed(1)}</p><p className="text-stone-500">mm next 48h</p></div>
            <div className="rounded-2xl bg-white/70 p-3 dark:bg-white/[0.05]"><p className="text-lg font-semibold">{weather.today.et0Mm.toFixed(1)}</p><p className="text-stone-500">ET₀ mm today</p></div>
            <div className="rounded-2xl bg-white/70 p-3 dark:bg-white/[0.05]"><p className="text-lg font-semibold">{weather.rainPast3DaysMm.toFixed(1)}</p><p className="text-stone-500">mm past 3d</p></div>
          </div>
          <p className="mt-3 text-xs text-stone-500 dark:text-stone-400">
            Compared with {weather.currentMonthBaseline.startYear}–{weather.currentMonthBaseline.endYear}: about {weather.currentMonthBaseline.averageMaxTemperatureC.toFixed(1)}°C average daily high, {weather.currentMonthBaseline.averageDailyRainMm.toFixed(1)} mm rain/day and {weather.currentMonthBaseline.averageDailyEt0Mm.toFixed(1)} mm ET₀/day this month.
          </p>
        </section>
      )}

      {error && <div className="mb-5 rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-700 dark:bg-red-400/10 dark:text-red-300">{error}</div>}
      {bulkCareSuccess && <div role="status" className="mb-5 rounded-2xl bg-emerald-50 px-4 py-3 text-sm text-emerald-900 dark:bg-emerald-400/10 dark:text-emerald-300">{bulkCareSuccess}</div>}
      {loading && <div className="nook-card rounded-3xl p-8 text-center text-sm text-stone-500">Loading plants...</div>}

      {!loading && plants.length === 0 && (
        <button onClick={() => { setShowForm(true); setIdentifyImage(null); setIdentification(null); }} className="w-full rounded-3xl bg-emerald-50 px-6 py-12 text-center dark:bg-emerald-400/[0.13]">
          <Sprout size={34} className="mx-auto text-emerald-700"/>
          <p className="mt-4 font-medium">Add your first plant</p>
          <p className="mt-1 text-sm text-stone-500">Start with one of the citrus plants or herbs and build its history from today.</p>
        </button>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
        {plants.map((plant) => (
          <article key={plant.id} onClick={() => navigate(`/plants/${plant.id}`)} className="nook-card group cursor-pointer overflow-hidden rounded-3xl">
            {plant.coverImageUrl ? (
              <img src={assetUrl(plant.coverImageUrl) ?? ""} alt="" className="h-44 w-full object-cover"/>
            ) : (
              <div className="flex h-44 items-center justify-center bg-emerald-50 dark:bg-emerald-400/[0.13]"><Leaf size={42} className="text-emerald-700"/></div>
            )}
            <div className="p-5">
              <div className="flex items-start justify-between gap-3">
                <div><h2 className="text-lg font-semibold">{plant.name}</h2><p className="text-sm text-stone-500 dark:text-stone-400">{[plant.species, plant.variety].filter(Boolean).join(" · ") || "Species not set"}</p></div>
                <button type="button" aria-label={`Delete ${plant.name}`} onClick={(e) => void remove(e, plant)} className="flex h-9 w-9 items-center justify-center rounded-full text-stone-500 hover:bg-red-50 hover:text-red-600"><Trash2 size={16}/></button>
              </div>
              <div className="mt-4 flex flex-wrap gap-2 text-xs text-stone-500">
                {plant.location && <span className="rounded-full bg-fill px-2.5 py-1">{plant.location}</span>}
                {plant.lastWateredAtUtc && <span className="rounded-full bg-blue-50 px-2.5 py-1 dark:bg-blue-400/10">Watered {formatDay(plant.lastWateredAtUtc)}</span>}
              </div>
            </div>
          </article>
        ))}
      </div>

      {showBulkCare && (
        <div className="fixed inset-0 z-[70] flex items-end bg-black/40 p-3 sm:items-center sm:justify-center" onMouseDown={() => { if (!bulkCareSaving) setShowBulkCare(false); }}>
          <form
            role="dialog"
            aria-modal="true"
            aria-labelledby="bulk-care-title"
            onSubmit={submitBulkCare}
            onMouseDown={(e) => e.stopPropagation()}
            className="max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-[2rem] bg-white p-6 shadow-2xl dark:bg-stone-900"
          >
            <h2 id="bulk-care-title" className="text-xl font-semibold">Log care for multiple plants</h2>
            <p className="mt-1 text-sm text-stone-500 dark:text-stone-400">
              Save the same care activity to each selected plant's individual history.
            </p>

            {bulkCareError && (
              <p role="alert" className="mt-4 rounded-2xl bg-red-50 p-3 text-sm text-red-700 dark:bg-red-400/10 dark:text-red-300">{bulkCareError}</p>
            )}

            <div className="mt-5">
              <div className="flex items-center justify-between gap-3">
                <p className="text-sm font-medium">Plants ({selectedPlantIds.length} selected)</p>
                <button
                  type="button"
                  className="text-sm font-medium text-emerald-800 dark:text-emerald-400"
                  onClick={() => setSelectedPlantIds(
                    selectedPlantIds.length === plants.length ? [] : plants.slice(0, 100).map((plant) => plant.id),
                  )}
                >
                  {selectedPlantIds.length === plants.length ? "Clear all" : "Select all"}
                </button>
              </div>
              <div className="nook-card mt-3 max-h-48 overflow-y-auto rounded-2xl">
                {plants.map((plant) => (
                  <label key={plant.id} className="flex cursor-pointer items-center gap-3 border-b border-line px-4 py-3 last:border-b-0">
                    <input
                      type="checkbox"
                      checked={selectedPlantIds.includes(plant.id)}
                      onChange={() => togglePlantSelection(plant.id)}
                      disabled={bulkCareSaving || (!selectedPlantIds.includes(plant.id) && selectedPlantIds.length >= 100)}
                      className="h-4 w-4 accent-emerald-800"
                    />
                    <span className="min-w-0">
                      <span className="block text-sm font-medium">{plant.name}</span>
                      {plant.location && <span className="block text-xs text-stone-500 dark:text-stone-400">{plant.location}</span>}
                    </span>
                  </label>
                ))}
              </div>
            </div>

            <div className="mt-5 grid gap-3 sm:grid-cols-2">
              <label className="grid gap-2 text-sm font-medium">
                Activity
                <select required value={bulkCareType} onChange={(e) => setBulkCareType(e.target.value)} disabled={bulkCareSaving} className="nook-field h-12 rounded-2xl px-3">
                  {careTypes.map((type) => <option key={type} value={type}>{type}</option>)}
                </select>
              </label>
              <label className="grid gap-2 text-sm font-medium">
                Date and time
                <input required type="datetime-local" value={bulkCareOccurredAt} onChange={(e) => setBulkCareOccurredAt(e.target.value)} disabled={bulkCareSaving} className="nook-field h-12 min-w-0 rounded-2xl px-3"/>
              </label>
            </div>

            <label className="mt-4 grid gap-2 text-sm font-medium">
              Notes (optional)
              <textarea value={bulkCareNotes} onChange={(e) => setBulkCareNotes(e.target.value)} disabled={bulkCareSaving} placeholder="e.g. watered thoroughly after checking soil" className="nook-field min-h-24 rounded-2xl p-4"/>
            </label>

            <div className="mt-5 flex justify-end gap-2">
              <button type="button" disabled={bulkCareSaving} onClick={() => setShowBulkCare(false)} className="rounded-full px-4 py-2.5 text-sm disabled:opacity-50">Cancel</button>
              <button type="submit" disabled={bulkCareSaving || selectedPlantIds.length === 0 || !bulkCareOccurredAt} className="rounded-full bg-emerald-900 px-5 py-2.5 text-sm font-medium text-white disabled:opacity-40 dark:bg-emerald-700">
                {bulkCareSaving ? "Saving..." : `Save to ${selectedPlantIds.length} ${selectedPlantIds.length === 1 ? "plant" : "plants"}`}
              </button>
            </div>
          </form>
        </div>
      )}

      {showForm && (
        <div className="fixed inset-0 z-[70] flex items-end bg-black/40 p-3 sm:items-center sm:justify-center" onMouseDown={() => setShowForm(false)}>
          <form onSubmit={submit} onMouseDown={(e) => e.stopPropagation()} className="max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-[2rem] bg-white p-6 shadow-2xl dark:bg-stone-900">
            <h2 className="text-xl font-semibold">Add plant</h2>

            <div className="mt-5 rounded-3xl bg-emerald-50 p-4 dark:bg-emerald-400/[0.13]">
              <div className="flex items-center gap-2">
                <Camera size={18} className="text-emerald-700 dark:text-emerald-400" />
                <p className="text-sm font-medium">Identify from a photo</p>
              </div>
              <p className="mt-1 text-xs text-stone-500 dark:text-stone-400">
                Nook can suggest the plant, scientific name and visible growing situation before you add it.
              </p>
              <label className="mt-3 flex cursor-pointer items-center gap-2 rounded-2xl bg-white px-4 py-3 text-sm dark:bg-white/[0.06]">
                <Plus size={16} />
                {identifyImage ? identifyImage.name : "Choose plant photo"}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={(e) => {
                    setIdentifyImage(e.target.files?.[0] ?? null);
                    setIdentification(null);
                  }}
                />
              </label>
              {identifyImage && (
                <button
                  type="button"
                  onClick={() => void identifyPlant()}
                  disabled={identifying}
                  className="nook-fill mt-2 min-h-11 w-full rounded-full text-sm font-medium text-emerald-800 disabled:opacity-40 dark:text-emerald-300"
                >
                  {identifying ? "Identifying..." : "Identify plant & situation"}
                </button>
              )}
              {identification && (
                <div className="mt-3 rounded-2xl bg-white/80 p-3 text-xs dark:bg-white/[0.05]">
                  <p className="font-semibold text-stone-900 dark:text-stone-100">
                    {identification.identification.commonName ?? "Plant uncertain"}
                    {identification.identification.scientificName
                      ? ` · ${identification.identification.scientificName}`
                      : ""}
                  </p>
                  <p className="mt-1 text-stone-500 dark:text-stone-400">
                    {Math.round(identification.identification.confidence * 100)}% confidence
                    {identification.identification.variety
                      ? ` · likely ${identification.identification.variety}`
                      : ""}
                  </p>
                  <p className="mt-2 text-stone-600 dark:text-stone-300">
                    {identification.situation.setting} · {identification.situation.growingIn} · {identification.situation.apparentLight}
                  </p>
                  <p className="mt-1 text-stone-500 dark:text-stone-400">
                    {identification.situation.visibleCondition}
                  </p>
                </div>
              )}
            </div>

            <div className="mt-5 grid gap-3 sm:grid-cols-2">
              <input required placeholder="Name *" value={form.name} onChange={e => setForm({...form,name:e.target.value})} className="nook-field h-12 rounded-2xl px-4"/>
              <input placeholder="Species" value={form.species ?? ""} onChange={e => setForm({...form,species:e.target.value})} className="nook-field h-12 rounded-2xl px-4"/>
              <input placeholder="Variety" value={form.variety ?? ""} onChange={e => setForm({...form,variety:e.target.value})} className="nook-field h-12 rounded-2xl px-4"/>
              <input placeholder="Location e.g. terrace" value={form.location ?? ""} onChange={e => setForm({...form,location:e.target.value})} className="nook-field h-12 rounded-2xl px-4"/>
              <label className="grid gap-1 text-xs font-medium text-stone-500">Date acquired (optional)
                <input type="date" value={form.acquiredDate ?? ""} onChange={e => setForm({...form,acquiredDate:e.target.value || null})} className="nook-field font-normal h-12 rounded-2xl px-4 sm:col-span-2"/>
              </label>
              <textarea placeholder="Notes" value={form.notes ?? ""} onChange={e => setForm({...form,notes:e.target.value})} className="nook-field min-h-24 rounded-2xl p-4 sm:col-span-2"/>
            </div>
            <PlantGrowingConditions value={form} onChange={(patch) => setForm((current) => ({ ...current, ...patch }))} />
            <div className="mt-5 flex justify-end gap-2"><button type="button" onClick={() => { setShowForm(false); setIdentifyImage(null); setIdentification(null); }} className="rounded-full px-4 py-2.5 text-sm">Cancel</button><button className="rounded-full bg-emerald-900 px-5 py-2.5 text-sm font-medium text-white dark:bg-emerald-700">Add plant</button></div>
          </form>
        </div>
      )}
    </main>
  );
}
