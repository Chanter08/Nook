import type { FitnessLog, Pain, PainFeel, PainStart } from "@/types/fitness";
import { spots } from "./bodyMap.ts";
import { daysBetween } from "./fitness.ts";
import { exercises } from "./fitnessPlan.ts";

// General guidance, put in plain words from the NHS pages linked with each area (read January 2027)
// and the St George's pain scale below. It sorts pain into "what next", it does not name a cause.

/** now: emergency number. today: medical advice the same day. see: book a check, rest it until then. ease: change the training. ok: carry on. */
export type PainLevel = "now" | "today" | "see" | "ease" | "ok";
const order: PainLevel[] = ["ok", "ease", "see", "today", "now"];
const worst = (levels: PainLevel[]) => levels.reduce((a, b) => order.indexOf(b) > order.indexOf(a) ? b : a, "ok");

export interface Sign { id: string; text: string; level: PainLevel }
const now = (id: string, text: string): Sign => ({ id, text, level: "now" });
const today = (id: string, text: string): Sign => ({ id, text, level: "today" });

const heart = now("heart", "Tight, heavy or squeezing chest pain, or breathlessness or sweating with it");
const shape = now("shape", "It has changed shape or points at an odd angle");
const cold = now("cold", "It is numb, or the skin is blue, grey or cold");
const crack = now("crack", "I heard a crack when it happened");
const feverish = today("hot", "It is hot or red, or I feel feverish or unwell");
const noWeight = today("weight", "I can’t put weight on it or walk more than a few steps");
const swollen = today("swell", "It is badly swollen or bruised, or the swelling is growing");
const clotLungs = now("lungs", "One leg is painful and swollen, and I have chest pain or feel breathless");
const clot = today("clot", "One calf or thigh is throbbing and swollen, or the skin has changed colour");
const stretch = now("stretch", "Sudden, severe muscle pain that gets worse when I stretch it");
const spine: Sign[] = [now("legs", "Pain, tingling, weakness or numbness in both legs"), now("saddle", "Numbness around my genitals or bottom"),
  now("bladder", "Trouble peeing, or losing control of my bladder or bowels"), now("heart", "Chest pain as well"), now("accident", "It started after a serious accident"),
  today("unwell", "I feel hot, shivery or unwell"), today("sudden", "It started suddenly and is severe, or is quickly getting worse")];

interface Source { label: string; url: string }
const nhs = (page: string, label: string): Source => ({ label: "NHS: " + label, url: "https://www.nhs.uk/" + page });
const sprains = nhs("conditions/sprains-and-strains/", "sprains and strains");
export const painScale: Source = { label: "St George’s Hospital: pain during exercise", url: "https://www.stgeorges.nhs.uk/wp-content/uploads/2025/01/PHY_EGMI.pdf" };

interface Area {
  name: string; signs: Sign[]; care: string[]; source: Source;
  /** Exercises and cardio that load this area. */
  loads: string[];
  /** Days at home without getting better before it is worth a check. */
  wait: number;
  /** Never lower than this, whatever the score. */
  least?: PainLevel;
  /** Level when it started with a fall, twist or knock. */
  injury?: PainLevel;
  /** Extra reason to book a check. */
  check?: string;
}
const ice = "Use an ice pack wrapped in a towel for up to 20 minutes, every 2 to 3 hours.";
const lowerBody = ["press", "squat", "rdl", "curl", "hip", "step", "calf", "run", "bike"];
const pressing = ["bench", "ohp", "incl"], pulling = ["row", "pull", "crow"], arms = ["triceps-pushdown", "hammer-curl-dumbbell"];
const muscle = (name: string, signs: Sign[], loads: string[]): Area => ({ name, signs, loads, wait: 14, source: sprains, care: ["Ease off whatever set it off, and keep moving gently as long as that doesn’t make it worse.", ice] });
const legMuscle = (name: string, loads: string[]) => muscle(name, [clotLungs, stretch, crack, cold, clot, noWeight, swollen], loads);
const armPart = (name: string, loads: string[]): Area => ({ name, loads, wait: 21, source: nhs("conditions/elbow-and-arm-pain/", "elbow and arm pain"),
  signs: [heart, now("shape", "I heard a snap, or it has changed shape"), today("numb", "My arm tingles or feels numb"), today("severe", "It is severe and my arm is hard to move"), today("effort", "My arm hurts with any effort and eases when I rest"), feverish],
  care: ["Use a heat pack or a wrapped ice pack for 10 to 15 minutes every few hours.", "Raise your arm if it is swollen."] });
