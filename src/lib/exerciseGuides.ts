import { exerciseById, exerciseCatalogue, muscles, type Muscle } from "./exerciseCatalogue.ts";
import { exercises } from "./fitnessPlan.ts";

/** How to do an exercise. Ids, names and muscles come from exerciseCatalogue.ts. */
export interface ExerciseGuide {
  /** Getting into position, including how to set the machine or bench. */
  setup: string;
  steps: string[];
  /** Where it should work, so you can tell whether you are doing it right. */
  feel: string;
  avoid: string[];
  /** Shown only to someone protecting a knee. */
  knee?: { text: string; skip?: boolean; instead?: string };
  /** The exercise whose drawing to borrow. Left out means its own, if there is one in src/assets/exercises. */
  art?: string;
  /** Said under the drawing when it does not show exactly this version. */
  drawing?: string;
  /** Names of the two drawings when they are not the start and the halfway point. */
  labels?: [string, string];
}

const shorter = "Stop a little above the depth where the knee feels loose or sore. A shorter range still counts.";

// Written for Nook. The drawings have their own license, see docs/exercise-drawing-credits.md.
export const exerciseGuides: Record<string, ExerciseGuide> = {
  // ---------- The 12-week plan ----------
  press: {
    setup: "Sit with your whole back and hips against the pad. Put your feet hip width apart in the middle of the plate, then release the safety handles.",
    steps: ["Start with your legs nearly straight, not locked.", "Lower the plate for two seconds, knees in line with your toes.", "Stop before your hips curl off the pad.", "Push through your whole foot back to the start."],
    feel: "Front of the thighs and glutes.", avoid: ["Snapping the knees straight at the top.", "Letting the knees fall inwards.", "Going so deep that your lower back rounds."],
    knee: { text: shorter + " Put your feet a little higher on the plate to take load off the knee." },
  },
  bench: {
    setup: "Sit on a flat bench with a dumbbell on each thigh. Lie back and bring them up over your chest. Keep both feet flat on the floor.",
    steps: ["Pull your shoulder blades back and down into the bench.", "Lower the dumbbells for two seconds to the sides of your chest.", "Keep your elbows at about 45 degrees to your body, not straight out.", "Press up until your arms are straight over your chest."],
    feel: "Chest, with help from the front of the shoulders and the triceps.", avoid: ["Flaring the elbows out at 90 degrees.", "Lifting your hips off the bench.", "Dropping the weights to the side when you finish. Bring them to your thighs and sit up."],
  },
  row: {
    setup: "Sit with your feet on the plates and knees slightly bent. Take the handle and sit tall, arms straight.",
    steps: ["Pull your shoulder blades back first.", "Pull the handle to your belly button, elbows close to your sides.", "Pause for one second.", "Let the handle go back for two seconds until your arms are straight."],
    feel: "Middle of the back, between the shoulder blades.", avoid: ["Rocking your upper body to move the weight.", "Shrugging your shoulders up to your ears."],
    knee: { text: "Keep the knees softly bent. To reach the handle, bend your knees instead of leaning over straight legs." },
  },
  rdl: {
    setup: "Stand with your feet hip width apart, a dumbbell in each hand in front of your thighs.",
    steps: ["Bend your knees slightly and keep that bend.", "Push your hips back as if closing a car door behind you.", "Slide the dumbbells down your legs, back flat, until the hamstrings stretch. For most people that is just below the knee.", "Push your hips forward to stand up, and squeeze your glutes."],
    feel: "A stretch in the back of the thighs, then glutes.", avoid: ["Rounding your back to get lower.", "Turning it into a squat by bending the knees more.", "Letting the weights drift away from your legs."],
    knee: { text: "Usually kind to the knee, because the knee barely moves. Keep both feet planted and do not turn while holding the weights." },
    drawing: "Stop just below the knee. The drawing goes lower than most people need.",
  },
  plank: {
    setup: "Lie face down. Put your elbows under your shoulders and your forearms flat on the floor.",
    steps: ["Lift your hips so you make one straight line from head to heels.", "Squeeze your glutes and pull your belly in.", "Breathe normally and look at the floor.", "Stop the set when your hips start to drop."],
    feel: "The whole front of your stomach. Not your lower back.", avoid: ["Letting your hips sag.", "Pushing your hips up high.", "Holding your breath."],
    knee: { text: "If straight legs bother the knee, rest both knees on a mat and keep the line from head to knees." },
    labels: ["Do this", "Not this"],
  },
  squat: {
    setup: "Put a box or bench behind you, about knee height. Hold one dumbbell upright against your chest with both hands. Feet shoulder width, toes slightly out.",
    steps: ["Push your hips back and bend your knees at the same time.", "Lower for two seconds until you lightly touch the box.", "Keep your chest up and your knees in line with your toes.", "Push the floor away and stand up."],
    feel: "Front of the thighs and glutes.", avoid: ["Dropping onto the box.", "Letting the knees cave in.", "Lifting your heels."],
    knee: { text: "Use a higher box if the lowest part feels unsteady. Keep both feet still while you hold the weight." },
    drawing: "Drawn with a dumbbell in each hand. Hold one dumbbell at your chest instead.",
  },
  pull: {
    setup: "Set the thigh pad so it holds your legs down. Take the bar a little wider than your shoulders, palms forward, and sit down with it.",
    steps: ["Lean back very slightly and lift your chest.", "Pull your elbows down towards your ribs.", "Bring the bar to the top of your chest and pause.", "Let it up for two seconds until your arms are straight."],
    feel: "The sides of your back, under the armpits.", avoid: ["Swinging backwards to start the pull.", "Pulling the bar behind your neck.", "Cutting the top short."],
  },
  ohp: {
    setup: "Set the bench nearly upright and sit with your back against it. Use your knees to help bring the dumbbells to shoulder height, palms forward.",
    steps: ["Tighten your stomach so your lower back does not arch.", "Press the dumbbells up until your arms are straight.", "Keep them over your shoulders, not in front of you.", "Lower for two seconds to about ear height."],
    feel: "Shoulders, with help from the triceps.", avoid: ["Arching your back to finish a rep.", "Banging the dumbbells together at the top."],
  },
  curl: {
    setup: "Line up your knee with the machine's turning point. The leg pad sits just above your heels, and the thigh pad holds your thighs still.",
    steps: ["Start with your legs nearly straight.", "Pull your heels towards you as far as is comfortable.", "Pause for one second.", "Take three seconds to go back."],
    feel: "Back of the thighs.", avoid: ["Letting the weight pull your legs back quickly.", "Lifting your hips to help."],
    knee: { text: "Strong hamstrings help hold the shin in place when the ACL is torn. If your surgeon used a hamstring tendon for a repair, ask your physio before loading this." },
  },
  pallof: {
    setup: "Set a cable or band at chest height. Stand side-on to it, hold the handle at your chest with both hands, and step away until it pulls.",
    steps: ["Stand with feet shoulder width apart and knees soft.", "Press your hands straight out in front of you.", "Hold for two seconds without letting the cable turn you.", "Bring your hands back to your chest. Do all reps, then face the other way."],
    feel: "The sides of your stomach, working to keep you still.", avoid: ["Letting your shoulders or hips turn towards the cable.", "Using so much weight that you have to lean."],
    knee: { text: "Nothing should turn here, including your knees. If you feel a twist in the knee, use less weight or kneel on a mat." },
    drawing: "Seen from above, with the cable on your left.",
  },
  hip: {
    setup: "Sit on the floor with your upper back against the side of a bench. Roll a padded bar over your hips. Feet flat, hip width apart.",
    steps: ["Tuck your chin and look forward.", "Push through your heels and lift your hips.", "Stop when your body is flat from shoulders to knees and your shins are upright.", "Squeeze your glutes for one second, then lower."],
    feel: "Glutes. If you feel your hamstrings more, bring your feet closer.", avoid: ["Arching your lower back at the top.", "Pushing through your toes."],
    knee: { text: "Usually comfortable, because the knee hardly moves. Keep your knees in line with your toes." },
  },
  incl: {
    setup: "Set the bench to about 30 degrees, usually the second notch. Sit with the dumbbells on your thighs, then lie back and bring them up.",
    steps: ["Pull your shoulder blades back and down.", "Lower the dumbbells for two seconds to the sides of your upper chest.", "Keep your elbows at about 45 degrees to your body.", "Press up until your arms are straight."],
    feel: "Upper chest and the front of the shoulders.", avoid: ["Setting the bench too steep, which turns it into a shoulder press.", "Bouncing at the bottom."],
  },
  crow: {
    setup: "Set a bench to about 45 degrees. Lie face down on it with your chest on the pad and your feet on the floor. Hold a dumbbell in each hand, arms hanging.",
    steps: ["Pull your shoulder blades together.", "Drive your elbows up and back towards your hips.", "Pause for one second at the top.", "Lower for two seconds until your arms hang straight."],
    feel: "Middle of the back and the back of the shoulders.", avoid: ["Lifting your chest off the pad.", "Shrugging towards your ears."],
    drawing: "A chest-supported row machine works the same way.",
  },
  step: {
    setup: "Use a box or step below knee height. Stand facing it with a dumbbell in each hand, or hold a rail with one hand.",
    steps: ["Put your whole foot on the box.", "Lean forward slightly and push through that heel until you stand on it.", "Keep your knee in line with your toes.", "Lower yourself for two to three seconds. Do all reps on one leg, then switch."],
    feel: "Front of the thigh and glute of the leg on the box.", avoid: ["Pushing off with the back foot.", "Letting the knee fall inwards.", "Dropping down on the way back."],
    knee: { text: "Start with a very low step and no weight, next to something you can hold. Do not turn on the box." },
    drawing: "The step in the drawing is high. Use one below your knee.",
  },
  calf: {
    setup: "Stand with the balls of your feet on the edge of the step and your heels hanging off. Put your shoulders under the pads, or hold something for balance.",
    steps: ["Let your heels sink until you feel a stretch.", "Push up onto your toes as high as you can.", "Pause for one second.", "Lower for two seconds."],
    feel: "Calves.", avoid: ["Bouncing at the bottom.", "Bending your knees to get the weight up."],
    knee: { text: "Keep the knees straight but not locked back. The seated version is the easier choice on a sore day." },
  },

  // ---------- Chest ----------
  "bench-press-barbell": {
    setup: "Lie with your eyes under the bar and feet flat. Hold the bar a little wider than your shoulders. Use the safety arms or ask someone to spot you.",
    steps: ["Pull your shoulder blades back and down, then lift the bar out over your chest.", "Lower it for two seconds to the middle of your chest.", "Keep your wrists straight and elbows at about 45 degrees.", "Press up and slightly back, over your shoulders."],
    feel: "Chest, front of the shoulders and triceps.", avoid: ["Bouncing the bar off your chest.", "Lifting your hips.", "Lifting alone with collars on and no safety arms."],
  },
  "incline-bench-barbell": {
    setup: "Set the bench to about 30 degrees. Lie back with your eyes under the bar and hold it a little wider than your shoulders.",
    steps: ["Pull your shoulder blades back and lift the bar out.", "Lower it for two seconds to your upper chest, just below the collarbone.", "Press up until your arms are straight over your shoulders."],
    feel: "Upper chest and the front of the shoulders.", avoid: ["Lowering the bar to your stomach.", "Lifting without safety arms or a spotter."],
  },
  "decline-bench-barbell": {
    setup: "Hook your legs under the pads and lie back. Hold the bar a little wider than your shoulders. Have someone hand you the bar.",
    steps: ["Pull your shoulder blades back.", "Lower the bar for two seconds to the bottom of your chest.", "Press up until your arms are straight."],
    feel: "Lower part of the chest.", avoid: ["Letting the bar drift towards your neck.", "Doing it without a spotter."],
  },
  "chest-press-machine": {
    setup: "Set the seat so the handles are level with the middle of your chest. Sit with your back and head against the pad.",
    steps: ["Pull your shoulder blades back against the pad.", "Push the handles forward until your arms are nearly straight.", "Go back for two seconds, until your hands are beside your chest."],
    feel: "Chest and triceps.", avoid: ["Setting the seat too low, so you push at neck height.", "Letting the weight stack slam."],
  },
  "push-up": {
    setup: "Put your hands on the floor a little wider than your shoulders. Make a straight line from head to heels.",
    steps: ["Tighten your stomach and glutes.", "Lower your chest towards the floor, elbows at about 45 degrees.", "Push the floor away until your arms are straight."],
    feel: "Chest, triceps and stomach.", avoid: ["Letting your hips sag.", "Flaring your elbows straight out."],
    knee: { text: "To make it easier, put your hands on a bench instead of kneeling, so there is no pressure on the knee." },
  },
  "chest-fly-dumbbell": {
    setup: "Lie on a flat bench with light dumbbells over your chest, palms facing each other, elbows slightly bent.",
    steps: ["Open your arms wide in an arc for three seconds.", "Stop when you feel a stretch, at about chest height.", "Bring them back up as if hugging a barrel. Keep the same bend in your elbows."],
    feel: "A stretch and then a squeeze across the chest.", avoid: ["Going too heavy. Use about half of your pressing weight.", "Bending the elbows more to turn it into a press."],
  },
  "cable-fly": {
    setup: "Set both pulleys above shoulder height. Take a handle in each hand, step forward and lean in slightly.",
    steps: ["Start with your arms open and elbows slightly bent.", "Bring your hands down and together in front of your hips.", "Squeeze for one second.", "Open your arms for two to three seconds until you feel a stretch."],
    feel: "Chest, mostly the lower and inner part.", avoid: ["Pressing with the triceps.", "Letting the cables pull your shoulders back hard."],
    knee: { text: "Take a small step and keep both feet pointing forward. Do not turn when you pick up or return the handles." },
  },
  "chest-fly-machine": {
    setup: "Set the seat so your elbows are level with your shoulders. Sit with your back against the pad and your forearms on the pads or hands on the handles.",
    steps: ["Bring your arms together in front of your chest.", "Squeeze for one second.", "Open for three seconds until you feel a light stretch."],
    feel: "Chest.", avoid: ["Letting your shoulders roll forward.", "Going so far back that the front of the shoulder hurts."],
  },
  "chest-dip": {
    setup: "Hold the parallel bars and lift yourself up with straight arms. Use the assisted machine if you cannot do 5 good reps.",
    steps: ["Lean your upper body forward.", "Lower for two seconds until your elbows are bent to about 90 degrees.", "Push back up until your arms are straight."],
    feel: "Lower chest and triceps.", avoid: ["Going so low that your shoulders hurt.", "Swinging your legs."],
    knee: { text: "Step down onto a box at the end. Do not drop or jump off the bars." },
  },

  // ---------- Back ----------
  "pull-up": {
    setup: "Hold the bar a little wider than your shoulders, palms facing away. Use a band or the assisted machine if you cannot do 5 good reps.",
    steps: ["Hang with straight arms and pull your shoulders down.", "Pull your elbows towards your ribs until your chin is over the bar.", "Lower for two to three seconds until your arms are straight."],
    feel: "Sides of the back and the biceps.", avoid: ["Kicking or swinging.", "Doing half reps from the top."],
    knee: { text: "Use a step to reach the bar and to come down. Do not jump up or drop off." },
  },
  "chin-up": {
    setup: "Hold the bar at shoulder width, palms facing you. Use a band or the assisted machine if you need help.",
    steps: ["Hang with straight arms and pull your shoulders down.", "Pull up until your chin is over the bar.", "Lower for two to three seconds until your arms are straight."],
    feel: "Biceps and the sides of the back.", avoid: ["Swinging.", "Stopping halfway down."],
    knee: { text: "Use a step to reach the bar and to come down. Do not jump up or drop off." },
  },
  "inverted-row": {
    setup: "Set a bar at about hip height. Lie under it and hold it a little wider than your shoulders, body straight, heels on the floor.",
    steps: ["Tighten your stomach and glutes.", "Pull your chest to the bar.", "Pause, then lower for two seconds."],
    feel: "Middle of the back.", avoid: ["Letting your hips drop.", "Reaching with your chin instead of your chest."],
    knee: { text: "Bending the knees with your feet flat makes it easier and is fine for the knee." },
  },
  "straight-arm-pulldown": {
    setup: "Set the pulley high. Stand a step back, hold the bar at shoulder width and lean forward slightly.",
    steps: ["Keep your arms nearly straight the whole time.", "Push the bar down in an arc to your thighs.", "Squeeze for one second.", "Let it up for two seconds to about eye height."],
    feel: "Sides of the back.", avoid: ["Bending the elbows, which turns it into a triceps exercise.", "Rocking your body."],
  },
  "bent-over-row-barbell": {
    setup: "Hold the bar a little wider than your shoulders. Bend your knees slightly and push your hips back until your upper body is close to flat.",
    steps: ["Keep your back flat and stomach tight.", "Pull the bar to your belly button.", "Pause, then lower for two seconds until your arms are straight."],
    feel: "Middle and sides of the back.", avoid: ["Standing up a little more with each rep.", "Rounding your lower back."],
    knee: { text: "You hold a bent position for the whole set. If the knee gets tired, use the seated row or the chest-supported row.", instead: "crow" },
    drawing: "Drawn with palms facing forward. Palms facing your legs is the usual version.",
  },
  "dumbbell-row": {
    setup: "Put one hand and the same-side knee on a bench. Keep your back flat and hold a dumbbell in the other hand, arm hanging.",
    steps: ["Pull the dumbbell towards your hip, elbow close to your side.", "Pause for one second.", "Lower for two seconds until your arm is straight. Finish one side, then switch."],
    feel: "Side and middle of the back.", avoid: ["Turning your upper body to lift the weight.", "Pulling the dumbbell to your shoulder."],
    knee: { text: "If kneeling on the bench is uncomfortable, stand with both feet on the floor and rest only your hand on the bench." },
  },
  "t-bar-row": {
    setup: "Stand over the bar with your knees slightly bent. Push your hips back, keep your back flat and take the handles.",
    steps: ["Pull the bar towards your stomach.", "Squeeze your shoulder blades together.", "Lower for two seconds until your arms are straight."],
    feel: "Middle of the back.", avoid: ["Rounding your back.", "Jerking the weight up with your legs."],
    knee: { text: "You hold a bent position for the whole set. A machine with a chest pad is easier on the knee.", instead: "crow" },
  },
  "deadlift-barbell": {
    setup: "Stand with the bar over the middle of your feet, feet hip width apart. Bend down and hold the bar just outside your legs.",
    steps: ["Lift your chest and flatten your back before the bar moves.", "Push the floor away and keep the bar against your legs.", "Stand tall and squeeze your glutes. Do not lean back.", "Push your hips back and lower the bar under control."],
    feel: "Glutes, back of the thighs and the whole back.", avoid: ["Rounding your lower back.", "Jerking the bar off the floor.", "Letting the bar swing away from your legs."],
    knee: { text: "Start light. Lifting from blocks or a rack means less knee bend. The Romanian deadlift is the calmer choice while the knee is unsteady.", instead: "rdl" },
  },
  "rdl-barbell": {
    setup: "Stand tall with the bar against your thighs, hands just outside your legs, feet hip width apart.",
    steps: ["Bend your knees slightly and keep that bend.", "Push your hips back and slide the bar down your legs, back flat.", "Stop when your hamstrings stretch, usually just below the knee.", "Push your hips forward to stand up."],
    feel: "A stretch in the back of the thighs, then glutes.", avoid: ["Rounding your back to get lower.", "Letting the bar drift forward."],
    knee: { text: "Usually kind to the knee, because the knee barely moves. Keep both feet planted." },
    drawing: "The bar goes only to just below the knee, not down to the floor as drawn.",
  },
  "good-morning": {
    setup: "Put a light bar across your upper back, not your neck. Feet shoulder width apart, knees slightly bent.",
    steps: ["Tighten your stomach.", "Push your hips back and lean forward with a flat back.", "Stop when your hamstrings stretch.", "Push your hips forward to stand up."],
    feel: "Back of the thighs and lower back.", avoid: ["Going heavy before you can keep your back flat.", "Rounding your back."],
  },
  "back-extension": {
    setup: "Set the pad just below your hip bones so you can bend at the hips. Hook your heels under the rollers and cross your arms.",
    steps: ["Lower your upper body with a flat back.", "Lift until your body is one straight line.", "Squeeze your glutes for one second."],
    feel: "Glutes, back of the thighs and lower back.", avoid: ["Bending backwards past a straight line.", "Swinging up."],
    knee: { text: "Keep the knees slightly bent. If the pad presses your shins and the knee feels pulled, skip it and do hip thrusts.", instead: "hip" },
  },
  superman: {
    setup: "Lie face down on a mat with your arms stretched out in front of you.",
    steps: ["Lift your arms, chest and legs a little off the floor.", "Hold for two seconds.", "Lower slowly."],
    feel: "Lower back and glutes.", avoid: ["Throwing your head back.", "Lifting as high as you can. A few centimetres is enough."],
  },
  "shrug-barbell": {
    setup: "Stand tall and hold the bar in front of your thighs, hands at shoulder width.",
    steps: ["Lift your shoulders straight up towards your ears.", "Hold for one second.", "Lower for two seconds."],
    feel: "Between your neck and shoulders.", avoid: ["Rolling your shoulders in circles.", "Bending your elbows."],
  },
  "shrug-dumbbell": {
    setup: "Stand tall with a dumbbell in each hand at your sides.",
    steps: ["Lift your shoulders straight up towards your ears.", "Hold for one second.", "Lower for two seconds."],
    feel: "Between your neck and shoulders.", avoid: ["Rolling your shoulders in circles.", "Pushing your head forward."],
  },
  "pullover-dumbbell": {
    setup: "Lie on a flat bench and hold one dumbbell over your chest with both hands. Keep your feet flat on the floor.",
    steps: ["Keep a slight bend in your elbows.", "Lower the dumbbell behind your head for three seconds until you feel a stretch.", "Bring it back over your chest in the same arc."],
    feel: "Sides of the back and the chest.", avoid: ["Arching your lower back.", "Going further than your shoulders allow."],
  },

  // ---------- Shoulders ----------
  "overhead-press-barbell": {
    setup: "Hold the bar at your collarbone, hands just outside your shoulders. Sit with back support, or stand with your feet hip width apart.",
    steps: ["Tighten your stomach and glutes.", "Press the bar straight up, moving your head back slightly to let it pass.", "Finish with the bar over the middle of your head.", "Lower for two seconds to your collarbone."],
    feel: "Shoulders and triceps.", avoid: ["Leaning back to push.", "Using your legs to start the rep."],
    drawing: "Drawn sitting. Standing works the same way.",
  },
  "shoulder-press-machine": {
    setup: "Set the seat so the handles are at shoulder height. Sit with your back against the pad.",
    steps: ["Press up until your arms are nearly straight.", "Lower for two seconds to about ear height."],
    feel: "Shoulders and triceps.", avoid: ["Arching your lower back.", "Starting with the handles far below your shoulders."],
  },
  "arnold-press": {
    setup: "Sit with back support. Hold the dumbbells in front of your shoulders with your palms facing you.",
    steps: ["Press up while turning your palms to face forward.", "Finish with your arms straight over your shoulders.", "Turn your palms back as you lower for two seconds."],
    feel: "Front and side of the shoulders.", avoid: ["Rushing the turn.", "Arching your back."],
  },
  "lateral-raise-dumbbell": {
    setup: "Stand with a light dumbbell in each hand at your sides, elbows slightly bent.",
    steps: ["Lift your arms out to the sides, leading with your elbows.", "Stop at shoulder height.", "Lower for two to three seconds."],
    feel: "Side of the shoulders.", avoid: ["Swinging your body. If you have to, the weight is too heavy.", "Lifting above shoulder height with your shoulders shrugged."],
  },
  "front-raise-dumbbell": {
    setup: "Stand with a light dumbbell in each hand in front of your thighs.",
    steps: ["Lift one or both arms straight in front of you.", "Stop at shoulder height.", "Lower for two to three seconds."],
    feel: "Front of the shoulders.", avoid: ["Leaning back to swing the weight up."],
  },
  "rear-delt-dumbbell": {
    setup: "Lie face down on a bench, or bend forward with a flat back. Let light dumbbells hang with your palms facing each other.",
    steps: ["Keep your elbows slightly bent.", "Lift your arms out to the sides to shoulder height.", "Pause, then lower for two seconds."],
    feel: "Back of the shoulders.", avoid: ["Pulling your elbows back like a row.", "Using heavy weights and swinging."],
  },
  "upright-row-dumbbell": {
    setup: "Stand with the dumbbells in front of your thighs, palms facing you.",
    steps: ["Pull your elbows up and out to the sides.", "Stop when your elbows reach shoulder height.", "Lower for two seconds."],
    feel: "Side of the shoulders and the upper back.", avoid: ["Pulling your elbows above your shoulders, which can pinch.", "Holding your hands very close together."],
  },
  "upright-row-cable": {
    setup: "Attach a bar to the low pulley. Stand close and hold it at about shoulder width.",
    steps: ["Pull your elbows up and out to the sides.", "Stop when your elbows reach shoulder height.", "Lower for two seconds."],
    feel: "Side of the shoulders and the upper back.", avoid: ["Pulling your elbows above your shoulders, which can pinch.", "Leaning back."],
  },

  // ---------- Arms ----------
  "bicep-curl-dumbbell": {
    setup: "Stand with a dumbbell in each hand, arms straight, palms facing forward.",
    steps: ["Keep your elbows at your sides.", "Curl the weights to your shoulders.", "Lower for two to three seconds until your arms are straight."],
    feel: "Front of the upper arms.", avoid: ["Swinging your back.", "Letting your elbows move forward."],
  },
  "bicep-curl-barbell": {
    setup: "Stand and hold the bar at shoulder width, palms facing forward.",
    steps: ["Keep your elbows at your sides.", "Curl the bar to your upper chest.", "Lower for two to three seconds until your arms are straight."],
    feel: "Front of the upper arms.", avoid: ["Leaning back to lift the bar.", "Stopping halfway down."],
  },
  "bicep-curl-cable": {
    setup: "Attach a bar to the low pulley. Stand close, hold it with palms up and arms straight.",
    steps: ["Keep your elbows at your sides.", "Curl the bar to your upper chest.", "Lower for two to three seconds."],
    feel: "Front of the upper arms.", avoid: ["Leaning back.", "Letting your elbows move forward."],
  },
  "hammer-curl-dumbbell": {
    setup: "Stand with a dumbbell in each hand, palms facing your sides.",
    steps: ["Keep your palms facing each other the whole time.", "Curl the weights to your shoulders.", "Lower for two to three seconds."],
    feel: "Outside of the upper arms and the forearms.", avoid: ["Swinging.", "Turning your wrists."],
  },
  "hammer-curl-cable": {
    setup: "Attach a rope to the low pulley. Hold the ends with your palms facing each other.",
    steps: ["Keep your elbows at your sides.", "Curl the rope to your shoulders.", "Lower for two to three seconds."],
    feel: "Outside of the upper arms and the forearms.", avoid: ["Leaning back.", "Letting your elbows move forward."],
  },
  "concentration-curl": {
    setup: "Sit on a bench with your legs apart. Rest the back of your upper arm against the inside of your thigh, arm hanging.",
    steps: ["Curl the dumbbell to your shoulder without moving your upper arm.", "Squeeze for one second.", "Lower for three seconds. Finish one side, then switch."],
    feel: "Front of the upper arm.", avoid: ["Pushing with your leg.", "Rocking your body."],
  },
  "preacher-curl-barbell": {
    setup: "Set the seat so your armpits rest on the top of the pad. Hold the bar at shoulder width, palms up.",
    steps: ["Start with your arms nearly straight.", "Curl the bar up until your forearms are upright.", "Lower for three seconds."],
    feel: "Front of the upper arms.", avoid: ["Dropping into the bottom, which is hard on the elbow.", "Lifting your elbows off the pad."],
  },
  "bicep-curl-machine": {
    setup: "Set the seat so your upper arms lie flat on the pad and your elbows line up with the machine's turning point.",
    steps: ["Curl the handles towards your shoulders.", "Squeeze for one second.", "Lower for three seconds until your arms are nearly straight."],
    feel: "Front of the upper arms.", avoid: ["Lifting your elbows off the pad.", "Letting the weight drop."],
  },
  "triceps-pushdown": {
    setup: "Attach a bar to the high pulley. Stand close with your elbows at your sides and forearms just above level.",
    steps: ["Push the bar down until your arms are straight.", "Squeeze for one second.", "Let it up for two seconds without moving your elbows."],
    feel: "Back of the upper arms.", avoid: ["Leaning your body weight on the bar.", "Letting your elbows move forward."],
  },
  "triceps-rope-pushdown": {
    setup: "Attach a rope to the high pulley. Stand close, hold the ends with your palms facing each other, elbows at your sides.",
    steps: ["Push down and pull the ends of the rope apart.", "Straighten your arms and squeeze for one second.", "Let it up for two seconds without moving your elbows."],
    feel: "Back of the upper arms.", avoid: ["Leaning over the rope.", "Letting your elbows move forward."],
  },
  "skullcrusher-barbell": {
    setup: "Lie on a flat bench and hold a light bar over your shoulders, hands at shoulder width or closer.",
    steps: ["Keep your upper arms still.", "Bend your elbows and lower the bar towards your forehead for three seconds.", "Straighten your arms again."],
    feel: "Back of the upper arms.", avoid: ["Letting your elbows spread wide.", "Going heavy. The bar is over your face."],
  },
  "triceps-extension-dumbbell": {
    setup: "Stand or sit tall. Hold one dumbbell with both hands under the top plate, arms straight over your head.",
    steps: ["Keep your upper arms close to your head.", "Bend your elbows and lower the dumbbell behind your head for three seconds.", "Straighten your arms again."],
    feel: "Back of the upper arms, with a stretch.", avoid: ["Arching your lower back.", "Letting your elbows spread wide."],
    labels: ["Lowered", "Arms straight"],
  },
  "triceps-kickback": {
    setup: "Put one hand and knee on a bench with a flat back. Hold a light dumbbell, upper arm level with your body, elbow bent.",
    steps: ["Straighten your arm behind you.", "Squeeze for one second.", "Bend your elbow again slowly. Finish one side, then switch."],
    feel: "Back of the upper arm.", avoid: ["Swinging your upper arm.", "Using too much weight to get the arm straight."],
    knee: { text: "If kneeling on the bench is uncomfortable, stand with both feet on the floor and rest only your hand on the bench." },
  },
  "triceps-dip": {
    setup: "Hold the parallel bars and lift yourself up with straight arms. Use the assisted machine if you cannot do 5 good reps.",
    steps: ["Stay upright and keep your elbows close to your body.", "Lower for two seconds until your elbows are bent to about 90 degrees.", "Push back up until your arms are straight."],
    feel: "Back of the upper arms.", avoid: ["Going so low that your shoulders hurt.", "Leaning far forward."],
    knee: { text: "Step down onto a box at the end. Do not drop or jump off the bars." },
  },
  "bench-dip": {
    setup: "Sit on the edge of a bench with your hands beside your hips. Slide forward off the bench with your legs out in front.",
    steps: ["Lower your hips for two seconds, staying close to the bench.", "Stop when your elbows reach 90 degrees.", "Push back up."],
    feel: "Back of the upper arms.", avoid: ["Going lower than 90 degrees, which strains the front of the shoulder.", "Moving away from the bench."],
    knee: { text: "Bend your knees and keep your feet flat. That is easier and avoids pressing the knee straight." },
  },
  "bench-press-close-grip": {
    setup: "Lie on a flat bench and hold the bar at shoulder width. Use the safety arms or a spotter.",
    steps: ["Pull your shoulder blades back.", "Lower the bar to the bottom of your chest, elbows close to your body.", "Press up until your arms are straight."],
    feel: "Back of the upper arms and chest.", avoid: ["Holding the bar narrower than your shoulders, which strains the wrists.", "Flaring your elbows."],
  },

  // ---------- Legs and glutes ----------
  "squat-barbell": {
    setup: "Set the safety arms just below your lowest point. Put the bar on your upper back, not your neck. Feet shoulder width, toes slightly out.",
    steps: ["Breathe in and tighten your stomach.", "Push your hips back and bend your knees for two seconds.", "Go as low as you can with a flat back and your heels down.", "Push the floor away and stand up."],
    feel: "Front of the thighs and glutes.", avoid: ["Letting your knees cave in.", "Lifting your heels.", "Rounding your lower back at the bottom."],
    knee: { text: "Get used to the goblet squat to a box first. It is easier to stop safely if the knee gives.", instead: "squat" },
  },
  "squat-smith": {
    setup: "Stand with the bar on your upper back and your feet slightly in front of it. Set the safety stops.",
    steps: ["Turn the bar to unlock it.", "Lower for two seconds, knees in line with your toes.", "Push up through your whole foot.", "Turn the bar to lock it when you finish."],
    feel: "Front of the thighs and glutes.", avoid: ["Putting your feet so far forward that they slip.", "Letting your knees cave in."],
    knee: { text: shorter + " Set the safety stops just below that depth." },
  },
  "squat-dumbbell": {
    setup: "Stand with a dumbbell in each hand at your sides. Feet shoulder width, toes slightly out.",
    steps: ["Push your hips back and bend your knees for two seconds.", "Keep your chest up and heels down.", "Push the floor away and stand up."],
    feel: "Front of the thighs and glutes.", avoid: ["Leaning far forward.", "Letting your knees cave in."],
    knee: { text: "Put a box or bench behind you so the depth is the same every time." },
  },
  "front-squat": {
    setup: "Rest the bar on the front of your shoulders with your elbows high. Feet shoulder width, toes slightly out.",
    steps: ["Keep your elbows up and your upper body tall.", "Lower for two seconds.", "Push the floor away and stand up."],
    feel: "Front of the thighs.", avoid: ["Dropping your elbows, which rolls the bar forward.", "Lifting your heels."],
    knee: { text: "This puts more load on the front of the knee than other squats. Use the goblet squat to a box instead.", skip: true, instead: "squat" },
  },
  "hack-squat": {
    setup: "Lie back against the pad with your shoulders under the supports. Put your feet shoulder width apart in the middle of the plate.",
    steps: ["Release the safety handles.", "Lower for two seconds, knees in line with your toes.", "Push through your whole foot back up, without locking your knees."],
    feel: "Front of the thighs.", avoid: ["Letting your hips or back lift off the pad.", "Dropping fast into the bottom."],
    knee: { text: "This bends the knee deeply under load. Use the leg press with a short range instead.", skip: true, instead: "press" },
  },
  "lunge-dumbbell": {
    setup: "Stand tall with a dumbbell in each hand and clear space in front of you.",
    steps: ["Take a long step forward.", "Lower straight down until both knees are bent to about 90 degrees.", "Push through your front heel to step back. Switch legs."],
    feel: "Front of the thigh and glute of the front leg.", avoid: ["Letting your front knee fall inwards.", "Taking a short step, which pushes the knee far forward."],
    knee: { text: "Landing on a forward step is what an unsteady knee handles worst. Do low step-ups instead.", skip: true, instead: "step" },
  },
  "lunge-barbell": {
    setup: "Put the bar on your upper back. Start inside a rack with clear space in front of you.",
    steps: ["Take a long step forward.", "Lower straight down until both knees are bent to about 90 degrees.", "Push through your front heel to step back. Switch legs."],
    feel: "Front of the thigh and glute of the front leg.", avoid: ["Leaning forward with the bar.", "Letting your front knee fall inwards."],
    knee: { text: "Landing on a forward step with a bar on your back is risky if the knee gives. Do low step-ups instead.", skip: true, instead: "step" },
  },
  "leg-extension": {
    setup: "Line up your knee with the machine's turning point. The pad sits just above your ankles, and your back is against the seat.",
    steps: ["Straighten your legs for one second.", "Squeeze at the top.", "Lower for three seconds."],
    feel: "Front of the thighs.", avoid: ["Kicking the weight up.", "Lifting your hips off the seat."],
    knee: { text: "With a torn ACL, heavy leg extensions pull the shin forward. Skip it until a physio clears it, and use the leg press.", skip: true, instead: "press" },
  },
  "lying-leg-curl": {
    setup: "Lie face down with your knees just off the edge of the pad. The roller sits just above your heels.",
    steps: ["Press your hips into the pad.", "Pull your heels towards your glutes.", "Pause, then take three seconds to go back."],
    feel: "Back of the thighs.", avoid: ["Lifting your hips.", "Letting the weight pull your legs straight quickly."],
    knee: { text: "Strong hamstrings help a knee without an ACL. Keep it slow, and stop before the leg is fully straight if that feels loose." },
  },
  "standing-leg-curl": {
    setup: "Stand with your thigh against the pad and the roller just above your heel. Hold the handles.",
    steps: ["Pull your heel towards your glutes.", "Pause for one second.", "Take three seconds to go back. Finish one leg, then switch."],
    feel: "Back of the thigh.", avoid: ["Leaning forward to help.", "Swinging your leg."],
    knee: { text: "Your other knee carries you while you stand. If that is the sore one, use the seated version.", instead: "curl" },
  },
  "glute-bridge": {
    setup: "Lie on your back with your knees bent and feet flat, hip width apart. Arms at your sides.",
    steps: ["Push through your heels and lift your hips.", "Stop when your body is straight from shoulders to knees.", "Squeeze your glutes for two seconds, then lower."],
    feel: "Glutes. If you feel your hamstrings more, bring your feet closer.", avoid: ["Arching your lower back.", "Letting your knees fall outwards."],
    knee: { text: "A good choice on sore days. It works the glutes with almost no knee movement." },
  },
  "hip-abduction": {
    setup: "Sit with your back against the pad and the leg pads on the outside of your knees.",
    steps: ["Push your knees apart as far as is comfortable.", "Pause for one second.", "Come back for three seconds."],
    feel: "Side of the hips and glutes.", avoid: ["Letting the weight snap your legs together.", "Rocking your upper body."],
    knee: { text: "Use pads that press above the knee, not on the lower leg, so nothing pulls sideways on the joint." },
  },
  "hip-adduction": {
    setup: "Sit with your back against the pad and the leg pads on the inside of your knees. Set a starting width that feels like a light stretch.",
    steps: ["Squeeze your knees together.", "Pause for one second.", "Open for three seconds."],
    feel: "Inside of the thighs.", avoid: ["Starting too wide.", "Letting the weight pull your legs open quickly."],
    knee: { text: "Use pads that press above the knee, not on the lower leg, so nothing pulls sideways on the joint." },
  },
  "glute-kickback-machine": {
    setup: "Face the machine and hold it with both hands. Put one foot against the plate, or strap the cable to your ankle.",
    steps: ["Lean forward slightly and keep your stomach tight.", "Push your leg straight back until your glute squeezes.", "Come back for two seconds. Finish one side, then switch."],
    feel: "Glute of the moving leg.", avoid: ["Arching your lower back to go higher.", "Swinging."],
    knee: { text: "A strap at the ankle pulls on the knee. Put it just above the knee, or do hip thrusts instead.", instead: "hip" },
  },
  "seated-calf-raise": {
    setup: "Sit with the balls of your feet on the step and the pad on your lower thighs, just above the knees.",
    steps: ["Let your heels sink until you feel a stretch.", "Push up as high as you can.", "Pause, then lower for two seconds."],
    feel: "Lower part of the calves.", avoid: ["Bouncing at the bottom.", "Doing half reps."],
    knee: { text: "Usually comfortable. The pad should rest on your thighs, not on the kneecaps." },
  },

  // ---------- Core ----------
  crunch: {
    setup: "Lie on your back with your knees bent, or your lower legs on a bench. Hands across your chest or lightly at your ears.",
    steps: ["Press your lower back into the floor.", "Curl your shoulders up towards your hips and breathe out.", "Pause, then lower for two seconds."],
    feel: "Front of the stomach.", avoid: ["Pulling on your neck.", "Sitting all the way up."],
  },
  "cable-crunch": {
    setup: "Attach a rope to the high pulley. Kneel or sit facing it and hold the rope beside your head.",
    steps: ["Keep your hips still.", "Curl your ribs down towards your hips.", "Pause, then come up for two seconds."],
    feel: "Front of the stomach.", avoid: ["Pulling with your arms.", "Sitting back with your hips."],
    knee: { text: "Use the sitting version, or a thick pad, if kneeling is uncomfortable." },
  },
  "side-plank": {
    setup: "Lie on your side with your elbow under your shoulder and your feet on top of each other.",
    steps: ["Lift your hips until your body is straight.", "Hold and breathe normally.", "Stop when your hips drop, then switch sides."],
    feel: "The side of your stomach closest to the floor.", avoid: ["Letting your hips sink.", "Rolling your chest towards the floor."],
    knee: { text: "This pushes sideways on a straight knee. Bend both knees and rest on them, so the load stays above the joint." },
  },
  "bicycle-crunch": {
    setup: "Lie on your back with your hands lightly at your ears and your knees lifted.",
    steps: ["Bring one elbow towards the opposite knee while the other leg goes straight.", "Switch sides slowly.", "Keep your lower back on the floor."],
    feel: "Front and sides of the stomach.", avoid: ["Pulling on your neck.", "Going fast. Slow is harder."],
  },
  "reverse-crunch": {
    setup: "Lie on your back with your knees bent and your arms flat at your sides.",
    steps: ["Pull your knees towards your chest.", "Curl your hips a little off the floor.", "Lower for three seconds without letting your back arch."],
    feel: "Lower part of the stomach.", avoid: ["Swinging your legs.", "Lifting your hips with a jerk."],
  },
  "ab-wheel": {
    setup: "Kneel on a mat with the wheel or a round-plated bar under your shoulders.",
    steps: ["Tighten your stomach and glutes.", "Roll forward only as far as you can keep your back flat.", "Pull back with your stomach."],
    feel: "The whole front of the stomach.", avoid: ["Letting your lower back sag.", "Going all the way out on your first try."],
    knee: { text: "Your kneecaps carry your weight here. Use a thick pad, or do a plank instead.", instead: "plank" },
    drawing: "Drawn with a barbell. A wheel works the same way.",
  },

  // ---------- Chest, more versions ----------
  "bench-press-smith": {
    setup: "Lie so the bar comes down to the middle of your chest. Hold it a little wider than your shoulders and set the safety stops just above your chest.",
    steps: ["Pull your shoulder blades back and turn the bar to unlock it.", "Lower for two seconds to the middle of your chest.", "Press up until your arms are straight.", "Turn the bar to lock it when you finish."],
    feel: "Chest, front of the shoulders and triceps.", avoid: ["Lying too far up or down, so the bar lands on your neck or stomach.", "Forgetting the safety stops."],
  },
  "incline-bench-smith": {
    setup: "Set the bench to about 30 degrees, placed so the bar comes down to your upper chest. Set the safety stops just above your chest.",
    steps: ["Pull your shoulder blades back and turn the bar to unlock it.", "Lower for two seconds to your upper chest.", "Press up until your arms are straight.", "Turn the bar to lock it when you finish."],
    feel: "Upper chest and the front of the shoulders.", avoid: ["Setting the bench too steep.", "Flaring your elbows straight out."],
  },
  "decline-bench-dumbbell": {
    setup: "Hook your legs under the pads, sit with the dumbbells on your thighs, then lie back slowly and bring them over your chest.",
    steps: ["Pull your shoulder blades back.", "Lower for two seconds to the sides of your lower chest.", "Press up until your arms are straight."],
    feel: "Lower part of the chest.", avoid: ["Using weights you cannot get up again. Have someone take them if needed.", "Flaring your elbows straight out."],
  },
  "decline-bench-machine": {
    setup: "Set the seat so the handles are level with the bottom of your chest. Sit with your back against the pad.",
    steps: ["Push the handles forward and down until your arms are nearly straight.", "Pause for one second.", "Go back for two seconds."],
    feel: "Lower part of the chest and triceps.", avoid: ["Shrugging your shoulders.", "Letting the weight stack slam."],
  },
  "incline-chest-press-machine": {
    setup: "Set the seat so the handles are level with your upper chest. Sit with your back against the pad.",
    steps: ["Push the handles up and forward until your arms are nearly straight.", "Pause for one second.", "Go back for two seconds."],
    feel: "Upper chest and the front of the shoulders.", avoid: ["Shrugging your shoulders.", "Lifting your back off the pad."],
  },
  "incline-chest-fly-dumbbell": {
    setup: "Set the bench to about 30 degrees. Hold light dumbbells over your upper chest, palms facing each other, elbows slightly bent.",
    steps: ["Open your arms wide in an arc for three seconds.", "Stop when you feel a stretch, at about chest height.", "Bring them back up with the same bend in your elbows."],
    feel: "Upper chest.", avoid: ["Going too heavy.", "Turning it into a press by bending the elbows more."],
  },
  "kneeling-push-up": {
    setup: "Kneel on a mat with your hands a little wider than your shoulders. Make a straight line from head to knees.",
    steps: ["Tighten your stomach and glutes.", "Lower your chest towards the floor, elbows at about 45 degrees.", "Push the floor away until your arms are straight."],
    feel: "Chest and triceps.", avoid: ["Sticking your hips up.", "Letting your hips sag."],
    knee: { text: "Skip it if kneeling is uncomfortable. Push-ups with your hands on a bench are just as easy.", instead: "incline-push-up" },
  },
  "incline-push-up": {
    setup: "Put your hands on a bench or a fixed bar, a little wider than your shoulders. Walk your feet back until your body is straight.",
    steps: ["Tighten your stomach and glutes.", "Lower your chest to the edge for two seconds.", "Push away until your arms are straight. A higher edge makes it easier."],
    feel: "Chest and triceps.", avoid: ["Letting your hips sag.", "Using a bench that can slide."],
    art: "push-up", drawing: "Drawn on the floor. Put your hands on a bench instead.",
  },
  "decline-push-up": {
    setup: "Put your feet on a bench and your hands on the floor, a little wider than your shoulders.",
    steps: ["Tighten your stomach so your back stays straight.", "Lower your chest towards the floor for two seconds.", "Push the floor away until your arms are straight."],
    feel: "Upper chest, shoulders and triceps.", avoid: ["Letting your hips sag.", "Starting with a high bench."],
    knee: { text: "Step your feet up and down one at a time. Do not hop." },
  },
  "chest-dip-assisted": {
    setup: "Choose how much the machine helps: more weight means more help. Hold the bars and place your knees or feet on the platform.",
    steps: ["Lean your upper body forward.", "Lower for two seconds until your elbows are bent to about 90 degrees.", "Push back up until your arms are straight."],
    feel: "Lower chest and triceps.", avoid: ["Going so low that your shoulders hurt.", "Stepping off while the platform is pushed down."],
    knee: { text: "If kneeling on the platform is uncomfortable, stand on it. Step off slowly, because it rises quickly." },
    art: "chest-dip", drawing: "Drawn without the machine. Your knees or feet rest on its platform.",
  },

  // ---------- Back, more versions ----------
  "lat-pulldown-machine": {
    setup: "Set the seat and thigh pad so you can just reach the handles with straight arms.",
    steps: ["Lift your chest and pull your shoulders down.", "Pull your elbows towards your ribs.", "Pause, then let it up for two seconds until your arms are straight."],
    feel: "Sides of the back.", avoid: ["Swinging backwards.", "Shrugging at the top."],
  },
  "pull-up-assisted": {
    setup: "Choose how much the machine helps: more weight means more help. Hold the bar with your palms facing away and place your knees or feet on the platform.",
    steps: ["Start with straight arms and pull your shoulders down.", "Pull your elbows towards your ribs until your chin is over the bar.", "Lower for two to three seconds until your arms are straight."],
    feel: "Sides of the back and the biceps.", avoid: ["Doing half reps.", "Stepping off while the platform is pushed down."],
    knee: { text: "If kneeling on the platform is uncomfortable, stand on it. Step off slowly, because it rises quickly." },
    art: "pull-up", drawing: "Drawn without the machine. Your knees or feet rest on its platform.",
  },
  "chin-up-assisted": {
    setup: "Choose how much the machine helps: more weight means more help. Hold the bar with your palms facing you and place your knees or feet on the platform.",
    steps: ["Start with straight arms and pull your shoulders down.", "Pull up until your chin is over the bar.", "Lower for two to three seconds until your arms are straight."],
    feel: "Biceps and the sides of the back.", avoid: ["Doing half reps.", "Stepping off while the platform is pushed down."],
    knee: { text: "If kneeling on the platform is uncomfortable, stand on it. Step off slowly, because it rises quickly." },
    art: "chin-up", drawing: "Drawn without the machine. Your knees or feet rest on its platform.",
  },
  "seated-row-machine": {
    setup: "Set the seat so the handles are level with your stomach and the chest pad lets you just reach them with straight arms.",
    steps: ["Pull your shoulder blades back first.", "Pull your elbows back past your sides.", "Pause, then let it go back for two seconds."],
    feel: "Middle of the back.", avoid: ["Pushing off the pad with your chest.", "Shrugging towards your ears."],
  },
  "bent-over-row-dumbbell": {
    setup: "Hold a dumbbell in each hand. Bend your knees slightly and push your hips back until your upper body is close to flat.",
    steps: ["Keep your back flat and stomach tight.", "Pull both dumbbells towards your hips.", "Pause, then lower for two seconds."],
    feel: "Middle and sides of the back.", avoid: ["Standing up a little more with each rep.", "Rounding your lower back."],
    knee: { text: "You hold a bent position for the whole set. If the knee gets tired, lie on a bench for it instead.", instead: "crow" },
  },
  "back-extension-machine": {
    setup: "Sit with the pad against your upper back and your feet flat on the footrest.",
    steps: ["Tighten your stomach.", "Push back against the pad until your body is nearly straight.", "Come back for three seconds."],
    feel: "Lower back.", avoid: ["Bending backwards too far.", "Jerking into the pad."],
  },
  "rack-pull": {
    setup: "Set the bar on the rack at about knee height. Stand with it against your legs and hold it just outside them.",
    steps: ["Lift your chest and flatten your back.", "Push your feet into the floor and your hips forward until you stand tall.", "Push your hips back and lower the bar to the rack."],
    feel: "Glutes and the whole back.", avoid: ["Leaning back at the top.", "Rounding your back because the weight is too heavy."],
    knee: { text: "Less knee bend than a full deadlift. Start light and do not turn while holding the bar." },
  },

  // ---------- Shoulders, more versions ----------
  "seated-overhead-press-barbell": {
    setup: "Set the bench nearly upright inside a rack. Hold the bar just outside your shoulders, feet flat on the floor.",
    steps: ["Tighten your stomach and lift the bar out.", "Lower it for two seconds to about chin height.", "Press up until your arms are straight over your head."],
    feel: "Shoulders and triceps.", avoid: ["Arching your back off the pad.", "Lowering the bar behind your neck."],
  },
  "overhead-press-smith": {
    setup: "Place a nearly upright bench so the bar comes down just in front of your face. Hold it just outside your shoulders.",
    steps: ["Turn the bar to unlock it.", "Lower for two seconds to about chin height.", "Press up until your arms are straight.", "Turn the bar to lock it when you finish."],
    feel: "Shoulders and triceps.", avoid: ["Sitting too far forward, so the bar hits your head.", "Arching your back."],
  },
  "lateral-raise-cable": {
    setup: "Set the pulley at its lowest point. Stand side-on and hold the handle in the hand furthest from it.",
    steps: ["Keep a slight bend in your elbow.", "Lift your arm out to the side to shoulder height.", "Lower for two to three seconds. Finish one side, then switch."],
    feel: "Side of the shoulder.", avoid: ["Leaning away to swing it up.", "Shrugging."],
  },
  "lateral-raise-machine": {
    setup: "Set the seat so your shoulders line up with the machine's turning points. Rest your arms against the pads.",
    steps: ["Push your elbows out and up to shoulder height.", "Pause for one second.", "Lower for two to three seconds."],
    feel: "Side of the shoulders.", avoid: ["Shrugging.", "Pushing with your hands instead of your elbows."],
  },
  "rear-delt-machine": {
    setup: "Sit facing the pad with your chest against it. Set the seat so the handles are at shoulder height.",
    steps: ["Keep your elbows slightly bent.", "Open your arms out to the sides until they are in line with your shoulders.", "Pause, then go back for two seconds."],
    feel: "Back of the shoulders.", avoid: ["Shrugging.", "Lifting your chest off the pad."],
  },
  "rear-delt-cable": {
    setup: "Set the pulleys low or at shoulder height. Hold the left cable in your right hand and the right cable in your left.",
    steps: ["Keep your elbows slightly bent.", "Open your arms out to the sides to shoulder height.", "Pause, then go back for two seconds."],
    feel: "Back of the shoulders.", avoid: ["Pulling your elbows back like a row.", "Using too much weight."],
    drawing: "Drawn sitting with low cables. Standing with the cables at shoulder height works too.",
  },
  "face-pull": {
    setup: "Set a cable with a rope at about eye height. Hold the ends with your thumbs towards you and step back until your arms are straight.",
    steps: ["Pull the middle of the rope towards your eyes.", "Pull the ends apart, so your hands finish beside your ears.", "Pause, then go back for two seconds."],
    feel: "Back of the shoulders and between the shoulder blades.", avoid: ["Leaning back to move the weight.", "Letting your elbows drop, which turns it into a row."],
  },
  "upright-row-barbell": {
    setup: "Stand and hold the bar in front of your thighs at about shoulder width.",
    steps: ["Pull your elbows up and out to the sides.", "Stop when your elbows reach shoulder height.", "Lower for two seconds."],
    feel: "Side of the shoulders and the upper back.", avoid: ["Pulling your elbows above your shoulders, which can pinch.", "Holding your hands very close together."],
  },
  "pike-push-up": {
    setup: "Start in a push-up position. Walk your feet in and lift your hips until your body makes an upside-down V.",
    steps: ["Bend your elbows and lower the top of your head towards the floor.", "Stop just above the floor.", "Push back up until your arms are straight."],
    feel: "Shoulders and triceps.", avoid: ["Letting your hips drop, which turns it into a push-up.", "Dropping onto your head."],
  },

  // ---------- Arms, more versions ----------
  "preacher-curl-dumbbell": {
    setup: "Set the seat so your armpit rests on the top of the pad. Hold a dumbbell with your palm up.",
    steps: ["Start with your arm nearly straight.", "Curl the weight up until your forearm is upright.", "Lower for three seconds. Finish one side, then switch."],
    feel: "Front of the upper arm.", avoid: ["Dropping into the bottom, which is hard on the elbow.", "Lifting your elbow off the pad."],
  },
  "triceps-extension-cable": {
    setup: "Attach a rope to a low or middle pulley. Turn your back to it and hold the rope behind your head, elbows pointing forward.",
    steps: ["Keep your upper arms still beside your head.", "Straighten your arms up and forward.", "Bend your elbows slowly for three seconds."],
    feel: "Back of the upper arms, with a stretch.", avoid: ["Arching your lower back.", "Letting your elbows spread wide."],
    knee: { text: "Turn around with small steps before you pick up the weight, not by twisting on one foot." },
  },
  "triceps-extension-machine": {
    setup: "Set the seat so your upper arms rest flat on the pad and your elbows line up with the machine's turning point.",
    steps: ["Push the handles until your arms are straight.", "Squeeze for one second.", "Go back for three seconds."],
    feel: "Back of the upper arms.", avoid: ["Lifting your elbows off the pad.", "Letting the weight drop."],
  },
  "skullcrusher-dumbbell": {
    setup: "Lie on a flat bench with a light dumbbell in each hand over your shoulders, palms facing each other.",
    steps: ["Keep your upper arms still.", "Bend your elbows and lower the dumbbells beside your head for three seconds.", "Straighten your arms again."],
    feel: "Back of the upper arms.", avoid: ["Letting your elbows spread wide.", "Going heavy. The weights are over your face."],
  },
  "triceps-dip-assisted": {
    setup: "Choose how much the machine helps: more weight means more help. Hold the bars and place your knees or feet on the platform.",
    steps: ["Stay upright and keep your elbows close to your body.", "Lower for two seconds until your elbows are bent to about 90 degrees.", "Push back up until your arms are straight."],
    feel: "Back of the upper arms.", avoid: ["Going so low that your shoulders hurt.", "Stepping off while the platform is pushed down."],
    knee: { text: "If kneeling on the platform is uncomfortable, stand on it. Step off slowly, because it rises quickly." },
    art: "triceps-dip", drawing: "Drawn without the machine. Your knees or feet rest on its platform.",
  },
  "seated-dip-machine": {
    setup: "Sit with your back against the pad and hold the handles at your sides, elbows bent.",
    steps: ["Push the handles down until your arms are straight.", "Squeeze for one second.", "Let them up for two seconds."],
    feel: "Back of the upper arms.", avoid: ["Shrugging your shoulders.", "Leaning forward to push."],
  },

  // ---------- Legs and glutes, more versions ----------
  "squat-bodyweight": {
    setup: "Stand with your feet shoulder width apart and toes slightly out. Hold your arms in front of you for balance.",
    steps: ["Push your hips back and bend your knees for two seconds.", "Keep your chest up and heels down.", "Push the floor away and stand up."],
    feel: "Front of the thighs and glutes.", avoid: ["Letting your knees cave in.", "Lifting your heels."],
    knee: { text: "Put a chair behind you and sit back to it. Hold on to something if the knee feels unsteady." },
    art: "squat-dumbbell", drawing: "Drawn with dumbbells. Do it without.",
  },
  "pendulum-squat": {
    setup: "Stand on the plate with your back against the pad and your shoulders under the supports. Feet shoulder width apart.",
    steps: ["Release the safety handle.", "Lower for two to three seconds, knees in line with your toes.", "Push through your whole foot back up, without locking your knees."],
    feel: "Front of the thighs.", avoid: ["Dropping into the bottom.", "Lifting your heels."],
    knee: { text: "This bends the knee very deeply under load. Use the leg press with a short range instead.", skip: true, instead: "press" },
  },
  "leg-press-horizontal": {
    setup: "Set the seat so your knees are bent to about 90 degrees. Put your feet hip width apart in the middle of the plate.",
    steps: ["Push through your whole foot until your legs are nearly straight.", "Pause without locking your knees.", "Go back for two seconds."],
    feel: "Front of the thighs and glutes.", avoid: ["Snapping the knees straight.", "Letting your knees fall inwards."],
    knee: { text: shorter + " Move the seat further back to bend the knee less." },
  },
  "nordic-curl": {
    setup: "Kneel on a thick pad with your ankles held down by a partner or a fixed bar.",
    steps: ["Keep a straight line from knees to head.", "Lean forward as slowly as you can.", "Catch yourself with your hands and push back up."],
    feel: "Back of the thighs, very strongly.", avoid: ["Bending at the hips.", "Doing many reps at first. Three or four is enough."],
    knee: { text: "This is a very heavy load on a kneeling knee. Use the seated hamstring curl until a physio clears it.", skip: true, instead: "curl" },
  },
  "deadlift-dumbbell": {
    setup: "Stand with your feet hip width apart and a dumbbell at the outside of each foot.",
    steps: ["Push your hips back, bend your knees and take the weights with a flat back.", "Push the floor away and stand tall.", "Push your hips back and lower the weights close to your legs."],
    feel: "Glutes, back of the thighs and back.", avoid: ["Rounding your lower back.", "Letting the weights drift forward."],
    knee: { text: "Put the dumbbells on a low step to start, so the knee bends less." },
  },
  "deadlift-trap-bar": {
    setup: "Stand in the middle of the bar with your feet hip width apart. Hold the handles at their centre. Most bars have high handles, which are easier.",
    steps: ["Lift your chest and flatten your back.", "Push the floor away until you stand tall.", "Push your hips back and lower the bar under control."],
    feel: "Front of the thighs, glutes and back.", avoid: ["Rounding your lower back.", "Leaning back at the top."],
    knee: { text: "Use the high handles and a light weight first. Step out of the bar, do not turn inside it." },
  },
  "deadlift-sumo": {
    setup: "Stand with your feet wide and toes turned out. Hold the bar with your hands inside your legs.",
    steps: ["Lift your chest and flatten your back.", "Push your knees out over your toes.", "Push the floor away and stand tall.", "Lower the bar under control."],
    feel: "Glutes, inside of the thighs and back.", avoid: ["Letting your knees cave in.", "Rounding your lower back."],
    knee: { text: "The wide stance pushes sideways on the knee. The Romanian deadlift keeps it in a straight line.", instead: "rdl" },
  },
  "kettlebell-swing": {
    setup: "Stand with your feet shoulder width apart and the kettlebell an arm's length in front of you. Hold it with both hands.",
    steps: ["Push your hips back and swing the weight between your legs, back flat.", "Snap your hips forward so the weight floats to chest height.", "Let it fall and push your hips back again."],
    feel: "Glutes and back of the thighs.", avoid: ["Squatting instead of bending at the hips.", "Lifting the weight with your arms."],
    knee: { text: "Fast movement is hard to stop if the knee gives. Do the slow version instead: a Romanian deadlift.", skip: true, instead: "rdl" },
  },
  "hip-thrust-machine": {
    setup: "Sit with your upper back against the pad and the belt or pad across your hips. Feet flat, hip width apart.",
    steps: ["Release the safety handle.", "Push through your heels and lift your hips until your body is flat from shoulders to knees.", "Squeeze your glutes for one second, then lower for two."],
    feel: "Glutes.", avoid: ["Arching your lower back at the top.", "Pushing through your toes."],
    knee: { text: "Usually comfortable, because the knee hardly moves. Keep your knees in line with your toes." },
    art: "hip", drawing: "Drawn with a bar and a bench. The machine gives you the same position.",
  },
  lunge: {
    setup: "Stand tall with clear space in front of you, hands on your hips.",
    steps: ["Take a long step forward.", "Lower straight down until both knees are bent to about 90 degrees.", "Push through your front heel to step back. Switch legs."],
    feel: "Front of the thigh and glute of the front leg.", avoid: ["Letting your front knee fall inwards.", "Taking a short step."],
    knee: { text: "Landing on a forward step is what an unsteady knee handles worst. Do low step-ups instead.", skip: true, instead: "step" },
    art: "lunge-dumbbell", drawing: "Drawn with dumbbells. Do it without.",
  },
  "bulgarian-split-squat": {
    setup: "Stand a long step in front of a bench and rest the top of your back foot on it.",
    steps: ["Lower straight down for two seconds.", "Stop when your front thigh is almost level.", "Push through your front heel. Finish one leg, then switch."],
    feel: "Front of the thigh and glute of the front leg.", avoid: ["Standing too close to the bench.", "Pushing with your back foot."],
    knee: { text: "All your weight is on one bent knee and balance is hard. Do low step-ups next to a rail instead.", skip: true, instead: "step" },
  },
  "step-up": {
    setup: "Use a box or step below knee height. Stand facing it, next to something you can hold.",
    steps: ["Put your whole foot on the box.", "Lean forward slightly and push through that heel until you stand on it.", "Lower yourself for two to three seconds. Do all reps on one leg, then switch."],
    feel: "Front of the thigh and glute of the leg on the box.", avoid: ["Pushing off with the back foot.", "Letting the knee fall inwards."],
    knee: { text: "Start with a very low step. Do not turn on the box." },
    drawing: "Drawn with dumbbells and a high bench. Use no weight and a step below your knee.",
    art: "step",
  },
  "calf-raise-dumbbell": {
    setup: "Stand with the balls of your feet on a step and your heels hanging off. Hold a dumbbell in one hand and something steady with the other.",
    steps: ["Let your heels sink until you feel a stretch.", "Push up onto your toes as high as you can.", "Pause, then lower for two seconds."],
    feel: "Calves.", avoid: ["Bouncing at the bottom.", "Bending your knees."],
    knee: { text: "Do it flat on the floor if balancing on a step feels unsteady." },
    art: "calf", drawing: "Drawn on a machine. Hold a dumbbell in one hand instead.",
  },

  // ---------- Core, more versions ----------
  "crunch-machine": {
    setup: "Set the seat so the pads rest on your chest or the handles sit beside your head. Feet flat or behind the rollers.",
    steps: ["Curl your ribs down towards your hips and breathe out.", "Pause for one second.", "Come up for two to three seconds."],
    feel: "Front of the stomach.", avoid: ["Pulling with your arms.", "Using so much weight that you jerk."],
  },
  "hanging-knee-raise": {
    setup: "Hang from a bar, or rest your forearms on the pads of the raised chair, legs straight down.",
    steps: ["Tighten your stomach.", "Lift your knees to hip height and curl your hips up slightly.", "Lower for two to three seconds."],
    feel: "Lower part of the stomach.", avoid: ["Swinging.", "Dropping your legs."],
    knee: { text: "Use a step to reach the bar and to come down. Do not jump up or drop off." },
  },
  "hanging-leg-raise": {
    setup: "Hang from a bar, or rest your forearms on the pads of the raised chair, legs straight down.",
    steps: ["Tighten your stomach.", "Lift your legs, nearly straight, to hip height.", "Lower for three seconds."],
    feel: "Front of the stomach and the hips.", avoid: ["Swinging.", "Starting with this if knee raises are still hard."],
    knee: { text: "Use a step to reach the bar and to come down. Do not jump up or drop off." },
  },
  "russian-twist": {
    setup: "Sit on a mat with your knees bent and heels on the floor. Lean back until your stomach works, back straight.",
    steps: ["Hold your hands together in front of your chest.", "Turn your ribs to one side.", "Pause, then turn to the other side."],
    feel: "Sides of the stomach.", avoid: ["Rounding your back.", "Moving only your arms."],
    knee: { text: "Keep your feet and knees still and turn only your upper body. The Pallof press trains the same muscles without any turning.", instead: "pallof" },
  },
  "dead-bug": {
    setup: "Lie on your back with your arms pointing up and your knees above your hips, bent to 90 degrees.",
    steps: ["Press your lower back into the floor and keep it there.", "Slowly lower one arm behind you and straighten the opposite leg.", "Come back and switch sides."],
    feel: "Deep in the front of the stomach.", avoid: ["Letting your lower back lift.", "Rushing."],
    knee: { text: "Gentle on the knee, because nothing presses on it." },
  },
  "farmers-walk": {
    setup: "Pick up a heavy dumbbell in each hand with a flat back. Have a clear, straight lane.",
    steps: ["Stand tall with your shoulders down.", "Walk with short, even steps.", "Stop, then put the weights down with a flat back."],
    feel: "Hands, upper back and stomach.", avoid: ["Leaning to one side.", "Rushing the turn."],
    knee: { text: "Walk in a straight line. To turn around, put the weights down first or take small steps in a wide curve." },
  },

  // ---------- More from Hevy's list ----------
  "floor-press-barbell": {
    setup: "Lie on the floor under a bar set low in a rack, knees bent. Hold it a little wider than your shoulders.",
    steps: ["Pull your shoulder blades back and lift the bar out over your chest.", "Lower for two seconds until your upper arms touch the floor.", "Pause without relaxing, then press up."],
    feel: "Chest and triceps.", avoid: ["Bouncing your elbows off the floor.", "Lifting without safety arms or a spotter."],
  },
  "floor-press-dumbbell": {
    setup: "Lie on the floor with your knees bent and a dumbbell in each hand over your chest.",
    steps: ["Lower for two seconds until your upper arms touch the floor.", "Keep your elbows at about 45 degrees to your body.", "Pause, then press up until your arms are straight."],
    feel: "Chest and triceps.", avoid: ["Bouncing your elbows off the floor.", "Flaring your elbows straight out."],
  },
  "svend-press": {
    setup: "Stand tall and press a light plate between your palms in front of your chest.",
    steps: ["Squeeze the plate hard the whole time.", "Push it straight forward until your arms are straight.", "Bring it back to your chest for two seconds."],
    feel: "Inner part of the chest.", avoid: ["Letting the squeeze go.", "Shrugging your shoulders."],
  },
  "lat-pulldown-single": {
    setup: "Attach one handle to the high pulley. Set the thigh pad so it holds your legs down and take the handle with a straight arm.",
    steps: ["Sit tall and pull your shoulder down.", "Pull your elbow towards your hip.", "Pause, then let it up for two seconds. Finish one side, then switch."],
    feel: "Side of the back.", avoid: ["Leaning to the side to help.", "Shrugging at the top."],
  },
  "cable-row-single": {
    setup: "Attach one handle to the low pulley. Sit tall with your knees slightly bent and your arm straight.",
    steps: ["Pull your shoulder blade back first.", "Pull your elbow back past your side.", "Pause, then go back for two seconds. Finish one side, then switch."],
    feel: "Middle and side of the back.", avoid: ["Turning your upper body to help.", "Rocking back."],
    knee: { text: "Keep the knees softly bent. Use the seat, not a split stance on your feet." },
  },
  "meadows-row": {
    setup: "Put one end of a bar in a corner or holder. Stand side-on to the loaded end, bend forward with a flat back and rest your free forearm on your front thigh.",
    steps: ["Hold the end of the bar with one hand.", "Pull your elbow up and back.", "Pause, then lower for two seconds. Finish one side, then switch."],
    feel: "Side of the back and back of the shoulder.", avoid: ["Turning your body to lift.", "Rounding your back."],
    knee: { text: "You lean on a bent front knee for the whole set. Use the chest-supported row instead.", instead: "crow" },
  },
  "landmine-row": {
    setup: "Put one end of a bar in a corner or holder. Stand over it, knees slightly bent, and hold the loaded end with a handle or both hands.",
    steps: ["Push your hips back until your upper body is close to flat.", "Pull the bar towards your stomach.", "Pause, then lower for two seconds."],
    feel: "Middle of the back.", avoid: ["Rounding your back.", "Standing up a little more with each rep."],
    knee: { text: "You hold a bent position for the whole set. A row with your chest on a pad is easier on the knee.", instead: "crow" },
  },
  "pullover-machine": {
    setup: "Set the seat so your shoulders line up with the machine's turning points. Put your elbows on the pads or hold the bar.",
    steps: ["Start with your arms up until you feel a stretch.", "Push down in an arc with your elbows until the bar reaches your stomach.", "Pause, then go back for three seconds."],
    feel: "Sides of the back.", avoid: ["Pushing with your hands.", "Arching your lower back."],
  },
  "front-raise-plate": {
    setup: "Stand tall and hold a light plate by its sides in front of your thighs.",
    steps: ["Lift it straight in front of you to shoulder height.", "Pause for one second.", "Lower for two to three seconds."],
    feel: "Front of the shoulders.", avoid: ["Leaning back to swing it up."],
  },
  "front-raise-barbell": {
    setup: "Stand tall with a light bar in front of your thighs, palms facing you.",
    steps: ["Lift the bar in front of you to shoulder height with nearly straight arms.", "Pause for one second.", "Lower for two to three seconds."],
    feel: "Front of the shoulders.", avoid: ["Leaning back to swing it up.", "Shrugging."],
  },
  "front-raise-cable": {
    setup: "Attach a handle to the low pulley. Stand with your back to it and the handle beside your thigh.",
    steps: ["Lift your arm in front of you to shoulder height.", "Pause for one second.", "Lower for two to three seconds. Finish one side, then switch."],
    feel: "Front of the shoulder.", avoid: ["Leaning forward to pull.", "Lifting above shoulder height."],
  },
  "push-press": {
    setup: "Hold the bar at your collarbone, hands just outside your shoulders, feet hip width apart.",
    steps: ["Bend your knees a little.", "Straighten your legs fast and use that push to press the bar overhead.", "Lower it to your collarbone under control."],
    feel: "Shoulders, triceps and legs.", avoid: ["Turning the small dip into a squat.", "Leaning back."],
    knee: { text: "The fast push and the catch load the knee suddenly. Press from a seat instead.", skip: true, instead: "ohp" },
  },
  "landmine-press": {
    setup: "Put one end of a bar in a corner or holder. Stand facing it and hold the other end at your shoulder with one hand.",
    steps: ["Tighten your stomach.", "Press the bar up and forward until your arm is straight.", "Lower for two seconds to your shoulder. Finish one side, then switch."],
    feel: "Front of the shoulder and upper chest.", avoid: ["Twisting your body to push.", "Arching your back."],
    knee: { text: "Stand with your feet side by side. Do not turn your hips as you press." },
  },
  "cross-body-hammer-curl": {
    setup: "Stand with a dumbbell in each hand, palms facing your sides.",
    steps: ["Curl one dumbbell across your body towards the opposite shoulder.", "Keep your palm facing you.", "Lower for two to three seconds, then switch arms."],
    feel: "Outside of the upper arm and the forearm.", avoid: ["Swinging your body.", "Lifting your elbow away from your side."],
    labels: ["One arm", "Then the other"],
  },
  "curl-21s": {
    setup: "Stand and hold a light bar at shoulder width, palms facing forward. Use about half of your normal curl weight.",
    steps: ["Do 7 reps from the bottom to halfway up.", "Do 7 reps from halfway to the top.", "Do 7 full reps. That is one set of 21."],
    feel: "Front of the upper arms, strongly.", avoid: ["Starting too heavy.", "Swinging your back near the end."],
    art: "bicep-curl-barbell", drawing: "Drawn as a full curl. The first 14 reps cover only half of it.",
  },
  "reverse-curl-barbell": {
    setup: "Stand and hold a light bar at shoulder width with your palms facing your thighs.",
    steps: ["Keep your elbows at your sides and your wrists straight.", "Curl the bar up to your chest.", "Lower for two to three seconds."],
    feel: "Top of the forearms and the outside of the upper arms.", avoid: ["Letting your wrists bend back.", "Swinging."],
  },
  "reverse-curl-dumbbell": {
    setup: "Stand with a light dumbbell in each hand, palms facing your thighs.",
    steps: ["Keep your elbows at your sides and your wrists straight.", "Curl the weights up with your palms facing down.", "Lower for two to three seconds."],
    feel: "Top of the forearms and the outside of the upper arms.", avoid: ["Letting your wrists bend.", "Swinging."],
  },
  "zottman-curl": {
    setup: "Stand with a light dumbbell in each hand, palms facing forward.",
    steps: ["Curl the weights to your shoulders.", "Turn your palms to face down at the top.", "Lower for three seconds with your palms down, then turn them back."],
    feel: "Front of the upper arms on the way up, forearms on the way down.", avoid: ["Using your normal curl weight.", "Rushing the way down."],
  },
  "spider-curl-dumbbell": {
    setup: "Lie with your chest on a steep incline bench and let your arms hang straight down, palms facing forward.",
    steps: ["Keep your upper arms still and hanging.", "Curl the weights up.", "Squeeze, then lower for three seconds."],
    feel: "Front of the upper arms.", avoid: ["Swinging your upper arms.", "Lifting your chest off the pad."],
    drawing: "Drawn with a barbell on a curl bench. Dumbbells on an incline bench work the same way.",
  },
  "triceps-press-seated": {
    setup: "Sit tall with back support. Hold one dumbbell with both hands over your head, arms straight.",
    steps: ["Keep your upper arms close to your head.", "Lower the dumbbell behind your head for three seconds.", "Straighten your arms again."],
    feel: "Back of the upper arms, with a stretch.", avoid: ["Arching your lower back.", "Letting your elbows spread wide."],
    labels: ["Lowered", "Arms straight"],
  },
  "triceps-press-wide-elbow": {
    setup: "Lie on a flat bench with light dumbbells over your chest, palms facing your feet.",
    steps: ["Point your elbows out to the sides.", "Bend them and lower the dumbbells to the middle of your chest.", "Straighten your arms again."],
    feel: "Back of the upper arms.", avoid: ["Going heavy, which strains the elbows.", "Dropping the weights onto your chest."],
  },
  "triceps-pushdown-single": {
    setup: "Attach one handle to the high pulley. Stand close with your elbow at your side.",
    steps: ["Push down until your arm is straight.", "Squeeze for one second.", "Let it up for two seconds without moving your elbow. Finish one side, then switch."],
    feel: "Back of the upper arm.", avoid: ["Leaning to the side.", "Letting your elbow move forward."],
  },
  "triceps-extension-single": {
    setup: "Stand or sit tall with one light dumbbell held straight over your shoulder.",
    steps: ["Keep your upper arm close to your head.", "Lower the dumbbell behind your head for three seconds.", "Straighten your arm again. Finish one side, then switch."],
    feel: "Back of the upper arm, with a stretch.", avoid: ["Arching your lower back.", "Letting your elbow drift outwards."],
    labels: ["Lowered", "Arm straight"],
  },
  "triceps-kickback-cable": {
    setup: "Set the pulley low. Face it, lean forward with a flat back and hold the cable with your upper arm level with your body.",
    steps: ["Straighten your arm behind you.", "Squeeze for one second.", "Bend your elbow again for two seconds. Finish one side, then switch."],
    feel: "Back of the upper arm.", avoid: ["Swinging your upper arm.", "Standing up as you push."],
  },
  "triceps-extension-barbell": {
    setup: "Stand or sit tall with a light bar over your head, hands a little closer than your shoulders.",
    steps: ["Keep your upper arms close to your head.", "Lower the bar behind your head for three seconds.", "Straighten your arms again."],
    feel: "Back of the upper arms, with a stretch.", avoid: ["Arching your lower back.", "Letting your elbows spread wide."],
    labels: ["Lowered", "Arms straight"],
  },
  "squat-machine": {
    setup: "Stand with your shoulders under the pads and your feet shoulder width apart, toes slightly out.",
    steps: ["Release the safety handles.", "Lower for two seconds, knees in line with your toes.", "Push through your whole foot back up, without locking your knees."],
    feel: "Front of the thighs and glutes.", avoid: ["Letting your knees cave in.", "Lifting your heels."],
    knee: { text: shorter + " Set the machine's stop at that depth if it has one." },
  },
  "belt-squat": {
    setup: "Put the belt around your hips and clip it to the machine. Stand with your feet shoulder width apart and hold the rail.",
    steps: ["Release the safety handle.", "Push your hips back and lower for two seconds.", "Push the floor away and stand up."],
    feel: "Front of the thighs and glutes.", avoid: ["Letting the belt pull you forward.", "Letting your knees cave in."],
    knee: { text: shorter + " Keep hold of the rail the whole time." },
  },
  "box-squat-barbell": {
    setup: "Put a box or bench behind you, about knee height, inside a rack with the safety arms set. Rest the bar on your upper back, not your neck.",
    steps: ["Push your hips back and lower for two seconds.", "Sit lightly on the box and stay tight.", "Push the floor away and stand up."],
    feel: "Glutes, and front and back of the thighs.", avoid: ["Dropping onto the box.", "Rocking back and forth to stand up."],
    knee: { text: "Use a higher box. Get used to the goblet version first, which is easier to stop safely.", instead: "squat" },
  },
  "leg-press-single": {
    setup: "Sit as for a normal leg press, with one foot in the middle of the plate and the other on the floor. Use less than half of your normal weight.",
    steps: ["Release the safety handles.", "Lower for two seconds, knee in line with your toes.", "Push back without locking your knee. Finish one leg, then switch."],
    feel: "Front of the thigh and glute.", avoid: ["Letting your knee fall inwards.", "Lifting one hip off the pad."],
    knee: { text: shorter + " Start with the good leg and let the other one set the weight for both." },
    art: "press", drawing: "Drawn with both legs. Use one.",
  },
  "rdl-single": {
    setup: "Stand on one leg with that knee slightly bent and a light dumbbell in your hand. Stand next to something you can hold.",
    steps: ["Push your hips back and let the other leg rise behind you.", "Keep your hips level and your back flat.", "Stop when your hamstring stretches, then stand up. Finish one leg, then switch."],
    feel: "Back of the thigh and glute of the standing leg.", avoid: ["Opening your hips to the side.", "Rounding your back."],
    knee: { text: "Balancing on one leg can twist an unsteady knee. Do it with both feet on the floor until a physio clears this.", skip: true, instead: "rdl" },
  },
  "hip-thrust-single": {
    setup: "Sit with your upper back against a bench and one foot flat on the floor. Hold the other leg up.",
    steps: ["Push through your heel and lift your hips.", "Keep your hips level until your body is flat from shoulders to knee.", "Squeeze for one second, then lower. Finish one leg, then switch."],
    feel: "Glute of the working leg.", avoid: ["Letting one hip drop.", "Arching your lower back."],
    knee: { text: "All the load goes through one knee. Do it with both feet first.", instead: "hip" },
  },
  "pull-through": {
    setup: "Attach a rope to the low pulley. Stand with your back to it, reach between your legs for the rope and step forward.",
    steps: ["Bend your knees slightly and push your hips back, back flat.", "Push your hips forward and stand tall.", "Squeeze your glutes for one second."],
    feel: "Glutes and back of the thighs.", avoid: ["Pulling with your arms.", "Leaning back at the top."],
    knee: { text: "Usually kind to the knee, because the knee barely moves. Step over the cable slowly." },
  },
  "glute-ham-raise": {
    setup: "Set the machine so your knees are just behind the pad and your feet are held between the rollers. Start with your upper body upright.",
    steps: ["Keep a straight line from knees to head.", "Lower yourself forward for three seconds.", "Pull yourself back up with the back of your thighs. Use your hands if you need to."],
    feel: "Back of the thighs, very strongly.", avoid: ["Bending at the hips.", "Dropping the last part."],
    knee: { text: "This is a very heavy load around the knee. Use the seated hamstring curl until a physio clears it.", skip: true, instead: "curl" },
  },
  "wall-sit": {
    setup: "Lean your back flat against a wall with your feet hip width apart, a step away from it.",
    steps: ["Slide down until your thighs are as low as is comfortable, at most level.", "Keep your knees above your ankles.", "Hold and breathe, then slide back up."],
    feel: "Front of the thighs.", avoid: ["Pushing your hands on your thighs.", "Letting your knees fall inwards."],
    knee: { text: "Stay higher up the wall, with your knees bent only a little. It builds the thigh without moving the knee." },
  },
  "bird-dog": {
    setup: "Kneel on a mat with your hands under your shoulders and your knees under your hips.",
    steps: ["Tighten your stomach.", "Stretch one arm forward and the opposite leg back.", "Hold for two seconds, come back, then switch sides."],
    feel: "Stomach, lower back and glutes.", avoid: ["Letting your back sag.", "Turning your hips."],
    knee: { text: "Put a thick pad under your knees. If kneeling still hurts, lie on your back and do the dead bug.", instead: "dead-bug" },
  },
  "mountain-climber": {
    setup: "Start at the top of a push-up with your hands under your shoulders.",
    steps: ["Pull one knee towards your chest.", "Step it back and bring the other knee in.", "Keep your hips level and your stomach tight."],
    feel: "Front of the stomach and the hips.", avoid: ["Bouncing your hips up and down.", "Letting your lower back sag."],
    knee: { text: "Quick switching means landing on a bent knee. Hold a plank instead.", skip: true, instead: "plank" },
  },
  "torso-rotation": {
    setup: "Sit in the machine with your hips and legs held still. Set a small turning range to start.",
    steps: ["Tighten your stomach.", "Turn your upper body slowly to one side.", "Pause, then come back for two seconds. Finish one side, then switch."],
    feel: "Sides of the stomach.", avoid: ["Jerking into the turn.", "Setting the range too wide."],
    knee: { text: "Only your upper body should turn. If your legs are not held still, do the Pallof press instead.", instead: "pallof" },
  },
  "cable-twist": {
    setup: "Set a cable above shoulder height. Stand side-on and hold the handle with both hands, arms nearly straight.",
    steps: ["Tighten your stomach.", "Pull the handle down and across your body to the opposite hip.", "Come back for two seconds. Finish one side, then switch."],
    feel: "Sides of the stomach.", avoid: ["Pulling only with your arms.", "Rounding your back."],
    knee: { text: "Turning on a planted foot is what makes a torn ACL give way. Do the Pallof press, which resists the turn.", skip: true, instead: "pallof" },
  },
};

