import type {
  CustomPlan,
  CustomPlanConfig,
  CustomPlanDay,
  CustomPlanExercise,
  Equipment,
  Exercise,
  GearItemId,
  MuscleId,
  PlanGoalFormat,
  PlanSplitFormat,
} from '../types';
import { EXERCISE_MAP, EXERCISES } from '../data/exercises';
import { canDoExerciseWithGear } from '../data/equipment';
import { MUSCLE_MAP } from '../data/muscles';

export const GOAL_META: Record<
  PlanGoalFormat,
  { label: string; short: string; badge: string; desc: string; restMain: string; restIso: string }
> = {
  'fat-loss': {
    label: 'Fat Loss & Lean Cut',
    short: 'Fat Loss',
    badge: 'bg-[#FCECE9] text-[#9E2216]',
    desc: 'Preserves muscle & strength in a calorie deficit using crisp compounds + dense metabolic pacing.',
    restMain: '90–120s',
    restIso: '45–60s',
  },
  hiit: {
    label: 'HIIT / Conditioning',
    short: 'HIIT',
    badge: 'bg-[#FBF2E6] text-[#8C500E]',
    desc: 'High-output timed work/rest circuits paired with athletic compound movements and core finishers.',
    restMain: '20–30s',
    restIso: '20s',
  },
  bulking: {
    label: 'Bulking / Hypertrophy',
    short: 'Bulking',
    badge: 'bg-[#E9F1F7] text-[#2C5F8A]',
    desc: 'Optimal 8–15 rep volume across high-stimulus exercises to maximize lean muscle gain.',
    restMain: '2–3 min',
    restIso: '60–90s',
  },
  strength: {
    label: 'Max Strength',
    short: 'Strength',
    badge: 'bg-[#141413] text-white',
    desc: 'Heavy low-rep compounds (3–6 reps) with full rest periods and targeted weak-point accessories.',
    restMain: '3–4 min',
    restIso: '90s',
  },
  recomp: {
    label: 'Body Recomp',
    short: 'Recomp',
    badge: 'bg-[#E7F3ED] text-[#206A4B]',
    desc: 'Balanced strength + moderate-rep volume near maintenance calories for simultaneous lean gains.',
    restMain: '2 min',
    restIso: '60s',
  },
  general: {
    label: 'General Fitness & Health',
    short: 'General',
    badge: 'bg-[#F1EFE9] text-[#4C4943]',
    desc: 'Time-efficient push, pull, hinge, squat, core, and posture balance built for long-term consistency.',
    restMain: '90s',
    restIso: '60s',
  },
};

export const SPLIT_OPTIONS: { id: PlanSplitFormat; label: string; hint: string }[] = [
  { id: 'auto', label: 'Auto (Recommended)', hint: 'Best match for days/wk & goal' },
  { id: 'full-body', label: 'Full Body', hint: 'Great for 2–4 days/wk' },
  { id: 'upper-lower', label: 'Upper / Lower', hint: 'Ideal 4-day balance' },
  { id: 'ppl', label: 'Push / Pull / Legs', hint: 'Classic 3 or 6-day split' },
  { id: 'ppl-ul', label: 'PPL + Upper/Lower', hint: 'Optimal 5-day 2× frequency' },
  { id: 'arnold', label: 'Arnold Split', hint: 'Chest+Back · Shld+Arm · Legs' },
  { id: 'hiit-circuit', label: 'HIIT / Circuit', hint: 'Timed conditioning intervals' },
  { id: 'bodypart', label: 'Bodypart / Bro Split', hint: '1–2 muscles per short day' },
  { id: 'blank', label: 'Blank Custom Canvas', hint: 'Start empty & add anything' },
];