const handPart = (name: string): Area => ({ name, wait: 14, source: nhs("symptoms/hand-pain/wrist-pain/", "wrist pain"), loads: [...pressing, ...pulling, ...arms, "rdl", "squat", "step", "plank", "pallof"],
  signs: [today("shape", "It has changed shape or colour, or I heard a snap"), today("numb", "I have lost feeling in part of my hand"), today("grip", "I can’t move it or hold things"), feverish],
  care: ["Rest it when you can, and avoid heavy lifting and tight gripping.", ice, "Keep your hand and wrist moving gently."], check: "You have tingling in your hand, or you have diabetes." });
const footPart = (name: string): Area => ({ name, wait: 14, source: nhs("symptoms/foot-pain/ankle-pain/", "ankle pain"), loads: ["squat", "step", "calf", "run"],
  signs: [shape, cold, today("snap", "I heard a snap, pop or grinding when it happened"), noWeight, swollen, feverish],
  care: ["Rest and raise it when you can, and avoid long periods of standing or walking.", ice, "Wear wide, comfortable shoes with a low heel and soft sole."], check: "You have tingling in your foot, or you have diabetes." });

export const areas: Record<string, Area> = {
  head: { name: "Head", wait: 7, loads: [...Object.keys(exercises), "run", "bike"], source: nhs("conditions/headaches/", "headaches"), injury: "today",
    signs: [now("sudden", "It started suddenly and is extremely painful"), now("nerve", "Numbness, weakness, confusion, drowsiness, lost vision, or trouble speaking or walking"), now("hit", "I hit my head in the last 3 months"),
      now("rash", "High temperature, stiff neck, a rash, or bright lights hurt"), today("effort", "Exercise, coughing or bending down brings it on or makes it worse"), today("eyes", "Problems with my vision or eyes, or I am vomiting")],
    care: ["Drink plenty of water and don’t skip meals.", "Rest, and give your eyes a break from screens."], check: "You get headaches regularly." },
  neck: { name: "Neck", wait: 21, loads: ["ohp", "pull", ...lowerBody.filter(x => x === "squat" || x === "rdl")], source: nhs("symptoms/neck-pain-and-stiff-neck/", "neck pain"), injury: "today",
    signs: [heart, now("rash", "High temperature with a bad headache or a rash, or bright lights hurt"), now("nerve", "Weakness or numbness in my face or body, or trouble speaking or walking"), { id: "arm", text: "Pins and needles, or a cold arm", level: "see" }],
    care: ["Keep your neck moving gently. A neck collar usually doesn’t help.", "Use a low, firm pillow.", "Use a wrapped hot water bottle for 20 minutes, 2 to 3 times a day.", "Don’t drive or cycle while you can’t turn your head."] },
  shoulder: { name: "Shoulder", wait: 14, loads: [...pressing, ...pulling, "plank", "pallof"], source: nhs("symptoms/shoulder-pain/", "shoulder pain"), injury: "today",
    signs: [heart, today("move", "I can’t move my arm"), today("shape", "It has changed shape or is badly swollen"), today("numb", "No feeling in it, or pins and needles that don’t go away"), today("both", "Severe pain in both shoulders"), feverish],
    care: ["Keep it moving gently. Don’t stop using it completely.", "Leave heavy gym equipment alone for this shoulder until it settles.", "Use a wrapped ice pack for up to 20 minutes, 3 times a day."], check: "It is very difficult to move your arm." },
  chest: { name: "Chest", wait: 0, least: "see", loads: [...Object.keys(exercises), "run", "bike"], source: nhs("symptoms/chest-pain/", "chest pain"),
    signs: [now("stays", "It came on suddenly and hasn’t gone away"), now("heart", "It feels tight, heavy, squeezing or burning"), now("spreads", "It spreads to an arm, my neck, jaw, stomach or back"), now("breath", "I am sweating, sick, light-headed or short of breath")],
    care: [] },
  upperarm: armPart("Upper arm", [...pressing, ...pulling, ...arms]),
  elbow: armPart("Elbow", [...pressing, ...pulling, ...arms, "pallof"]),
  forearm: armPart("Forearm", [...pulling, ...arms, "rdl", "pallof"]),
  wrist: handPart("Wrist"), hand: handPart("Hand"),
  upperback: { name: "Upper back", wait: 7, loads: [...pulling, "rdl", "ohp", "squat"], source: nhs("conditions/back-pain/", "back pain"), signs: spine, injury: "today",
    care: ["Stay active and keep up daily activities. Don’t stay in bed for long.", "Use a wrapped ice pack for pain and swelling, or a wrapped heat pack for stiffness."], check: "It sits between your shoulder blades and isn’t ordinary soreness from training." },
  lowerback: { name: "Lower back", wait: 21, loads: ["rdl", "squat", "press", "row", "hip", "plank"], source: nhs("conditions/back-pain/", "back pain"), signs: spine, injury: "today",
    care: ["Stay active and keep up daily activities. Don’t stay in bed for long.", "Use a wrapped ice pack for pain and swelling, or a wrapped heat pack for stiffness."], check: "It is worse at night, or when you sneeze, cough or go to the toilet, or you have lost weight without trying." },
  stomach: { name: "Stomach", wait: 7, loads: [...Object.keys(exercises), "run", "bike"], source: nhs("symptoms/stomach-ache/", "stomach ache"), injury: "today",
    signs: [now("sudden", "It started suddenly and is severe"), now("blood", "Vomiting blood, or black, sticky or very bloody poo"), now("blocked", "I can’t pee, poo or pass wind at all"), now("breath", "I am struggling to breathe, or have a rash that doesn’t fade when pressed"),
      today("worse", "It is suddenly much worse, or there is blood in my poo"), today("pregnant", "I am pregnant, or have unusual bleeding"), today("vomit", "Vomiting or diarrhoea for more than a few days")],
    care: ["Skip training until it settles.", "A pharmacist can help with indigestion or constipation."], check: "It keeps coming back, or you have a lump in your tummy." },
  hip: { name: "Hip", wait: 14, loads: lowerBody, source: nhs("symptoms/hip-pain/", "hip pain"),
    signs: [now("weight", "I can’t walk or put weight on that leg"), now("fall", "It is severe and started with a fall or injury"), now("numb", "Tingling or loss of feeling in my hip or leg after an injury"), today("sudden", "Severe pain that started suddenly, without an injury"), today("hot", "It is swollen, hot or a different colour, or I feel feverish")],
    care: ["Keep moving if you can, but don’t overdo it.", ice, "Avoid carrying heavy things and sitting in low chairs."], check: "Your hip is stiff for more than 30 minutes after waking, or the pain affects your sleep." },
  groin: { name: "Groin", wait: 14, loads: lowerBody, source: nhs("symptoms/testicle-pain/", "testicle pain"),
    signs: [now("testicle", "Sudden or severe testicle pain, or testicle pain that has lasted over an hour"), now("sick", "Testicle pain and I feel sick or my stomach hurts"), now("weight", "I can’t walk or put weight on that leg"), today("lump", "A lump, swelling or change in a testicle"), feverish],
    care: ["Ease off whatever set it off, and keep moving gently as long as that doesn’t make it worse.", ice] },
  glute: muscle("Buttock", [now("legs", spine[0].text), spine[1], spine[2], noWeight, feverish], ["press", "squat", "rdl", "hip", "step", "run"]),
  thigh: legMuscle("Front of thigh", ["press", "squat", "step", "hip", "run", "bike"]),
  hamstring: legMuscle("Back of thigh", ["rdl", "curl", "hip", "press", "run"]),
  knee: { name: "Knee", wait: 21, loads: lowerBody, source: nhs("symptoms/knee-pain/", "knee pain"),
    signs: [shape, cold, today("gave", "It gives way, locks or clicks painfully"), today("weight", "I can’t move it or put weight on it"), swollen, feverish, { id: "some", text: "It is a little swollen", level: "see" }],
    care: ["Take weight off it where you can, and avoid standing for long.", ice] },
  shin: legMuscle("Shin", ["run", "step", "calf"]), calf: legMuscle("Calf", ["calf", "run", "step", "bike"]),
  ankle: footPart("Ankle"), foot: footPart("Foot"),
};

