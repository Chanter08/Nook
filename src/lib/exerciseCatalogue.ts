/**
 * The one list of exercises in Nook. Names follow Hevy's wording, so imported workouts match.
 * Ids are permanent: logged days, imported workouts and the exercise guides all refer to them.
 * The short ids (press, bench, row …) are the lifts of Nook's own plan in fitnessPlan.ts.
 */
export const muscles = { chest: "Chest", back: "Back", shoulders: "Shoulders", biceps: "Biceps", triceps: "Triceps", quads: "Quads", hamstrings: "Hamstrings", glutes: "Glutes", calves: "Calves", core: "Core" } as const;
export type Muscle = keyof typeof muscles;
/**
 * How a set is logged. weight: kg and reps. body: reps, with any kg added to your own weight.
 * assisted: reps, where the kg help you, so less is better. time: seconds. distance: km and seconds.
 */
export type LogKind = "weight" | "body" | "assisted" | "time" | "distance";
export interface CatalogueExercise {
  id: string; name: string;
  /** Other names for the same exercise, from Hevy or Nook. */
  also?: string[];
  /** The muscles that do most of the work, then the ones that help. Empty for cardio, forearms and whole-body lifts, which count towards no muscle. */
  main: Muscle[]; helps?: Muscle[];
  /** Left out means "weight". */
  log?: LogKind;
  /** Done with a dumbbell in each hand. Nook counts the weight of one. */
  pair?: boolean;
}