export const EQUIPMENT_PRESETS: {
  id: string;
  label: string;
  subtitle: string;
  equipment: Equipment[];
  locationLabel: string;
}[] = [
  {
    id: 'full-gym',
    label: 'Full Gym',
    subtitle: 'All machines, bars, DBs & cables',
    equipment: ['barbell', 'dumbbells', 'cables', 'bodyweight', 'machine'],
    locationLabel: 'Commercial Gym',
  },
  {
    id: 'home-barbell',
    label: 'Home Barbell',
    subtitle: 'Rack, barbell, DBs & pull-up bar',
    equipment: ['barbell', 'dumbbells', 'bodyweight'],
    locationLabel: 'Home Garage Gym',
  },
  {
    id: 'home-db',
    label: 'Dumbbells Only',
    subtitle: 'Dumbbells + bodyweight',
    equipment: ['dumbbells', 'bodyweight'],
    locationLabel: 'Home (Dumbbells)',
  },
  {
    id: 'bodyweight',
    label: 'Bodyweight / None',
    subtitle: 'Zero gear — home, park or travel',
    equipment: ['bodyweight'],
    locationLabel: 'Home / Bodyweight',
  },
  {
    id: 'apartment',
    label: 'DB + Cables/Bands',
    subtitle: 'Compact apartment or hotel gym',
    equipment: ['dumbbells', 'cables', 'bodyweight'],
    locationLabel: 'Apartment / Hotel Gym',
  },
];

let uidCounter = 1;
export function makeUid(prefix = 'item'): string {
  return `${prefix}_${Date.now().toString(36)}_${(uidCounter++).toString(36)}`;
}

const AVOID_BY_JOINT: Record<'lower-back' | 'knees' | 'shoulders', Set<string>> = {
  'lower-back': new Set(['conventional-deadlift', 'barbell-good-morning', 'barbell-row', 'bent-db-rear-fly']),
  knees: new Set(['barbell-back-squat', 'walking-lunge', 'bulgarian-split-squat', 'leg-extension', 'cossack-squat']),
  shoulders: new Set(['overhead-press', 'parallel-bar-dip', 'cable-upright-row', 'barbell-bench-press']),
};

function getPrescription(
  ex: Exercise,
  goal: PlanGoalFormat,
  isPriority: boolean,
): { sets: string; reps: string; rest: string; notes?: string } {
  const isCompound = ex.mechanics === 'Compound';
  const meta = GOAL_META[goal];
  const bonus = isPriority ? 1 : 0;

  if (goal === 'hiit') {
    return {
      sets: '3–4 rounds',
      reps: ex.force === 'Static' ? '30–40s hold' : '40s work',
      rest: '20s rest',
      notes: 'Circuit pace: crisp form, minimal transition rest',
    };
  }
  if (goal === 'strength') {
    return {
      sets: String((isCompound ? 4 : 3) + bonus),
      reps: isCompound ? '4–6' : '8–10',
      rest: isCompound ? meta.restMain : meta.restIso,
      notes: isCompound ? 'Stop with 1–2 reps in reserve (RPE 8–8.5)' : undefined,
    };
  }
  if (goal === 'fat-loss') {
    return {
      sets: String((isCompound ? 3 : 3) + bonus),
      reps: isCompound ? '6–10' : '12–15',
      rest: isCompound ? meta.restMain : meta.restIso,
      notes: 'Pair opposing movements as supersets to save time & keep heart rate up',
    };
  }
  if (goal === 'bulking') {
    return {
      sets: String((isCompound ? 3 : 3) + bonus),
      reps: isCompound ? '8–12' : '10–15',
      rest: isCompound ? meta.restMain : meta.restIso,
      notes: 'Double progression: add load once top of rep range hits cleanly',
    };
  }
  if (goal === 'recomp') {
    return {
      sets: String(3 + bonus),
      reps: isCompound ? '6–10' : '10–14',
      rest: isCompound ? meta.restMain : meta.restIso,
    };
  }
  return {
    sets: String((isCompound ? 3 : 2) + bonus),
    reps: isCompound ? '8–12' : '12–15',
    rest: isCompound ? meta.restMain : meta.restIso,
  };
}