// ---------- Areas on the body ----------
/** "knee-l" is the area "knee" on the left. */
const split = (id: string) => { const [area, side] = id.split("-"); return { area: areas[area], side }; };
export const isArea = (id: string) => [...spots.front, ...spots.back].some(spot => spot.id === id);
export function areaName(id: string) {
  const { area, side } = split(id);
  return !area ? "Somewhere else" : side ? `${side === "l" ? "Left" : "Right"} ${area.name.toLowerCase()}` : area.name;
}
export const areaIds = [...new Set([...spots.front, ...spots.back].map(spot => spot.id))];
export const signsOf = (id: string) => split(id).area?.signs ?? [];

export const feels: [PainFeel, string][] = [["ache", "Dull ache"], ["sharp", "Sharp"], ["tight", "Tight or stiff"], ["burn", "Burning"], ["throb", "Throbbing"], ["tingle", "Pins and needles"]];
export const starts: [PainStart, string][] = [["training", "During or after training"], ["injury", "A fall, twist or knock"], ["slow", "Crept up slowly"], ["unsure", "Not sure"]];
const wordFor = <T extends string>(list: [T, string][], key?: T) => list.find(([value]) => value === key)?.[1].toLowerCase();
/** "5 out of 10, dull ache, crept up slowly" */
export const describePain = (pain: Pain) => [`${pain.v} out of 10`, wordFor(feels, pain.t), wordFor(starts, pain.o)].filter(Boolean).join(", ");

