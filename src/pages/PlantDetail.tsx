import { formatDay, formatDayTime } from "@/lib/dates";
import { useCallback, useEffect, useState } from "react";
import { ChevronLeft, Camera, CloudRain, Droplets, Leaf, Plus } from "lucide-react";
import { Link, useNavigate, useParams } from "react-router-dom";
import PlantGrowingConditions from "@/components/PlantGrowingConditions";
import { addPlantCareEvent, addPlantObservation, analyzePlantPhoto, deletePlant, getPlant, getPlantAdvice, updatePlant } from "@/api/plants";
import { assetUrl } from "@/api/client";
import type { PlantAnalysis, PlantCareAdvice, PlantDetailResponse, PlantPayload } from "@/types/plant";

const careTypes = ["Watered", "Fed", "Pruned", "Repotted", "Treated", "Moved", "Other"];

export default function PlantDetailPage() {
  const { id } = useParams();
  const plantId = Number(id);
  const navigate = useNavigate();
  const [data, setData] = useState<PlantDetailResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notes, setNotes] = useState("");
  const [issueSummary, setIssueSummary] = useState("");
  const [image, setImage] = useState<File | null>(null);
  const [careType, setCareType] = useState("Watered");
  const [careNotes, setCareNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [analysis, setAnalysis] = useState<PlantAnalysis | null>(null);
  const [advice, setAdvice] = useState<PlantCareAdvice | null>(null);
  const [applyingIdentification, setApplyingIdentification] = useState(false);
  const [editingProfile, setEditingProfile] = useState(false);
  const [profileForm, setProfileForm] = useState<PlantPayload | null>(null);
  const [savingProfile, setSavingProfile] = useState(false);

  const refresh = useCallback(async () => {
    try { setData(await getPlant(plantId)); setError(null); }
    catch (e) { setError(e instanceof Error ? e.message : "Couldn't load plant."); }
  }, [plantId]);
  const refreshAdvice = useCallback(async () => {
    try { setAdvice(await getPlantAdvice(plantId)); }
    catch { setAdvice(null); }
  }, [plantId]);

  useEffect(() => { if (Number.isFinite(plantId)) { void refresh(); void refreshAdvice(); } }, [plantId, refresh, refreshAdvice]);

  async function saveObservation(event: React.FormEvent) {
    event.preventDefault(); setSaving(true);
    try {
      await addPlantObservation(plantId, { notes, issueSummary, image });
      setNotes(""); setIssueSummary(""); setImage(null); await refresh(); await refreshAdvice();
    } catch (e) { setError(e instanceof Error ? e.message : "Couldn't save observation."); }
    finally { setSaving(false); }
  }

  async function analyzePhoto() {
    if (!image) return;
    setAnalyzing(true);
    try {
      const result = await analyzePlantPhoto(image, plant.name, plant.species);
      setAnalysis(result);
      setIssueSummary((result.possibleIssues.join("; ") || result.summary).slice(0, 500));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't analyze plant photo.");
    } finally {
      setAnalyzing(false);
    }
  }

  async function applyIdentification() {
    if (!analysis) return;

    setApplyingIdentification(true);
    try {
      await updatePlant(plantId, {
        name: plant.name,
        species: analysis.identification.scientificName ?? plant.species,
        variety: analysis.identification.variety ?? plant.variety,
        location: plant.location,
        acquiredDate: plant.acquiredDate,
        notes: plant.notes,
        growingIn: plant.growingIn,
        rainExposure: plant.rainExposure,
        sunExposure: plant.sunExposure,
      });
      await refresh();
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't apply identification.");
    } finally {
      setApplyingIdentification(false);
    }
  }

  function openProfileEditor() {
    if (!data) return;
    const plant = data.plant;
    setProfileForm({
      name: plant.name,
      species: plant.species,
      variety: plant.variety,
      location: plant.location,
      acquiredDate: plant.acquiredDate,
      notes: plant.notes,
      growingIn: plant.growingIn,
      rainExposure: plant.rainExposure,
      sunExposure: plant.sunExposure,
    });
    setEditingProfile(true);
  }

  async function saveProfile(event: React.FormEvent) {
    event.preventDefault();
    if (!profileForm || savingProfile) return;
    setSavingProfile(true);
    try {
      await updatePlant(plantId, profileForm);
      setEditingProfile(false);
      setProfileForm(null);
      await refresh();
      await refreshAdvice();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't update plant details.");
    } finally {
      setSavingProfile(false);
    }
  }

  async function remove() {
    if (!data || !window.confirm(`Remove ${data.plant.name} and its history?`)) return;
    setSavingProfile(true);
    try { await deletePlant(plantId); navigate("/plants", { replace: true }); }
    catch (e) { setError(e instanceof Error ? e.message : "Couldn't remove the plant."); setSavingProfile(false); setEditingProfile(false); }
  }

  async function saveCare(event: React.FormEvent) {
    event.preventDefault(); setSaving(true);
    try { await addPlantCareEvent(plantId, { eventType: careType, notes: careNotes.trim() || null }); setCareNotes(""); await refresh(); await refreshAdvice(); }
    catch (e) { setError(e instanceof Error ? e.message : "Couldn't save care event."); }
    finally { setSaving(false); }
  }

  if (!data) return <main className="p-8 pb-28">{error ?? "Loading plant..."}</main>;
  const { plant } = data;

  return (
    <main className="mx-auto min-h-dvh w-full max-w-4xl px-4 pb-28 pt-6 sm:px-6 sm:pt-10">
      <Link to="/plants" className="-ml-1.5 mb-1 inline-flex min-h-11 items-center gap-0.5 pr-3 text-[17px] text-emerald-800 dark:text-emerald-300"><ChevronLeft size={24} aria-hidden="true" />Plants</Link>

      <header className="nook-card overflow-hidden rounded-3xl">
        {plant.coverImageUrl && <img src={assetUrl(plant.coverImageUrl) ?? ""} alt="" className="h-60 w-full object-cover"/>}
        <div className="p-5">
          <h1 className="nook-title">{plant.name}</h1>
          <p className="mt-1 text-[15px] text-stone-500 dark:text-stone-400">{[plant.species, plant.variety].filter(Boolean).join(" · ") || "Plant profile"}</p>
          {(plant.location || plant.notes) && <p className="mt-3 text-sm">{[plant.location, plant.notes].filter(Boolean).join(" · ")}</p>}
        </div>
      </header>

      <button type="button" onClick={openProfileEditor} className="nook-fill mt-3 min-h-11 rounded-full px-4 text-sm font-medium text-emerald-800 dark:text-emerald-300">
        Edit plant
      </button>
      {error && <div className="mt-5 rounded-2xl bg-red-50 p-4 text-sm text-red-700">{error}</div>}

      {editingProfile && profileForm && (
        <div className="fixed inset-0 z-[70] flex items-end bg-black/40 p-3 sm:items-center sm:justify-center" onMouseDown={() => { if (!savingProfile) setEditingProfile(false); }}>
          <form
            role="dialog"
            aria-modal="true"
            aria-labelledby="edit-plant-profile-title"
            onSubmit={saveProfile}
            onMouseDown={(event) => event.stopPropagation()}
            className="max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-[2rem] bg-white p-6 shadow-2xl dark:bg-stone-900"
          >
            <h2 id="edit-plant-profile-title" className="text-xl font-semibold">Edit plant profile</h2>
            <p className="mt-1 text-sm text-stone-500 dark:text-stone-400">Better growing conditions mean more useful recommendations.</p>
            <div className="mt-5 grid gap-3 sm:grid-cols-2">
              <input required aria-label="Plant name" value={profileForm.name} onChange={(e) => setProfileForm({ ...profileForm, name: e.target.value })} placeholder="Name" className="nook-field h-12 rounded-2xl px-4" />
              <input aria-label="Species" value={profileForm.species ?? ""} onChange={(e) => setProfileForm({ ...profileForm, species: e.target.value || null })} placeholder="Species" className="nook-field h-12 rounded-2xl px-4" />
              <input aria-label="Variety" value={profileForm.variety ?? ""} onChange={(e) => setProfileForm({ ...profileForm, variety: e.target.value || null })} placeholder="Variety" className="nook-field h-12 rounded-2xl px-4" />
              <input aria-label="Location" value={profileForm.location ?? ""} onChange={(e) => setProfileForm({ ...profileForm, location: e.target.value || null })} placeholder="Location" className="nook-field h-12 rounded-2xl px-4" />
              <textarea aria-label="Plant notes" value={profileForm.notes ?? ""} onChange={(e) => setProfileForm({ ...profileForm, notes: e.target.value || null })} placeholder="Notes" className="nook-field min-h-20 rounded-2xl p-3 sm:col-span-2" />
            </div>
            <PlantGrowingConditions value={profileForm} onChange={(patch) => setProfileForm((current) => current ? { ...current, ...patch } : null)} disabled={savingProfile} />
            <div className="mt-5 flex justify-end gap-2">
              <button type="button" disabled={savingProfile} onClick={() => void remove()} className="mr-auto min-h-11 px-2 text-sm font-medium text-red-700 disabled:opacity-40 dark:text-red-300">Delete plant</button>
              <button type="button" disabled={savingProfile} onClick={() => setEditingProfile(false)} className="rounded-full px-4 py-2.5 text-sm">Cancel</button>
              <button disabled={savingProfile} className="rounded-full bg-emerald-900 px-5 py-2.5 text-sm font-medium text-white disabled:opacity-40 dark:bg-emerald-700">{savingProfile ? "Saving..." : "Save changes"}</button>
            </div>
          </form>
        </div>
      )}

      {advice && (
        <section className={`mt-6 rounded-3xl p-5 ${advice.action === "skip" ? "bg-sky-50 dark:bg-sky-400/[0.15]" : "bg-emerald-50 dark:bg-emerald-400/[0.15]"}`}>
          <div className="flex items-start gap-3">
            <div className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/70 dark:bg-white/[0.07]"><CloudRain size={20} className="text-emerald-800 dark:text-emerald-300"/></div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-emerald-800 dark:text-emerald-300">Today's care advice</p>
              <h2 className="mt-1 text-xl font-semibold">{advice.title}</h2>
              <p className="mt-2 text-sm text-stone-700 dark:text-stone-300">{advice.summary}</p>
              <p className="mt-2 text-xs text-stone-500 dark:text-stone-400">{advice.climateComparison}</p>
            </div>
          </div>
          {advice.reasons.length > 0 && <ul className="mt-4 list-disc space-y-1 pl-5 text-xs text-stone-600 dark:text-stone-400">{advice.reasons.map(reason => <li key={reason}>{reason}</li>)}</ul>}
          <div className="mt-4 rounded-2xl bg-white/70 p-3 text-xs leading-relaxed text-stone-600 dark:bg-white/[0.05] dark:text-stone-300">
            <p className="mb-1 font-semibold">Care guidance · {advice.careGroup}</p>
            {advice.routineGuidance}
          </div>
          {advice.quickChecks.length > 0 && (
            <div className="mt-4">
              <h3 className="text-sm font-semibold">What to check next</h3>
              <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-stone-700 dark:text-stone-300">
                {advice.quickChecks.map((check) => <li key={check}>{check}</li>)}
              </ul>
            </div>
          )}
          {advice.missingProfileInfo.length > 0 && (
            <button type="button" onClick={openProfileEditor} className="mt-4 w-full rounded-2xl bg-white/80 p-3 text-left text-xs text-emerald-900 dark:bg-white/10 dark:text-emerald-200">
              <strong>Improve this advice:</strong> Set {advice.missingProfileInfo.join(", ").toLowerCase()} in this plant's profile.
            </button>
          )}
        </section>
      )}

      <section className="mt-6 grid gap-4 lg:grid-cols-2">
        <form onSubmit={saveObservation} className="nook-card rounded-3xl p-5">
          <div className="flex items-center gap-2"><Camera size={19} className="text-emerald-700"/><h2 className="font-semibold">Progress check</h2></div>
          <p className="mt-1 text-xs text-stone-500">Add a photo and notes so you can compare how the plant changes over time.</p>
          <textarea maxLength={1500} value={notes} onChange={e=>setNotes(e.target.value)} aria-label="What changed" placeholder="What changed? New growth, yellow leaves, pests..." className="nook-field mt-4 min-h-24 w-full rounded-2xl p-3"/>
          <input maxLength={500} value={issueSummary} onChange={e=>setIssueSummary(e.target.value)} aria-label="Possible issue" placeholder="Possible issue (optional)" className="nook-field mt-2 h-11 w-full rounded-2xl px-3"/>
          <label className="nook-fill mt-3 flex cursor-pointer items-center gap-2 rounded-2xl px-4 py-3 text-sm"><Plus size={16}/>{image ? image.name : "Choose photo"}<input type="file" accept="image/jpeg,image/png,image/webp" onChange={e=>{setImage(e.target.files?.[0] ?? null); setAnalysis(null);}} className="hidden"/></label>
          {image && <button type="button" onClick={() => void analyzePhoto()} disabled={analyzing} className="nook-fill mt-2 min-h-11 w-full rounded-full text-sm font-medium text-emerald-800 disabled:opacity-40 dark:text-emerald-400">{analyzing ? "Checking photo..." : "Check plant health"}</button>}
          {analysis && (
            <div className={`mt-3 rounded-2xl p-4 text-sm ${analysis.status === "healthy" ? "bg-emerald-50 text-emerald-950 dark:bg-emerald-400/10 dark:text-emerald-100" : "bg-amber-50 text-amber-950 dark:bg-amber-400/10 dark:text-amber-100"}`}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide opacity-70">Likely identification</p>
                  <p className="mt-1 font-semibold">
                    {analysis.identification.commonName ?? "Uncertain plant"}
                    {analysis.identification.scientificName
                      ? ` · ${analysis.identification.scientificName}`
                      : ""}
                  </p>
                  <p className="mt-1 text-xs opacity-75">
                    {Math.round(analysis.identification.confidence * 100)}% confidence
                    {analysis.identification.variety
                      ? ` · possible variety: ${analysis.identification.variety}`
                      : ""}
                  </p>
                </div>
                {analysis.identification.scientificName &&
                  analysis.identification.scientificName !== plant.species && (
                    <button
                      type="button"
                      onClick={() => void applyIdentification()}
                      disabled={applyingIdentification}
                      className="rounded-full bg-white/80 px-3 py-1.5 text-xs font-medium text-emerald-900 disabled:opacity-40 dark:bg-white/[0.08] dark:text-emerald-200"
                    >
                      {applyingIdentification ? "Applying..." : "Use identification"}
                    </button>
                  )}
              </div>

              {analysis.identification.alternatives.length > 0 && (
                <p className="mt-2 text-xs opacity-70">
                  Alternatives: {analysis.identification.alternatives.join(", ")}
                </p>
              )}

              <div className="mt-3 rounded-xl bg-white/60 p-3 text-xs dark:bg-white/[0.05]">
                <p className="font-semibold">Visible situation</p>
                <p className="mt-1">
                  {analysis.situation.setting} · {analysis.situation.growingIn} · {analysis.situation.apparentLight}
                </p>
                <p className="mt-1 opacity-80">Soil: {analysis.situation.soilSurface}</p>
                <p className="mt-1 opacity-80">Growth: {analysis.situation.growthStage}</p>
                <p className="mt-1 opacity-80">{analysis.situation.visibleCondition}</p>
              </div>

              <p className="mt-3 font-medium">{analysis.summary}</p>

              {analysis.possibleIssues.length > 0 && (
                <div className="mt-3">
                  <p className="text-xs font-semibold">Possible issues</p>
                  <ul className="mt-1 list-disc space-y-1 pl-5 text-xs">
                    {analysis.possibleIssues.map(issue => <li key={issue}>{issue}</li>)}
                  </ul>
                </div>
              )}

              {analysis.suggestedActions.length > 0 && (
                <div className="mt-3">
                  <p className="text-xs font-semibold">What to do next</p>
                  <ul className="mt-1 list-disc space-y-1 pl-5 text-xs">
                    {analysis.suggestedActions.map(action => <li key={action}>{action}</li>)}
                  </ul>
                </div>
              )}
            </div>
          )}
          <button disabled={saving || (!notes.trim() && !image)} className="mt-3 w-full rounded-full bg-emerald-900 py-2.5 text-sm font-medium text-white disabled:opacity-40 dark:bg-emerald-700">Save progress</button>
        </form>

        <form onSubmit={saveCare} className="nook-card rounded-3xl p-5">
          <div className="flex items-center gap-2"><Droplets size={19} className="text-blue-600 dark:text-blue-400"/><h2 className="font-semibold">Log care</h2></div>
          <div className="mt-4 grid grid-cols-2 gap-2">
            {careTypes.map(type => <button type="button" key={type} onClick={()=>setCareType(type)} className={`rounded-2xl px-3 py-2 text-sm ${careType===type ? "bg-emerald-900 text-white dark:bg-emerald-700" : "bg-fill"}`}>{type}</button>)}
          </div>
          <textarea maxLength={800} value={careNotes} onChange={e=>setCareNotes(e.target.value)} aria-label="Care notes" placeholder="Optional notes" className="nook-field mt-3 min-h-20 w-full rounded-2xl p-3"/>
          <button disabled={saving} className="mt-3 w-full rounded-full bg-emerald-900 py-2.5 text-sm font-medium text-white dark:bg-emerald-700">Log {careType.toLowerCase()}</button>
        </form>
      </section>

      <section className="mt-8">
        <div className="mb-3 flex items-center gap-2"><Leaf size={18} className="text-emerald-700"/><h2 className="text-lg font-semibold">Progress history</h2></div>
        {data.observations.length === 0 ? <p className="nook-card rounded-3xl p-6 text-sm text-stone-500 dark:text-stone-400">No progress photos yet.</p> :
          <div className="grid gap-4 sm:grid-cols-2">{data.observations.map(o => <article key={o.id} className="nook-card overflow-hidden rounded-3xl">{o.imageUrl && <img src={assetUrl(o.imageUrl) ?? ""} alt="" className="h-52 w-full object-cover"/>}<div className="p-4"><p className="text-xs text-stone-500 dark:text-stone-400">{formatDayTime(o.observedAtUtc)}</p>{o.notes && <p className="mt-2 text-sm">{o.notes}</p>}{o.issueSummary && <p className="mt-2 rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:bg-amber-400/10 dark:text-amber-300">Watch: {o.issueSummary}</p>}</div></article>)}</div>}
      </section>

      <section className="mt-8">
        <h2 className="text-lg font-semibold">Care history</h2>
        <div className="mt-3 space-y-2">{data.careEvents.length === 0 ? <p className="text-sm text-stone-500 dark:text-stone-400">No care logged yet.</p> : data.careEvents.map(c => <div key={c.id} className="nook-card flex items-start justify-between gap-4 rounded-2xl px-4 py-3"><div><p className="text-sm font-medium">{c.eventType}</p>{c.notes && <p className="text-xs text-stone-500 dark:text-stone-400">{c.notes}</p>}</div><time className="shrink-0 text-xs text-stone-500 dark:text-stone-400">{formatDay(c.occurredAtUtc)}</time></div>)}</div>
      </section>
    </main>
  );
}