function pickBestExercise(
  muscles: MuscleId[],
  allowedEquip: Set<Equipment>,
  avoidIds: Set<string>,
  usedToday: Set<string>,
  preferCompound?: boolean,
  offset = 0,
  ownedGear?: Set<GearItemId>,
): Exercise | null {
  const muscleSet = new Set(muscles);
  const matchesGear = (ex: Exercise) =>
    ownedGear ? canDoExerciseWithGear(ex.id, ownedGear) : allowedEquip.has(ex.equipment);

  const candidates = EXERCISES.filter((ex) => {
    if (!matchesGear(ex)) return false;
    if (avoidIds.has(ex.id)) return false;
    const hit = muscleSet.has(ex.muscleGroup) || ex.primaryMuscles.some((m) => muscleSet.has(m));
    return hit;
  });

  // Fallback: relax avoidIds or fall back to coarse equipment match if gym lacks specific piece for a muscle
  const pool =
    candidates.length > 0
      ? candidates
      : EXERCISES.filter(
          (ex) =>
            matchesGear(ex) &&
            (muscleSet.has(ex.muscleGroup) || ex.primaryMuscles.some((m) => muscleSet.has(m))),
        );

  if (pool.length === 0) return null;

  // Prefer unused today, matching mechanics preference, and direct muscleGroup match
  const scored = [...pool].sort((a, b) => {
    const aUsed = usedToday.has(a.id) ? 1 : 0;
    const bUsed = usedToday.has(b.id) ? 1 : 0;
    if (aUsed !== bUsed) return aUsed - bUsed;

    if (preferCompound !== undefined) {
      const aMatch = (a.mechanics === 'Compound') === preferCompound ? 0 : 1;
      const bMatch = (b.mechanics === 'Compound') === preferCompound ? 0 : 1;
      if (aMatch !== bMatch) return aMatch - bMatch;
    }

    const aDirect = muscleSet.has(a.muscleGroup) ? 0 : 1;
    const bDirect = muscleSet.has(b.muscleGroup) ? 0 : 1;
    if (aDirect !== bDirect) return aDirect - bDirect;

    return 0;
  });

  const fresh = scored.filter((ex) => !usedToday.has(ex.id));
  const finalPool = fresh.length > 0 ? fresh : scored;
  return finalPool[offset % finalPool.length];
}

interface DayBlueprint {
  name: string;
  focus: string;
  slots: { muscles: MuscleId[]; compound?: boolean }[];
}

function resolveSplit(split: PlanSplitFormat, daysPerWeek: number, goal: PlanGoalFormat): Exclude<PlanSplitFormat, 'auto'> {
  if (split !== 'auto') return split;
  if (goal === 'hiit') return 'hiit-circuit';
  if (daysPerWeek <= 3) return 'full-body';
  if (daysPerWeek === 4) return 'upper-lower';
  if (daysPerWeek === 5) return 'ppl-ul';
  return 'ppl';
}