// ---------- What is still hurting ----------
export interface ActivePain { id: string; pain: Pain; date: string; since: string; before?: Pain;
  /** Warning signs ticked since it started, until a doctor or physio has looked. */
  open: Sign[] }
/** Every area that hurt at its latest entry up to this day. An area stays until it is marked as gone. */
export function activePains(log: FitnessLog, day: string): ActivePain[] {
  const found = new Map<string, ActivePain>();
  for (const date of Object.keys(log.days).filter(key => key <= day).sort()) {
    for (const [id, pain] of Object.entries(log.days[date].pain ?? {})) {
      if (!isArea(id)) continue;
      if (pain.v === 0) { found.delete(id); continue; }
      const last = found.get(id), ticked = signsOf(id).filter(sign => pain.w?.includes(sign.id));
      // A knee that gave way on Monday still needs a check when it feels better on Wednesday.
      const open = pain.c ? [] : [...new Map([...(last?.open ?? []), ...ticked].map(sign => [sign.id, sign])).values()];
      found.set(id, { id, pain, date, since: last?.since ?? date, before: last?.pain, open });
    }
  }
  return [...found.values()].sort((a, b) => b.pain.v - a.pain.v || a.id.localeCompare(b.id));
}

// ---------- What to do next ----------
export interface PainAdvice { level: PainLevel; title: string; text: string; signs: Sign[]; training: string; care: string[]; check: string[]; sources: Source[]; leaveOut: string[] }
const list = (names: string[]) => names.length < 2 ? names.join("") : names.slice(0, -1).join(", ") + " and " + names.at(-1);
const loadName = (id: string) => id === "run" ? "running" : id === "bike" ? "the bike" : exercises[id].name.split(",")[0].toLowerCase().replace("romanian", "Romanian");
const legLifts = Object.keys(exercises).filter(id => exercises[id].leg);
/** Names whole groups instead of listing ten exercises. */
function groupNames(parts: string[]) {
  const groups: [string[], string][] = [[legLifts, "leg exercises"], [pressing, "bench and shoulder presses"], [pulling, "rows and pulldowns"]];
  const whole = groups.filter(([ids]) => ids.every(id => parts.includes(id))), covered = new Set(whole.flatMap(([ids]) => ids));
  return list([...whole.map(([, name]) => name), ...parts.filter(id => !covered.has(id)).map(loadName)]);
}

