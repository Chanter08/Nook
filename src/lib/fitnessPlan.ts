import type { Food, Habit, SessionId } from "@/types/fitness";

export interface Exercise {
  name: string; reps: [number, number]; step: number; leg?: boolean; seconds?: boolean;
  cue: string; swap?: string;
}
export const exercises: Record<string, Exercise> = {
  press: { name: "Leg press", reps: [10, 12], step: 5, leg: true, cue: "Feet hip width, knees in line with toes. Only go as deep as the knee feels solid.", swap: "shorter range, or a wall sit for 30 s" },
  bench: { name: "Dumbbell bench press", reps: [8, 12], step: 2, cue: "Weight per hand. Shoulder blades pinned, lower for two seconds." },
  row: { name: "Seated cable row", reps: [10, 12], step: 2.5, cue: "Pull to the belly button, pause, no swinging." },
  rdl: { name: "Dumbbell Romanian deadlift", reps: [10, 12], step: 2, leg: true, cue: "Weight per hand. Soft knees, push hips back until the hamstrings stretch.", swap: "glute bridge" },
  plank: { name: "Plank", reps: [30, 45], step: 1, seconds: true, cue: "Squeeze glutes, breathe. Hold time in seconds." },
  squat: { name: "Goblet squat to a box", reps: [8, 12], step: 2, leg: true, cue: "Sit back to the box under control, stand without the knee caving in.", swap: "higher box, or leg press" },
  pull: { name: "Lat pulldown", reps: [10, 12], step: 2.5, cue: "Chest up, elbows down to your ribs." },
  ohp: { name: "Dumbbell shoulder press", reps: [8, 12], step: 2, cue: "Weight per hand. Sit with back support." },
  curl: { name: "Hamstring curl", reps: [10, 15], step: 2.5, leg: true, cue: "The most important lift for a steady knee. Slow on the way back.", swap: "heel slides or glute bridge" },
  pallof: { name: "Pallof press, each side", reps: [10, 12], step: 2.5, cue: "Cable at chest height. Do not let it twist you." },
  "triceps-pushdown": { name: "Triceps pushdown", reps: [10, 15], step: 2.5, cue: "Elbows pinned to your sides. Straighten fully, two seconds back up." },
  "hammer-curl-dumbbell": { name: "Dumbbell hammer curl", reps: [10, 12], step: 2, cue: "Weight per hand. Palms face each other, elbows still, no swinging." },
  hip: { name: "Hip thrust", reps: [10, 12], step: 5, leg: true, cue: "Shins vertical at the top, hold for one second.", swap: "bodyweight glute bridge" },
  incl: { name: "Incline dumbbell press", reps: [8, 12], step: 2, cue: "Weight per hand. Bench at about 30 degrees." },
  crow: { name: "Chest-supported row", reps: [10, 12], step: 2, cue: "Chest stays on the pad." },
  step: { name: "Low step-up, each leg", reps: [8, 10], step: 2, leg: true, cue: "Box below knee height, no push from the back foot, no twisting.", swap: "leg press" },
  calf: { name: "Calf raise", reps: [12, 15], step: 5, leg: true, cue: "Full stretch at the bottom, pause at the top.", swap: "seated calf raise" },
};

export const sessions: Record<SessionId, { name: string; lifts?: string[]; cardio?: boolean }> = {
  A: { name: "Gym A", lifts: ["press", "bench", "row", "rdl", "triceps-pushdown", "plank"] },
  B: { name: "Gym B", lifts: ["squat", "pull", "ohp", "curl", "hammer-curl-dumbbell", "pallof"] },
  C: { name: "Gym C", lifts: ["hip", "incl", "crow", "step", "curl", "triceps-pushdown", "calf"] },
  run: { name: "Easy run", cardio: true }, bike: { name: "Easy bike", cardio: true }, rest: { name: "Rest day" },
};
export const sessionIds = Object.keys(sessions) as SessionId[];
/** Sunday first, like Date.getDay(). */
export const weekSchedule: SessionId[] = ["rest", "A", "rest", "B", "bike", "C", "run"];
export const runKm = [3, 3, 3.5, 4, 4, 4.5, 5, 3, 5, 5.5, 6, 5];
export const bikeMinutes = [20, 20, 25, 25, 30, 30, 35, 20, 35, 35, 40, 20];

export const phases = [
  { name: "Re-entry", from: 1, to: 3, sets: 2, tip: "Finish every set feeling you had 3 or 4 reps left. You will be sore anyway." },
  { name: "Build", from: 4, to: 7, sets: 3, tip: "Finish sets with 2 or 3 reps left. Add weight when you hit the top of the rep range." },
  { name: "Easy week", from: 8, to: 8, sets: 2, tip: "Use about 10% less weight. This is where the last 7 weeks sink in." },
  { name: "Push", from: 9, to: 11, sets: 3, tip: "Finish sets with 1 or 2 reps left. Form first, always." },
  { name: "Retest", from: 12, to: 12, sets: 2, tip: "Light gym work, then run a timed 5 km on Saturday." },
];

export const defaultHabits: Habit[] = [
  { id: "pro", n: "Protein hit" }, { id: "cal", n: "Calories on target" }, { id: "steps", n: "Steps" },
  { id: "move", n: "Planned session" }, { id: "sleep", n: "7+ hours of sleep" },
];
export const habitIdeas = ["Drink 2.5 litres of water", "No alcohol", "10-minute walk after dinner", "Prep tomorrow’s lunch"];

const food = (n: string, k: number, p: number): Food => ({ n, k, p });
export const quickFoods = [
  food("Chicken breast, 150 g cooked", 250, 46), food("Greek yogurt 0%, 250 g", 145, 25), food("3 eggs", 230, 19), food("Whey, 1 scoop", 120, 24),
  food("Tuna, 1 tin drained", 120, 27), food("Rice, 180 g cooked", 235, 5), food("Banana", 105, 1), food("Olive oil, 1 tbsp", 120, 0),
];
export const sampleDay = [
  { name: "Breakfast", text: "Greek yogurt 250 g, oats 50 g, berries 100 g, one scoop of whey", k: 500, p: 56 },
  { name: "Lunch", text: "Cooked chicken 150 g, cooked rice 180 g, big salad, one tablespoon of olive oil", k: 635, p: 53 },
  { name: "Snack", text: "Apple and 30 g almonds", k: 255, p: 6 },
  { name: "Dinner", text: "Lean mince 150 g, beans 120 g, potatoes 250 g, vegetables 200 g, cheese 20 g", k: 680, p: 54 },
];