function getBlueprints(split: Exclude<PlanSplitFormat, 'auto'>, daysPerWeek: number): DayBlueprint[] {
  const fullA: DayBlueprint = {
    name: 'Day 1 · Full Body A',
    focus: 'Squat · Horizontal Push · Vertical Pull · Hinge · Core',
    slots: [
      { muscles: ['quads'], compound: true },
      { muscles: ['chest'], compound: true },
      { muscles: ['lats'], compound: true },
      { muscles: ['hamstrings'], compound: true },
      { muscles: ['side-delts'], compound: false },
      { muscles: ['abs'], compound: false },
      { muscles: ['biceps'], compound: false },
    ],
  };
  const fullB: DayBlueprint = {
    name: 'Day 2 · Full Body B',
    focus: 'Hinge · Overhead Press · Row · Glutes/Quads · Arms',
    slots: [
      { muscles: ['hamstrings', 'glutes'], compound: true },
      { muscles: ['front-delts', 'chest'], compound: true },
      { muscles: ['upper-back', 'lats'], compound: true },
      { muscles: ['quads', 'glutes'], compound: true },
      { muscles: ['triceps'], compound: false },
      { muscles: ['rear-delts'], compound: false },
      { muscles: ['calves'], compound: false },
    ],
  };
  const fullC: DayBlueprint = {
    name: 'Day 3 · Full Body C',
    focus: 'Unilateral Legs · Incline Push · Pull · Glutes · Core',
    slots: [
      { muscles: ['glutes', 'quads'], compound: true },
      { muscles: ['chest'], compound: true },
      { muscles: ['upper-back'], compound: true },
      { muscles: ['adductors', 'quads'], compound: true },
      { muscles: ['biceps'], compound: false },
      { muscles: ['triceps'], compound: false },
      { muscles: ['obliques'], compound: false },
    ],
  };

  const upperA: DayBlueprint = {
    name: 'Upper A',
    focus: 'Chest · Lats · Shoulders · Arms',
    slots: [
      { muscles: ['chest'], compound: true },
      { muscles: ['lats'], compound: true },
      { muscles: ['front-delts', 'chest'], compound: true },
      { muscles: ['upper-back'], compound: true },
      { muscles: ['side-delts'], compound: false },
      { muscles: ['triceps'], compound: false },
      { muscles: ['biceps'], compound: false },
    ],
  };
  const lowerA: DayBlueprint = {
    name: 'Lower A',
    focus: 'Quads · Hamstrings · Glutes · Calves · Core',
    slots: [
      { muscles: ['quads'], compound: true },
      { muscles: ['hamstrings'], compound: true },
      { muscles: ['glutes'], compound: true },
      { muscles: ['quads'], compound: false },
      { muscles: ['hamstrings'], compound: false },
      { muscles: ['calves'], compound: false },
      { muscles: ['abs'], compound: false },
    ],
  };
  const upperB: DayBlueprint = {
    name: 'Upper B',
    focus: 'Back Width · Upper Chest · Rear Delts · Arms',
    slots: [
      { muscles: ['chest'], compound: true },
      { muscles: ['upper-back', 'lats'], compound: true },
      { muscles: ['chest'], compound: false },
      { muscles: ['lats'], compound: true },
      { muscles: ['rear-delts'], compound: false },
      { muscles: ['biceps'], compound: false },
      { muscles: ['triceps'], compound: false },
    ],
  };
  const lowerB: DayBlueprint = {
    name: 'Lower B',
    focus: 'Posterior Chain · Unilateral · Adductors · Core',
    slots: [
      { muscles: ['glutes', 'hamstrings'], compound: true },
      { muscles: ['quads', 'glutes'], compound: true },
      { muscles: ['adductors'], compound: true },
      { muscles: ['lower-back', 'glutes'], compound: false },
      { muscles: ['calves'], compound: false },
      { muscles: ['obliques'], compound: false },
      { muscles: ['abs'], compound: false },
    ],
  };

  const push: DayBlueprint = {
    name: 'Push',
    focus: 'Chest · Front & Side Delts · Triceps',
    slots: [
      { muscles: ['chest'], compound: true },
      { muscles: ['front-delts'], compound: true },
      { muscles: ['chest'], compound: false },
      { muscles: ['side-delts'], compound: false },
      { muscles: ['triceps'], compound: true },
      { muscles: ['triceps'], compound: false },
    ],
  };
  const pull: DayBlueprint = {
    name: 'Pull',
    focus: 'Lats · Upper Back · Rear Delts · Biceps',
    slots: [
      { muscles: ['lats'], compound: true },
      { muscles: ['upper-back'], compound: true },
      { muscles: ['rear-delts'], compound: false },
      { muscles: ['traps'], compound: false },
      { muscles: ['biceps'], compound: false },
      { muscles: ['forearms'], compound: false },
    ],
  };
  const legs: DayBlueprint = {
    name: 'Legs',
    focus: 'Quads · Hamstrings · Glutes · Calves · Core',
    slots: [
      { muscles: ['quads'], compound: true },
      { muscles: ['hamstrings'], compound: true },
      { muscles: ['glutes'], compound: true },
      { muscles: ['adductors'], compound: false },
      { muscles: ['calves'], compound: false },
      { muscles: ['abs'], compound: false },
    ],
  };

  switch (split) {
    case 'blank':
      return [
        { name: 'Day 1', focus: 'Custom exercises', slots: [] },
        { name: 'Day 2', focus: 'Custom exercises', slots: [] },
      ];
    case 'hiit-circuit': {
      const circuits: DayBlueprint[] = [
        {
          name: 'HIIT A · Full-Body Burner',
          focus: 'Lower + Upper + Metabolic Core Circuit',
          slots: [
            { muscles: ['quads'], compound: true },
            { muscles: ['chest'], compound: true },
            { muscles: ['lats', 'upper-back'], compound: true },
            { muscles: ['glutes'], compound: true },
            { muscles: ['abs'], compound: false },
            { muscles: ['obliques'], compound: false },
          ],
        },
        {
          name: 'HIIT B · Posterior & Athletic',
          focus: 'Hinge + Push/Pull + Anti-Rotation Core',
          slots: [
            { muscles: ['hamstrings', 'glutes'], compound: true },
            { muscles: ['front-delts', 'chest'], compound: true },
            { muscles: ['upper-back'], compound: true },
            { muscles: ['adductors', 'quads'], compound: true },
            { muscles: ['obliques'], compound: false },
            { muscles: ['abs'], compound: false },
          ],
        },
        {
          name: 'HIIT C · Conditioning Finisher',
          focus: 'Legs + Arms + Shoulders High-Tempo Circuit',
          slots: [
            { muscles: ['quads', 'glutes'], compound: true },
            { muscles: ['triceps', 'chest'], compound: true },
            { muscles: ['lats'], compound: true },
            { muscles: ['side-delts'], compound: false },
            { muscles: ['biceps'], compound: false },
            { muscles: ['abs'], compound: false },
          ],
        },
      ];
      return Array.from({ length: daysPerWeek }, (_, i) => {
        const base = circuits[i % circuits.length];
        return { ...base, name: `Day ${i + 1} · ${base.name.split('· ')[1]}` };
      });
    }
    case 'full-body': {
      const pool = [fullA, fullB, fullC];
      return Array.from({ length: daysPerWeek }, (_, i) => ({
        ...pool[i % pool.length],
        name: `Day ${i + 1} · Full Body ${String.fromCharCode(65 + (i % 3))}`,
      }));
    }
    case 'upper-lower': {
      const pool = [upperA, lowerA, upperB, lowerB];
      return Array.from({ length: daysPerWeek }, (_, i) => ({
        ...pool[i % pool.length],
        name: `Day ${i + 1} · ${pool[i % pool.length].name}`,
      }));
    }
    case 'ppl': {
      const pool = [push, pull, legs];
      return Array.from({ length: daysPerWeek }, (_, i) => {
        const cycle = Math.floor(i / 3) === 0 ? 'A' : 'B';
        const base = pool[i % 3];
        return { ...base, name: `${base.name} ${daysPerWeek > 3 ? cycle : ''}`.trim() };
      });
    }
    case 'ppl-ul':
      return [
        { ...upperA, name: 'Mon · Upper' },
        { ...lowerA, name: 'Tue · Lower' },
        { ...push, name: 'Thu · Push' },
        { ...pull, name: 'Fri · Pull' },
        { ...legs, name: 'Sat · Legs' },
      ].slice(0, Math.max(3, daysPerWeek));
    case 'arnold': {
      const cb: DayBlueprint = {
        name: 'Chest & Back',
        focus: 'Antagonist Supersets · Chest · Lats · Upper Back',
        slots: [
          { muscles: ['chest'], compound: true },
          { muscles: ['lats'], compound: true },
          { muscles: ['chest'], compound: false },
          { muscles: ['upper-back'], compound: true },
          { muscles: ['lower-back'], compound: false },
        ],
      };
      const sa: DayBlueprint = {
        name: 'Shoulders & Arms',
        focus: 'Delts · Biceps · Triceps · Forearms',
        slots: [
          { muscles: ['front-delts'], compound: true },
          { muscles: ['side-delts'], compound: false },
          { muscles: ['rear-delts'], compound: false },
          { muscles: ['biceps'], compound: false },
          { muscles: ['triceps'], compound: false },
          { muscles: ['forearms'], compound: false },
        ],
      };
      const pool = [cb, sa, legs];
      return Array.from({ length: daysPerWeek }, (_, i) => {
        const base = pool[i % 3];
        const suffix = daysPerWeek > 3 ? (i < 3 ? ' A' : ' B') : '';
        return { ...base, name: `${base.name}${suffix}` };
      });
    }
    case 'bodypart': {
      const bp: DayBlueprint[] = [
        { name: 'Chest & Rear Delts', focus: 'Pecs + Posture Balance', slots: [{ muscles: ['chest'], compound: true }, { muscles: ['chest'], compound: true }, { muscles: ['chest'], compound: false }, { muscles: ['rear-delts'], compound: false }, { muscles: ['abs'], compound: false }] },
        { name: 'Back & Biceps', focus: 'Lats + Upper Back + Curls', slots: [{ muscles: ['lats'], compound: true }, { muscles: ['upper-back'], compound: true }, { muscles: ['lats'], compound: true }, { muscles: ['traps'], compound: false }, { muscles: ['biceps'], compound: false }] },
        { name: 'Quads & Calves', focus: 'Anterior Leg Focus', slots: [{ muscles: ['quads'], compound: true }, { muscles: ['quads'], compound: true }, { muscles: ['quads'], compound: false }, { muscles: ['adductors'], compound: false }, { muscles: ['calves'], compound: false }] },
        { name: 'Shoulders & Triceps', focus: 'Deltoid Cap + Elbow Extension', slots: [{ muscles: ['front-delts'], compound: true }, { muscles: ['side-delts'], compound: false }, { muscles: ['rear-delts'], compound: false }, { muscles: ['triceps'], compound: true }, { muscles: ['triceps'], compound: false }] },
        { name: 'Glutes, Hams & Core', focus: 'Posterior Chain + Abs', slots: [{ muscles: ['hamstrings'], compound: true }, { muscles: ['glutes'], compound: true }, { muscles: ['hamstrings'], compound: false }, { muscles: ['lower-back'], compound: false }, { muscles: ['obliques'], compound: false }, { muscles: ['abs'], compound: false }] },
      ];
      return bp.slice(0, Math.min(daysPerWeek, 5));
    }
  }
}