export function painAdvice({ id, pain, since, before, open }: ActivePain, day: string): PainAdvice {
  const { area } = split(id), days = daysBetween(day, since), tooLong = days >= area.wait && days > 0, worse = !!before && pain.v - before.v >= 2;
  const fromToday = signsOf(id).filter(sign => pain.w?.includes(sign.id));
  // Signs from an earlier entry count as "see": the check is still due, whatever the latest entry says.
  const levels: PainLevel[] = [...fromToday.map(sign => sign.level), ...(open.length ? ["see" as const] : []), area.least ?? "ok"];
  if (pain.v >= 7) levels.push("today"); else if (pain.v >= 4) levels.push("ease");
  if (!pain.c) {
    if (pain.o === "injury") levels.push(area.injury ?? "ease");
    if (tooLong || worse) levels.push("see");
  }
  if (pain.t === "tingle") levels.push("see");
  let level = worst(levels);
  // Once someone qualified has looked, their word replaces the waiting rules. Signs and severe pain ticked now still count.
  if (pain.c && level === "see") level = pain.v >= 4 ? "ease" : "ok";

  const everything = area.loads.length > 15, loaded = groupNames(area.loads), stop = everything ? "Don’t train" : `Leave out ${loaded}`;
  const text: Record<PainLevel, [string, string]> = {
    now: ["Call 112 now", "What you ticked can be an emergency. Call 112 or go to emergency care. Don’t drive yourself: ask someone to take you, or ask for an ambulance."],
    today: ["Get medical advice today", "Call your doctor, a health centre or an out-of-hours service today. If you can’t reach anyone and it is getting worse, go to emergency care."],
    see: ["Book a check before you load it", open.length ? "You ticked a warning sign and nobody has looked at it yet, so it needs a doctor or physio even if it feels better now."
      : area.least === "see" ? "If it comes and goes, or went away and still worries you, see a doctor. Call 112 if it comes on suddenly and stays." : tooLong ? `It has been ${days} days, which is long enough to let a doctor or physio look at it.`
      : worse ? "It is getting worse, so let a doctor or physio look at it." : "Pins and needles can mean a nerve is involved, so let a doctor or physio look at it."],
    ease: ["Ease off this area", "This is pain to work around, not through."],
    ok: ["Carry on, and watch it", "Mild pain that settles soon after training is usually fine to train with."],
  };
  const training: Record<PainLevel, string> = {
    now: "No training.", today: stop + " until you have had that advice.",
    see: stop + " until it has been checked." + (everything ? "" : " Other training is fine if it doesn’t hurt."),
    ease: everything ? "Skip training until it settles." : `Go lighter, shorten the movement or skip ${loaded}. If pain goes above 6, or hasn’t settled within 6 hours, leave them out next time.`,
    ok: everything ? "Keep it easy, and stop if it gets worse." : `Train as planned. With ${loaded}, pain should stay at 3 or less and settle within an hour. If it doesn’t, go lighter next time.`,
  };
  const care = level === "now" || level === "ok" ? [] : [
    ...(pain.o === "injury" && days < 3 && !everything ? ["For the first 2 to 3 days, rest it, support it and keep it raised.", "Avoid heat, alcohol and massage in the first couple of days."] : []),
    ...area.care, "A pharmacist can tell you which painkiller suits you."];
  const check = level === "now" || level === "today" ? [] : [...(pain.c ? [] : [area.wait ? `It isn’t better by ${area.wait} days from the start.` : ""]), "It gets worse, keeps coming back or stops you doing normal things.", area.check ?? ""].filter(Boolean);
  return { level, title: text[level][0], text: (pain.c && level !== "now" && level !== "today" ? "Follow what your doctor or physio told you. It counts for more than this page. " : "") + text[level][1], signs: fromToday.length ? fromToday : open, training: training[level], care, check,
    sources: [area.source, ...(pain.o === "injury" && area.source !== sprains && !everything ? [sprains] : []), ...(level === "ease" || level === "ok" ? [painScale] : [])], leaveOut: area.loads };
}

/** Pains that matter for a session, with the exercises in it that load the sore area. Strongest advice first. */
export function painForSession(log: FitnessLog, day: string, parts: string[]) {
  return activePains(log, day).map(active => { const advice = painAdvice(active, day); return { active, advice, hits: parts.filter(part => advice.leaveOut.includes(part)) }; })
    .filter(({ advice, hits }) => hits.length || advice.level === "now" || advice.level === "today")
    .sort((a, b) => order.indexOf(b.advice.level) - order.indexOf(a.advice.level));
}
export const partNames = (parts: string[]) => list(parts.map(loadName));

/** The days an area was logged, newest first. */
export function painHistory(log: FitnessLog, id: string, since: string) {
  return Object.keys(log.days).filter(key => key >= since && log.days[key].pain?.[id]).sort().reverse().map(key => ({ date: key, pain: log.days[key].pain![id] }));
}