/** The plan's own wording for its lifts, so the guide has the same title as the row you tapped. */
export const guideName = (id: string) => exercises[id]?.name ?? exerciseById(id)?.name ?? id;
export const drawingId = (id: string) => exerciseGuides[id]?.art ?? id;
export const videoSearch = (id: string) => "https://www.youtube.com/results?search_query=" + encodeURIComponent("how to " + (exerciseById(id)?.name ?? guideName(id)).replace(/[()]/g, ""));

const words = (text: string) => text.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const searchText = new Map(exerciseCatalogue.map(({ id, name, also = [], main }) => [id, words([name, guideName(id), ...also, ...main.map(x => muscles[x])].join(" "))]));
/** Guides under their main muscle. Every word has to match a name, another name for it, or the muscle. */
export function findGuides(query: string): { muscle: Muscle; ids: string[] }[] {
  const wanted = words(query).split(" ");
  const found = exerciseCatalogue.filter(({ id }) => Object.hasOwn(exerciseGuides, id) && wanted.every(word => searchText.get(id)!.includes(word)));
  return (Object.keys(muscles) as Muscle[]).map(muscle => ({ muscle, ids: found.filter(x => x.main[0] === muscle).map(x => x.id).sort((a, b) => guideName(a).localeCompare(guideName(b))) })).filter(group => group.ids.length);
}