export function generateCustomPlan(
  config: CustomPlanConfig,
  customName?: string,
  ownedGear?: Set<GearItemId>,
): CustomPlan {
  const effectiveSplit = resolveSplit(config.split, config.daysPerWeek, config.goal);
  const blueprints = getBlueprints(effectiveSplit, config.daysPerWeek);
  const allowedEquip = new Set<Equipment>(config.equipment.length > 0 ? config.equipment : ['bodyweight']);

  const avoidIds = new Set<string>();
  for (const joint of config.jointFriendly) {
    AVOID_BY_JOINT[joint].forEach((id) => avoidIds.add(id));
  }

  // Control exercises per day from session duration
  const maxExercisesPerDay =
    config.sessionMinutes <= 30 ? 4 : config.sessionMinutes <= 45 ? 5 : config.sessionMinutes <= 60 ? 6 : 7;

  const days: CustomPlanDay[] = blueprints.map((bp, dayIdx) => {
    const usedToday = new Set<string>();
    const exercises: CustomPlanExercise[] = [];

    // Inject priority muscles early if not already present in the day
    const slotsToFill = [...bp.slots];
    if (effectiveSplit !== 'blank' && config.priorityMuscles.length > 0) {
      const targetPriority = config.priorityMuscles[dayIdx % config.priorityMuscles.length];
      if (!slotsToFill.some((s) => s.muscles.includes(targetPriority))) {
        slotsToFill.push({ muscles: [targetPriority] });
      }
    }

    for (const slot of slotsToFill.slice(0, maxExercisesPerDay)) {
      const ex = pickBestExercise(
        slot.muscles,
        allowedEquip,
        avoidIds,
        usedToday,
        slot.compound,
        dayIdx,
        ownedGear,
      );
      if (!ex) continue;
      usedToday.add(ex.id);
      const isPrio = ex.primaryMuscles.some((m) => config.priorityMuscles.includes(m));
      const rx = getPrescription(ex, config.goal, isPrio);
      exercises.push({
        uid: makeUid('ex'),
        exerciseId: ex.id,
        sets: rx.sets,
        reps: rx.reps,
        rest: rx.rest,
        notes: rx.notes,
      });
    }

    return {
      id: makeUid('day'),
      name: bp.name,
      focus: bp.focus,
      estimatedMinutes: config.sessionMinutes,
      exercises,
    };
  });

  const goalLabel = GOAL_META[config.goal].short;
  const splitLabel = SPLIT_OPTIONS.find((s) => s.id === effectiveSplit)?.label ?? effectiveSplit;

  return {
    id: makeUid('plan'),
    name:
      customName?.trim() ||
      `My ${goalLabel} ${splitLabel} (${config.daysPerWeek}d/wk · ${config.locationLabel})`,
    createdAt: new Date().toISOString().slice(0, 10),
    config: { ...config, split: effectiveSplit },
    hiitPreset:
      config.goal === 'hiit' || effectiveSplit === 'hiit-circuit'
        ? { workSec: 40, restSec: 20, rounds: 4 }
        : { workSec: 45, restSec: 90, rounds: 3 },
    days,
  };
}