export const exerciseCatalogue: CatalogueExercise[] = [
  // Chest
  { id: "bench-press-barbell", name: "Bench Press (Barbell)", also: ["Bench Press"], main: ["chest"], helps: ["triceps", "shoulders"] },
  { id: "bench", name: "Bench Press (Dumbbell)", also: ["Dumbbell Bench Press"], main: ["chest"], helps: ["triceps", "shoulders"], pair: true },
  { id: "bench-press-smith", name: "Bench Press (Smith Machine)", main: ["chest"], helps: ["triceps", "shoulders"] },
  { id: "bench-press-close-grip", name: "Bench Press - Close Grip (Barbell)", also: ["Close Grip Bench Press"], main: ["triceps"], helps: ["chest", "shoulders"] },
  { id: "incline-bench-barbell", name: "Incline Bench Press (Barbell)", main: ["chest"], helps: ["shoulders", "triceps"] },
  { id: "incl", name: "Incline Bench Press (Dumbbell)", also: ["Incline Dumbbell Press"], main: ["chest"], helps: ["shoulders", "triceps"], pair: true },
  { id: "incline-bench-smith", name: "Incline Bench Press (Smith Machine)", main: ["chest"], helps: ["shoulders", "triceps"] },
  { id: "decline-bench-barbell", name: "Decline Bench Press (Barbell)", main: ["chest"], helps: ["triceps", "shoulders"] },
  { id: "decline-bench-dumbbell", name: "Decline Bench Press (Dumbbell)", main: ["chest"], helps: ["triceps", "shoulders"], pair: true },
  { id: "decline-bench-machine", name: "Decline Bench Press (Machine)", main: ["chest"], helps: ["triceps", "shoulders"] },
  { id: "chest-press-machine", name: "Chest Press (Machine)", also: ["Iso-Lateral Chest Press (Machine)"], main: ["chest"], helps: ["triceps", "shoulders"] },
  { id: "incline-chest-press-machine", name: "Incline Chest Press (Machine)", main: ["chest"], helps: ["shoulders", "triceps"] },
  { id: "chest-fly-dumbbell", name: "Chest Fly (Dumbbell)", main: ["chest"], helps: ["shoulders"], pair: true },
  { id: "chest-fly-machine", name: "Chest Fly (Machine)", also: ["Butterfly (Pec Deck)", "Pec Deck"], main: ["chest"], helps: ["shoulders"] },
  { id: "incline-chest-fly-dumbbell", name: "Incline Chest Fly (Dumbbell)", main: ["chest"], helps: ["shoulders"], pair: true },
  { id: "cable-fly", name: "Cable Fly Crossovers", also: ["Cable Crossover", "Chest Fly (Cable)", "Low Cable Fly Crossovers", "Seated Chest Flys (Cable)"], main: ["chest"], helps: ["shoulders"] },
  { id: "push-up", name: "Push Up", also: ["Push Ups", "Push Up (Weighted)"], main: ["chest"], helps: ["triceps", "shoulders", "core"], log: "body" },
  { id: "kneeling-push-up", name: "Kneeling Push Up", main: ["chest"], helps: ["triceps", "shoulders"], log: "body" },
  { id: "incline-push-up", name: "Incline Push Ups", also: ["Incline Push Up"], main: ["chest"], helps: ["triceps", "shoulders"], log: "body" },
  { id: "decline-push-up", name: "Decline Push Up", main: ["chest"], helps: ["shoulders", "triceps"], log: "body" },
  { id: "chest-dip", name: "Chest Dip", also: ["Chest Dip (Weighted)"], main: ["chest"], helps: ["triceps", "shoulders"], log: "body" },
  { id: "chest-dip-assisted", name: "Chest Dip (Assisted)", main: ["chest"], helps: ["triceps", "shoulders"], log: "assisted" },
  { id: "floor-press-barbell", name: "Floor Press (Barbell)", main: ["chest"], helps: ["triceps"] },
  { id: "floor-press-dumbbell", name: "Floor Press (Dumbbell)", main: ["chest"], helps: ["triceps"], pair: true },
  { id: "svend-press", name: "Plate Press", also: ["Svend Press"], main: ["chest"], helps: ["shoulders"] },

  // Back
  { id: "pull", name: "Lat Pulldown (Cable)", also: ["Lat Pulldown", "Lat Pulldown - Close Grip (Cable)", "Reverse Grip Lat Pulldown (Cable)"], main: ["back"], helps: ["biceps"] },
  { id: "lat-pulldown-machine", name: "Lat Pulldown (Machine)", also: ["Iso-Lateral High Row (Machine)"], main: ["back"], helps: ["biceps"] },
  { id: "straight-arm-pulldown", name: "Straight Arm Lat Pulldown (Cable)", also: ["Rope Straight Arm Pulldown"], main: ["back"], helps: ["triceps"] },
  { id: "pull-up", name: "Pull Up", also: ["Pull Up (Weighted)", "Wide Pull Up"], main: ["back"], helps: ["biceps", "core"], log: "body" },
  { id: "pull-up-assisted", name: "Pull Up (Assisted)", main: ["back"], helps: ["biceps"], log: "assisted" },
  { id: "chin-up", name: "Chin Up", also: ["Chin Up (Weighted)"], main: ["back"], helps: ["biceps", "core"], log: "body" },
  { id: "chin-up-assisted", name: "Chin Up (Assisted)", main: ["back"], helps: ["biceps"], log: "assisted" },
  { id: "row", name: "Seated Cable Row - V Grip (Cable)", also: ["Seated Cable Row", "Seated Row (Cable)", "Seated Cable Row - Bar Grip", "Seated Cable Row - Bar Wide Grip"], main: ["back"], helps: ["biceps"] },
  { id: "seated-row-machine", name: "Seated Row (Machine)", also: ["Iso-Lateral Row (Machine)", "Iso-Lateral Low Row"], main: ["back"], helps: ["biceps"] },
  { id: "crow", name: "Chest Supported Incline Row (Dumbbell)", also: ["Chest-supported row"], main: ["back"], helps: ["biceps", "shoulders"], pair: true },
  { id: "bent-over-row-barbell", name: "Bent Over Row (Barbell)", also: ["Pendlay Row (Barbell)"], main: ["back"], helps: ["biceps", "hamstrings"] },
  { id: "bent-over-row-dumbbell", name: "Bent Over Row (Dumbbell)", main: ["back"], helps: ["biceps"], pair: true },
  { id: "dumbbell-row", name: "Dumbbell Row", also: ["Single Arm Row (Dumbbell)"], main: ["back"], helps: ["biceps"] },
  { id: "t-bar-row", name: "T Bar Row", main: ["back"], helps: ["biceps"] },
  { id: "inverted-row", name: "Inverted Row", main: ["back"], helps: ["biceps", "core"], log: "body" },
  { id: "back-extension", name: "Back Extension (Hyperextension)", also: ["Back Extension", "Back Extension (Weighted Hyperextension)"], main: ["back"], helps: ["glutes", "hamstrings"], log: "body" },
  { id: "back-extension-machine", name: "Back Extension (Machine)", main: ["back"], helps: ["glutes"] },
  { id: "superman", name: "Superman", main: ["back"], helps: ["glutes"], log: "body" },
  { id: "pullover-dumbbell", name: "Pullover (Dumbbell)", main: ["back"], helps: ["chest"] },
  { id: "rack-pull", name: "Rack Pull", main: ["back"], helps: ["glutes", "hamstrings"] },
  { id: "shrug-dumbbell", name: "Shrug (Dumbbell)", main: ["back"], pair: true },
  { id: "shrug-barbell", name: "Shrug (Barbell)", main: ["back"] },
  { id: "lat-pulldown-single", name: "Single Arm Lat Pulldown", main: ["back"], helps: ["biceps"] },
  { id: "cable-row-single", name: "Single Arm Cable Row", main: ["back"], helps: ["biceps"] },
  { id: "meadows-row", name: "Meadows Rows (Barbell)", main: ["back"], helps: ["biceps"] },
  { id: "landmine-row", name: "Landmine Row", main: ["back"], helps: ["biceps"] },
  { id: "pullover-machine", name: "Pullover (Machine)", main: ["back"], helps: ["chest"] },

  // Shoulders
  { id: "overhead-press-barbell", name: "Overhead Press (Barbell)", also: ["Standing Military Press (Barbell)"], main: ["shoulders"], helps: ["triceps", "core"] },
  { id: "seated-overhead-press-barbell", name: "Seated Overhead Press (Barbell)", main: ["shoulders"], helps: ["triceps"] },
  { id: "ohp", name: "Shoulder Press (Dumbbell)", also: ["Dumbbell Shoulder Press", "Seated Overhead Press (Dumbbell)", "Overhead Press (Dumbbell)"], main: ["shoulders"], helps: ["triceps"], pair: true },
  { id: "shoulder-press-machine", name: "Seated Shoulder Press (Machine)", also: ["Shoulder Press (Machine Plates)", "Shoulder Press (Machine)"], main: ["shoulders"], helps: ["triceps"] },
  { id: "overhead-press-smith", name: "Overhead Press (Smith Machine)", main: ["shoulders"], helps: ["triceps"] },
  { id: "arnold-press", name: "Arnold Press (Dumbbell)", main: ["shoulders"], helps: ["triceps"], pair: true },
  { id: "lateral-raise-dumbbell", name: "Lateral Raise (Dumbbell)", also: ["Seated Lateral Raise (Dumbbell)"], main: ["shoulders"], pair: true },
  { id: "lateral-raise-cable", name: "Lateral Raise (Cable)", also: ["Single Arm Lateral Raise (Cable)"], main: ["shoulders"] },
  { id: "lateral-raise-machine", name: "Lateral Raise (Machine)", main: ["shoulders"] },
  { id: "front-raise-dumbbell", name: "Front Raise (Dumbbell)", main: ["shoulders"], pair: true },
  { id: "rear-delt-dumbbell", name: "Rear Delt Reverse Fly (Dumbbell)", main: ["shoulders"], helps: ["back"], pair: true },
  { id: "rear-delt-machine", name: "Rear Delt Reverse Fly (Machine)", main: ["shoulders"], helps: ["back"] },
  { id: "rear-delt-cable", name: "Rear Delt Reverse Fly (Cable)", main: ["shoulders"], helps: ["back"] },
  { id: "face-pull", name: "Face Pull", also: ["Face Pull (Cable)"], main: ["shoulders"], helps: ["back"] },
  { id: "upright-row-barbell", name: "Upright Row (Barbell)", main: ["shoulders"], helps: ["back", "biceps"] },
  { id: "upright-row-dumbbell", name: "Upright Row (Dumbbell)", main: ["shoulders"], helps: ["back", "biceps"], pair: true },
  { id: "upright-row-cable", name: "Upright Row (Cable)", main: ["shoulders"], helps: ["back", "biceps"] },
  { id: "pike-push-up", name: "Pike Pushup", main: ["shoulders"], helps: ["triceps"], log: "body" },
  { id: "front-raise-plate", name: "Plate Front Raise", main: ["shoulders"] },
  { id: "front-raise-barbell", name: "Front Raise (Barbell)", main: ["shoulders"] },
  { id: "front-raise-cable", name: "Front Raise (Cable)", main: ["shoulders"] },
  { id: "push-press", name: "Push Press", main: ["shoulders"], helps: ["triceps", "quads"] },
  { id: "landmine-press", name: "Single Arm Landmine Press (Barbell)", main: ["shoulders"], helps: ["chest", "triceps"] },

  // Arms
  { id: "bicep-curl-barbell", name: "Bicep Curl (Barbell)", also: ["EZ Bar Biceps Curl", "Bicep Curl (EZ Bar)"], main: ["biceps"] },
  { id: "bicep-curl-dumbbell", name: "Bicep Curl (Dumbbell)", also: ["Seated Incline Curl (Dumbbell)"], main: ["biceps"], pair: true },
  { id: "bicep-curl-cable", name: "Bicep Curl (Cable)", also: ["Rope Cable Curl"], main: ["biceps"] },
  { id: "bicep-curl-machine", name: "Bicep Curl (Machine)", also: ["Preacher Curl (Machine)"], main: ["biceps"] },
  { id: "hammer-curl-dumbbell", name: "Hammer Curl (Dumbbell)", also: ["Dumbbell hammer curl"], main: ["biceps"], pair: true },
  { id: "hammer-curl-cable", name: "Hammer Curl (Cable)", main: ["biceps"] },
  { id: "preacher-curl-barbell", name: "Preacher Curl (Barbell)", main: ["biceps"] },
  { id: "preacher-curl-dumbbell", name: "Preacher Curl (Dumbbell)", main: ["biceps"] },
  { id: "concentration-curl", name: "Concentration Curl", main: ["biceps"] },
  { id: "triceps-pushdown", name: "Triceps Pushdown", main: ["triceps"] },
  { id: "triceps-rope-pushdown", name: "Triceps Rope Pushdown", main: ["triceps"] },
  { id: "triceps-extension-cable", name: "Triceps Extension (Cable)", also: ["Overhead Triceps Extension (Cable)"], main: ["triceps"] },
  { id: "triceps-extension-dumbbell", name: "Triceps Extension (Dumbbell)", main: ["triceps"] },
  { id: "triceps-extension-machine", name: "Triceps Extension (Machine)", main: ["triceps"] },
  { id: "skullcrusher-barbell", name: "Skullcrusher (Barbell)", main: ["triceps"] },
  { id: "skullcrusher-dumbbell", name: "Skullcrusher (Dumbbell)", main: ["triceps"], pair: true },
  { id: "triceps-kickback", name: "Triceps Kickback (Dumbbell)", main: ["triceps"], pair: true },
  { id: "triceps-dip", name: "Triceps Dip", also: ["Triceps Dip (Weighted)"], main: ["triceps"], helps: ["chest", "shoulders"], log: "body" },
  { id: "triceps-dip-assisted", name: "Triceps Dip (Assisted)", main: ["triceps"], helps: ["chest", "shoulders"], log: "assisted" },
  { id: "bench-dip", name: "Bench Dip", main: ["triceps"], helps: ["chest", "shoulders"], log: "body" },
  { id: "seated-dip-machine", name: "Seated Dip Machine", main: ["triceps"], helps: ["chest"] },
  { id: "cross-body-hammer-curl", name: "Cross Body Hammer Curl", main: ["biceps"], pair: true },
  { id: "curl-21s", name: "21s Bicep Curl", main: ["biceps"] },
  { id: "reverse-curl-barbell", name: "Reverse Curl (Barbell)", main: ["biceps"] },
  { id: "reverse-curl-dumbbell", name: "Reverse Curl (Dumbbell)", main: ["biceps"], pair: true },
  { id: "zottman-curl", name: "Zottman Curl (Dumbbell)", main: ["biceps"], pair: true },
  { id: "spider-curl-dumbbell", name: "Spider Curl (Dumbbell)", main: ["biceps"], pair: true },
  { id: "triceps-press-seated", name: "Seated Triceps Press", main: ["triceps"] },
  { id: "triceps-press-wide-elbow", name: "Wide-Elbow Triceps Press (Dumbbell)", main: ["triceps"], helps: ["chest"] },
  { id: "triceps-pushdown-single", name: "Single Arm Triceps Pushdown (Cable)", main: ["triceps"] },
  { id: "triceps-extension-single", name: "Single Arm Tricep Extension (Dumbbell)", also: ["One Arm Tricep Extension (Dumbbell)"], main: ["triceps"] },
  { id: "triceps-kickback-cable", name: "Triceps Kickback (Cable)", also: ["Triceps Kickback"], main: ["triceps"] },
  { id: "triceps-extension-barbell", name: "Triceps Extension (Barbell)", main: ["triceps"] },
  { id: "wrist-curl-palms-up", name: "Seated Palms Up Wrist Curl", main: [] },
  { id: "wrist-extension", name: "Seated Wrist Extension (Barbell)", main: [] },
  { id: "wrist-curl-behind-back", name: "Behind the Back Bicep Wrist Curl (Barbell)", main: [] },

  // Legs
  { id: "squat-barbell", name: "Squat (Barbell)", also: ["Full Squat"], main: ["quads", "glutes"], helps: ["hamstrings", "core"] },
  { id: "front-squat", name: "Front Squat", also: ["Front Squat (Barbell)"], main: ["quads"], helps: ["glutes", "core"] },
  { id: "squat-smith", name: "Squat (Smith Machine)", main: ["quads", "glutes"], helps: ["hamstrings"] },
  { id: "squat-dumbbell", name: "Squat (Dumbbell)", main: ["quads", "glutes"], helps: ["hamstrings"], pair: true },
  { id: "squat", name: "Goblet Squat", also: ["Goblet squat to a box", "Kettlebell Goblet Squat", "Box Squat (Dumbbell)"], main: ["quads", "glutes"], helps: ["core"] },
  { id: "squat-bodyweight", name: "Squat (Bodyweight)", main: ["quads", "glutes"], log: "body" },
  { id: "hack-squat", name: "Hack Squat (Machine)", also: ["Hack Squat"], main: ["quads"], helps: ["glutes"] },
  { id: "pendulum-squat", name: "Pendulum Squat (Machine)", main: ["quads"], helps: ["glutes"] },
  { id: "press", name: "Leg Press (Machine)", also: ["Leg Press", "Seated Leg Press (Machine)"], main: ["quads", "glutes"], helps: ["hamstrings"] },
  { id: "leg-press-horizontal", name: "Leg Press Horizontal (Machine)", main: ["quads", "glutes"], helps: ["hamstrings"] },
  { id: "leg-extension", name: "Leg Extension (Machine)", also: ["Single Leg Extensions"], main: ["quads"] },
  { id: "curl", name: "Seated Leg Curl (Machine)", also: ["Hamstring curl", "Leg Curl (Machine)"], main: ["hamstrings"] },
  { id: "lying-leg-curl", name: "Lying Leg Curl (Machine)", main: ["hamstrings"] },
  { id: "standing-leg-curl", name: "Standing Leg Curls", main: ["hamstrings"] },
  { id: "nordic-curl", name: "Nordic Hamstrings Curls", main: ["hamstrings"], log: "body" },
  { id: "rdl", name: "Romanian Deadlift (Dumbbell)", also: ["Dumbbell Romanian Deadlift"], main: ["hamstrings", "glutes"], helps: ["back"], pair: true },
  { id: "rdl-barbell", name: "Romanian Deadlift (Barbell)", main: ["hamstrings", "glutes"], helps: ["back"] },
  { id: "deadlift-barbell", name: "Deadlift (Barbell)", main: ["glutes", "hamstrings", "back"], helps: ["quads", "core"] },
  { id: "deadlift-dumbbell", name: "Deadlift (Dumbbell)", main: ["glutes", "hamstrings"], helps: ["back", "quads"], pair: true },
  { id: "deadlift-trap-bar", name: "Deadlift (Trap bar)", main: ["glutes", "quads"], helps: ["hamstrings", "back"] },
  { id: "deadlift-sumo", name: "Sumo Deadlift", main: ["glutes", "quads"], helps: ["hamstrings", "back"] },
  { id: "good-morning", name: "Good Morning (Barbell)", main: ["hamstrings"], helps: ["glutes", "back"] },
  { id: "kettlebell-swing", name: "Kettlebell Swing", main: ["glutes", "hamstrings"], helps: ["core", "back"] },
  { id: "hip", name: "Hip Thrust (Barbell)", also: ["Hip Thrust"], main: ["glutes"], helps: ["hamstrings"] },
  { id: "hip-thrust-machine", name: "Hip Thrust (Machine)", main: ["glutes"], helps: ["hamstrings"] },
  { id: "glute-bridge", name: "Glute Bridge", main: ["glutes"], helps: ["hamstrings"], log: "body" },
  { id: "glute-kickback-machine", name: "Glute Kickback (Machine)", also: ["Standing Cable Glute Kickbacks"], main: ["glutes"], helps: ["hamstrings"] },
  { id: "hip-abduction", name: "Hip Abduction (Machine)", main: ["glutes"] },
  { id: "hip-adduction", name: "Hip Adduction (Machine)", main: ["glutes"], helps: ["hamstrings"] },
  { id: "lunge-dumbbell", name: "Lunge (Dumbbell)", also: ["Walking Lunge (Dumbbell)", "Reverse Lunge (Dumbbell)"], main: ["quads", "glutes"], helps: ["hamstrings"], pair: true },
  { id: "lunge-barbell", name: "Lunge (Barbell)", also: ["Reverse Lunge (Barbell)"], main: ["quads", "glutes"], helps: ["hamstrings"] },
  { id: "lunge", name: "Lunge", also: ["Walking Lunge", "Reverse Lunge"], main: ["quads", "glutes"], helps: ["hamstrings"], log: "body" },
  { id: "bulgarian-split-squat", name: "Bulgarian Split Squat", main: ["quads", "glutes"], helps: ["hamstrings"] },
  { id: "step", name: "Dumbbell Step Up", also: ["Low step-up, each leg", "Step Up (Dumbbell)"], main: ["quads", "glutes"], pair: true },
  { id: "step-up", name: "Step Up", main: ["quads", "glutes"], log: "body" },
  { id: "calf", name: "Standing Calf Raise (Machine)", also: ["Calf raise", "Standing Calf Raise", "Calf Extension (Machine)", "Calf Press (Machine)"], main: ["calves"] },
  { id: "calf-raise-dumbbell", name: "Standing Calf Raise (Dumbbell)", main: ["calves"] },
  { id: "seated-calf-raise", name: "Seated Calf Raise", main: ["calves"] },
  { id: "squat-machine", name: "Squat (Machine)", main: ["quads", "glutes"], helps: ["hamstrings"] },
  { id: "belt-squat", name: "Belt Squat (Machine)", main: ["quads", "glutes"] },
  { id: "box-squat-barbell", name: "Box Squat (Barbell)", main: ["quads", "glutes"], helps: ["hamstrings"] },
  { id: "leg-press-single", name: "Single Leg Press (Machine)", main: ["quads", "glutes"], helps: ["hamstrings"] },
  { id: "rdl-single", name: "Single Leg Romanian Deadlift (Dumbbell)", main: ["hamstrings", "glutes"] },
  { id: "hip-thrust-single", name: "Single Leg Hip Thrust", main: ["glutes"], helps: ["hamstrings"], log: "body" },
  { id: "pull-through", name: "Cable Pull Through", main: ["glutes"], helps: ["hamstrings"] },
  { id: "glute-ham-raise", name: "Glute Ham Raise", main: ["hamstrings"], helps: ["glutes"], log: "body" },
  { id: "wall-sit", name: "Wall Sit", main: ["quads"], log: "time" },

  // Core
  { id: "plank", name: "Plank", main: ["core"], log: "time" },
  { id: "side-plank", name: "Side Plank", main: ["core"], log: "time" },
  { id: "pallof", name: "Pallof Press (Cable)", also: ["Pallof press, each side", "Pallof Press"], main: ["core"] },
  { id: "crunch", name: "Crunch", also: ["Decline Crunch", "Sit Up"], main: ["core"], log: "body" },
  { id: "crunch-machine", name: "Crunch (Machine)", main: ["core"] },
  { id: "cable-crunch", name: "Cable Crunch", main: ["core"] },
  { id: "reverse-crunch", name: "Reverse Crunch", main: ["core"], log: "body" },
  { id: "bicycle-crunch", name: "Bicycle Crunch", main: ["core"], log: "body" },
  { id: "hanging-knee-raise", name: "Hanging Knee Raise", also: ["Knee Raise Parallel Bars"], main: ["core"], log: "body" },
  { id: "hanging-leg-raise", name: "Hanging Leg Raise", also: ["Leg Raise Parallel Bars"], main: ["core"], log: "body" },
  { id: "russian-twist", name: "Russian Twist (Bodyweight)", main: ["core"], log: "body" },
  { id: "dead-bug", name: "Dead Bug", main: ["core"], log: "body" },
  { id: "ab-wheel", name: "Ab Wheel", main: ["core"], log: "body" },
  { id: "farmers-walk", name: "Farmers Walk", main: ["core"], helps: ["back"], log: "distance" },
  { id: "bird-dog", name: "Bird Dog", main: ["core"], log: "body" },
  { id: "mountain-climber", name: "Mountain Climber", main: ["core"], log: "body" },
  { id: "torso-rotation", name: "Torso Rotation", main: ["core"] },
  { id: "cable-twist", name: "Cable Twist (Up to down)", main: ["core"] },

  // Cardio: no muscle counts, only time and distance
  { id: "running", name: "Running", main: [], log: "distance" },
  { id: "treadmill", name: "Treadmill", main: [], log: "distance" },
  { id: "walking", name: "Walking", main: [], log: "distance" },
  { id: "cycling", name: "Cycling", main: [], log: "distance" },
  { id: "spinning", name: "Spinning", main: [], log: "distance" },
  { id: "elliptical", name: "Elliptical Trainer", main: [], log: "distance" },
  { id: "rowing-machine", name: "Rowing Machine", main: [], log: "distance" },
  { id: "stair-machine", name: "Stair Machine", main: [], log: "time" },

  // Whole body and more cardio
  { id: "air-bike", name: "Air Bike", main: [], log: "distance" },
  { id: "skiing", name: "Skiing", main: [], log: "distance" },
  { id: "ski-erg", name: "Ski Erg", main: [], log: "distance" },
  { id: "swimming", name: "Swimming", main: [], log: "distance" },
  { id: "hiking", name: "Hiking", main: [], log: "distance" },
  { id: "battle-ropes", name: "Battle Ropes", main: [], log: "time" },
  { id: "thruster-barbell", name: "Thruster (Barbell)", main: [] },
  { id: "thruster-kettlebell", name: "Thruster (Kettlebell)", main: [] },
  { id: "wall-ball", name: "Wall Ball", main: [] },
  { id: "power-clean", name: "Power Clean", main: [] },
  { id: "burpee", name: "Burpee", main: [], log: "body" },
];

const plain = (name: string) => name.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, " ").trim();
const byName = new Map(exerciseCatalogue.flatMap(exercise => [exercise.name, ...exercise.also ?? []].map(name => [plain(name), exercise] as const)));
const byId = new Map(exerciseCatalogue.map(exercise => [exercise.id, exercise]));
export const exerciseById = (id: string) => byId.get(id);
/** Ignores capitals and punctuation. Undefined for an exercise someone made up, which then goes by its own name. */
export const exerciseByName = (name: string) => byName.get(plain(name));
