import type { PlannedExercise, PlannedSession, TrainingPlan } from "./types";

// The gym's own beginner routine, as written by the trainers.
// Week 1 is one full-body session. From week 2 the member alternates Day 01 (upper body) and Day 02 (lower body).
type Row = [id: string, name: string, sets: number, reps: string, cue: string];

const ex = ([id, name, sets, reps, cue]: Row): PlannedExercise => ({ id: `bg-${id}`, name, sets, reps, restSec: 60, rpe: 5, cue });

const WEEK1: Row[] = [
  ["ellip", "Elliptical trainer", 1, "10–15 min", "Easy pace. You can talk while you move."],
  ["squat", "Squats", 3, "20", "Sit back, knees over toes, chest up."],
  ["sumo", "Sumo squats", 3, "20", "Wide stance, toes out, push the floor away."],
  ["pushup", "Push ups", 2, "15", "Body in one line. Drop to your knees if needed."],
  ["pullup", "Pull ups", 2, "15", "Start from a hang. Use the assist machine if needed."],
  ["dips", "Parallel bar dips", 2, "15", "Lean slightly forward, lower under control."],
  ["cycle", "Cycle / curve mill", 1, "10–15 min", "Steady pace to bring your breathing down."],
];

const DAY1: Row[] = [
  ["pushup3", "Push ups", 3, "15", "Body in one line from head to heel."],
  ["pullup3", "Pull ups", 3, "15", "Pull your chest to the bar."],
  ["chestpress", "Chest press machine", 2, "15", "Shoulders back, press without locking out."],
  ["pecdec", "Pec dec fly machine", 2, "15", "Slight bend in the elbows, squeeze in front."],
  ["latpull", "Lat pull down", 2, "15", "Pull to the upper chest, elbows down."],
  ["row", "Seated rowing", 2, "15", "Tall chest, pull elbows back."],
  ["shrug", "DB shrugs", 2, "15", "Lift shoulders straight up, no rolling."],
  ["ohp", "DB shoulder overhead press", 2, "15", "Ribs down, press straight over the head."],
  ["lateral", "DB lateral raises", 2, "15", "Light weight, lead with the elbows."],
  ["front", "DB front raises", 2, "15", "Raise to shoulder height, no swinging."],
  ["curl", "DB bicep curls", 2, "15", "Elbows pinned to your sides."],
  ["tri", "DB tricep overhead extension", 2, "15", "Keep the elbows pointing up."],
  ["forearm", "Forearm curls", 2, "15", "Forearms on the thighs, move only the wrists."],
];

const DAY2: Row[] = [
  ["squat3", "Squats", 3, "20", "Sit back, knees over toes, chest up."],
  ["sumo3", "Sumo squats", 3, "20", "Wide stance, toes out."],
  ["dbfront", "DB front squats", 2, "15", "Dumbbells at the shoulders, torso upright."],
  ["dbsumo", "DB sumo squats", 2, "15", "Hold one dumbbell between the legs."],
  ["lunge", "Lunges", 2, "15", "Long step, back knee close to the floor."],
  ["legext", "Leg extension", 2, "15", "Straighten the knee, pause, lower slowly."],
  ["legcurl", "Leg curls", 2, "15", "Curl heels to the glutes, control the way back."],
  ["calf", "Standing calf raises", 2, "20", "Rise onto the toes, full stretch at the bottom."],
];

const WARMUP = ["Mobility drill: neck, shoulders, hips, knees and ankles, about 5 minutes."];
const STRETCH = { name: "Stretching", detail: "Hold each stretch for the muscles you trained, about 5 minutes." };

function session(i: number, name: string, focus: string, weekday: number, rows: Row[]): PlannedSession {
  return { id: `s${i}`, name, focus, weekday, warmup: WARMUP, exercises: rows.map(ex), finisher: STRETCH, estMinutes: 60 };
}

export function beginnerPlan(week: 1 | 2, now = Date.now()): TrainingPlan {
  const intake = { experience: "never", daysPerWeek: 3, minutesPerSession: 60, goal: "general", limitations: [], setup: "full-gym" } as const;
  if (week === 1) {
    return {
      title: "Beginner routine · Week 1",
      summary: "The gym's beginner routine for your first week: a full-body session on Monday, Wednesday and Friday. Mobility first, light cardio, legs, push and pull, then an easy finish and stretching.",
      intake: { ...intake, limitations: [] },
      weekdays: [1, 3, 5],
      sessions: [1, 2, 3].map((n, i) => session(n, "Week 1 · Full body", "Mobility, light cardio, squats, push ups, pull ups and dips, then stretching.", [1, 3, 5][i], WEEK1)),
      progression: [
        { week: 1, title: "Learn the moves", instruction: "Finish every set with clean form. Ask your trainer if a move feels wrong." },
        { week: 2, title: "Move to Day 01 and Day 02", instruction: "Your trainer switches you to the upper and lower body split." },
      ],
      rules: ["Do the mobility drill before every session.", "Stop a set if the pain is sharp, not just tiring.", "Rest about a minute between sets."],
      createdAt: now,
    };
  }
  return {
    title: "Beginner routine · Week 2 onward",
    summary: "Upper body and lower body on alternate days: Day 01 upper body on Monday and Friday, Day 02 lower body on Wednesday. Next week the order swaps.",
    intake: { ...intake, limitations: [] },
    weekdays: [1, 3, 5],
    sessions: [
      session(1, "Day 01 · Upper body", "Push ups, pull ups, machines for chest and back, then dumbbell shoulders and arms.", 1, DAY1),
      session(2, "Day 02 · Lower body", "Squats and sumo squats, then dumbbell squats, lunges, leg machines and calf raises.", 3, DAY2),
      session(3, "Day 01 · Upper body", "Push ups, pull ups, machines for chest and back, then dumbbell shoulders and arms.", 5, DAY1),
    ],
    progression: [
      { week: 2, title: "Settle into the split", instruction: "Keep the same weights and focus on full reps." },
      { week: 4, title: "Add load", instruction: "When 15 reps feel easy, ask your trainer for a heavier weight." },
    ],
    rules: ["Do the mobility drill before every session.", "Stretch the muscles you trained at the end.", "Stop a set if the pain is sharp, not just tiring."],
    createdAt: now,
  };
}