/** Parse numeric sets count safely (e.g., "3–4" -> 3.5, "4" -> 4) */
function parseSetCount(setsStr: string): number {
  const nums = setsStr.match(/\d+(\.\d+)?/g);
  if (!nums || nums.length === 0) return 3;
  if (nums.length === 1) return Math.min(10, Number(nums[0]));
  return Math.min(10, (Number(nums[0]) + Number(nums[1])) / 2);
}

export function computeMuscleCoverage(days: CustomPlanDay[]): {
  primary: MuscleId[];
  synergist: MuscleId[];
  weeklySets: Partial<Record<MuscleId, number>>;
} {
  const primarySet = new Set<MuscleId>();
  const synSet = new Set<MuscleId>();
  const weeklySets: Partial<Record<MuscleId, number>> = {};

  for (const day of days) {
    for (const entry of day.exercises) {
      const ex = EXERCISE_MAP[entry.exerciseId];
      if (!ex) continue;
      const sets = parseSetCount(entry.sets);
      ex.primaryMuscles.forEach((m) => {
        primarySet.add(m);
        weeklySets[m] = Math.round(((weeklySets[m] ?? 0) + sets) * 10) / 10;
      });
      ex.synergistMuscles.forEach((m) => {
        if (!primarySet.has(m)) synSet.add(m);
        weeklySets[m] = Math.round(((weeklySets[m] ?? 0) + sets * 0.5) * 10) / 10;
      });
    }
  }

  return {
    primary: Array.from(primarySet),
    synergist: Array.from(synSet),
    weeklySets,
  };
}

export function downloadCustomPlanCsv(plan: CustomPlan) {
  const esc = (v: string | number) => {
    const s = String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const header = [
    'Plan Name',
    'Goal',
    'Split',
    'Location',
    'Equipment',
    'Day',
    'Exercise',
    'Primary Muscles',
    'Sets',
    'Reps / Interval',
    'Rest',
    'Logged Load',
    'Logged Reps',
    'Notes',
  ];
  const rows: (string | number)[][] = [header];
  for (const day of plan.days) {
    for (const entry of day.exercises) {
      const ex = EXERCISE_MAP[entry.exerciseId];
      rows.push([
        plan.name,
        GOAL_META[plan.config.goal].label,
        plan.config.split,
        plan.config.locationLabel,
        plan.config.equipment.join(' / '),
        day.name,
        ex?.name ?? entry.exerciseId,
        ex?.primaryMuscles.map((m) => MUSCLE_MAP[m].name).join(' / ') ?? '',
        entry.sets,
        entry.reps,
        entry.rest,
        entry.loggedWeight ?? '',
        entry.loggedReps ?? '',
        entry.notes ?? '',
      ]);
    }
  }
  const csv = rows.map((r) => r.map(esc).join(',')).join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${plan.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 48)}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function formatPlanAsText(plan: CustomPlan): string {
  const lines: string[] = [
    `${plan.name}`,
    `Goal: ${GOAL_META[plan.config.goal].label} | Split: ${plan.config.split} | Gear: ${plan.config.equipment.join(', ')}`,
    '----------------------------------------',
  ];
  for (const day of plan.days) {
    lines.push('', `${day.name} (${day.focus})`);
    day.exercises.forEach((entry, idx) => {
      const ex = EXERCISE_MAP[entry.exerciseId];
      lines.push(
        `  ${idx + 1}. ${ex?.name ?? entry.exerciseId} — ${entry.sets} × ${entry.reps} | Rest ${entry.rest}${entry.notes ? ` (${entry.notes})` : ''}`,
      );
    });
  }
  lines.push('', 'Built free with HelpMeRip — Zero ads. Zero bro-science.');
  return lines.join('\n');
}
