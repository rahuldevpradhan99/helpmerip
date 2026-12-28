import type { Equipment, Exercise, GearCatalogItem, GearItemId, GymProfile } from '../types';

export const GEAR_CATALOG: GearCatalogItem[] = [
  // Free Weights & Racks
  { id: 'barbell', label: 'Barbell & Plates', category: 'Free Weights & Racks', mapsTo: 'barbell' },
  { id: 'squat-rack', label: 'Squat / Power Rack', category: 'Free Weights & Racks', mapsTo: 'barbell' },
  { id: 'flat-bench', label: 'Flat Bench', category: 'Free Weights & Racks', mapsTo: 'dumbbells' },
  { id: 'incline-bench', label: 'Incline / Adjustable Bench', category: 'Free Weights & Racks', mapsTo: 'dumbbells' },
  { id: 'dumbbells', label: 'Dumbbells', category: 'Free Weights & Racks', mapsTo: 'dumbbells' },

  // Cables
  { id: 'cable-tower', label: 'Adjustable Cable Tower / Crossover', category: 'Cables', mapsTo: 'cables' },
  { id: 'lat-pulldown', label: 'Lat Pulldown Station', category: 'Cables', mapsTo: 'cables' },
  { id: 'seated-row-station', label: 'Seated Cable Row Station', category: 'Cables', mapsTo: 'cables' },
  { id: 'cable-rope', label: 'Rope / Handle Attachments', category: 'Cables', mapsTo: 'cables' },

  // Machines
  { id: 'chest-press-machine', label: 'Chest Press Machine', category: 'Machines', mapsTo: 'machine' },
  { id: 'leg-press', label: '45° Leg Press Machine', category: 'Machines', mapsTo: 'machine' },
  { id: 'leg-extension', label: 'Leg Extension Machine', category: 'Machines', mapsTo: 'machine' },
  { id: 'leg-curl', label: 'Seated Leg Curl Machine', category: 'Machines', mapsTo: 'machine' },
  { id: 'reverse-pec-deck', label: 'Reverse Pec Deck', category: 'Machines', mapsTo: 'machine' },
  { id: 'lateral-raise-machine', label: 'Lateral Raise Machine', category: 'Machines', mapsTo: 'machine' },
  { id: 'hip-adduction', label: 'Hip Adduction Machine', category: 'Machines', mapsTo: 'machine' },
  { id: 'standing-calf-machine', label: 'Standing Calf Raise Machine', category: 'Machines', mapsTo: 'machine' },

  // Bodyweight & Floor
  { id: 'pullup-bar', label: 'Pull-Up Bar', category: 'Bodyweight & Floor', mapsTo: 'bodyweight' },
  { id: 'dip-bars', label: 'Parallel Dip Bars', category: 'Bodyweight & Floor', mapsTo: 'bodyweight' },
  { id: 'roman-chair', label: '45° Back Extension Bench', category: 'Bodyweight & Floor', mapsTo: 'bodyweight' },
  { id: 'ab-wheel', label: 'Ab Wheel', category: 'Bodyweight & Floor', mapsTo: 'bodyweight' },
  { id: 'calf-step', label: 'Stair / Calf Block', category: 'Bodyweight & Floor', mapsTo: 'bodyweight' },
];

export const ALL_GEAR_IDS: GearItemId[] = GEAR_CATALOG.map((g) => g.id);

export const GEAR_CATEGORIES = [
  'Free Weights & Racks',
  'Cables',
  'Machines',
  'Bodyweight & Floor',
] as const;

export const GEAR_LABEL_MAP: Record<GearItemId, string> = GEAR_CATALOG.reduce(
  (acc, item) => {
    acc[item.id] = item.label;
    return acc;
  },
  {} as Record<GearItemId, string>,
);

/**
 * Exact specific equipment required to perform every exercise in HelpMeRip.
 * Empty array [] means true zero-equipment floor bodyweight movement.
 */
export const EXERCISE_REQUIRED_GEAR: Record<string, GearItemId[]> = {
  // Chest
  'barbell-bench-press': ['barbell', 'flat-bench'],
  'incline-dumbbell-press': ['dumbbells', 'incline-bench'],
  'cable-chest-fly': ['cable-tower'],
  'push-up': [],
  'machine-chest-press': ['chest-press-machine'],
  // Lats
  'pull-up': ['pullup-bar'],
  'lat-pulldown': ['lat-pulldown'],
  'barbell-row': ['barbell'],
  'single-arm-db-row': ['dumbbells', 'flat-bench'],
  // Upper Back
  'chest-supported-db-row': ['dumbbells', 'incline-bench'],
  'seated-cable-row': ['seated-row-station'],
  'face-pull': ['cable-tower', 'cable-rope'],
  'inverted-row': ['barbell', 'squat-rack'],
  // Traps
  'barbell-shrug': ['barbell'],
  'dumbbell-shrug': ['dumbbells'],
  'cable-upright-row': ['cable-tower'],
  // Lower Back
  'conventional-deadlift': ['barbell'],
  'back-extension': ['roman-chair'],
  'barbell-good-morning': ['barbell', 'squat-rack'],
  // Front Delts
  'overhead-press': ['barbell', 'squat-rack'],
  'seated-db-shoulder-press': ['dumbbells', 'incline-bench'],
  'cable-front-raise': ['cable-tower'],
  // Side Delts
  'dumbbell-lateral-raise': ['dumbbells'],
  'cable-lateral-raise': ['cable-tower'],
  'machine-lateral-raise': ['lateral-raise-machine'],
  // Rear Delts
  'reverse-pec-deck': ['reverse-pec-deck'],
  'bent-db-rear-fly': ['dumbbells'],
  'cable-reverse-fly': ['cable-tower'],
  // Biceps
  'barbell-curl': ['barbell'],
  'incline-db-curl': ['dumbbells', 'incline-bench'],
  'cable-hammer-curl': ['cable-tower', 'cable-rope'],
  'chin-up': ['pullup-bar'],
  // Triceps
  'cable-pushdown': ['cable-tower', 'cable-rope'],
  'overhead-cable-extension': ['cable-tower', 'cable-rope'],
  'db-skullcrusher': ['dumbbells', 'flat-bench'],
  'parallel-bar-dip': ['dip-bars'],
  // Forearms
  'db-wrist-curl': ['dumbbells', 'flat-bench'],
  'reverse-curl': ['barbell'],
  'dead-hang': ['pullup-bar'],
  // Abs
  'cable-crunch': ['cable-tower', 'cable-rope'],
  'hanging-leg-raise': ['pullup-bar'],
  'ab-wheel-rollout': ['ab-wheel'],
  plank: [],
  // Obliques
  'cable-woodchopper': ['cable-tower'],
  'side-plank': [],
  'suitcase-carry': ['dumbbells'],
  // Glutes
  'barbell-hip-thrust': ['barbell', 'flat-bench'],
  'bulgarian-split-squat': ['dumbbells', 'flat-bench'],
  'cable-pull-through': ['cable-tower', 'cable-rope'],
  'glute-bridge': [],
  // Quads
  'barbell-back-squat': ['barbell', 'squat-rack'],
  'leg-press': ['leg-press'],
  'goblet-squat': ['dumbbells'],
  'walking-lunge': ['dumbbells'],
  'leg-extension': ['leg-extension'],
  // Hamstrings
  'barbell-rdl': ['barbell'],
  'seated-leg-curl': ['leg-curl'],
  'dumbbell-rdl': ['dumbbells'],
  'nordic-curl': [],
  // Adductors
  'hip-adduction-machine': ['hip-adduction'],
  'cossack-squat': [],
  'sumo-db-squat': ['dumbbells'],
  // Calves
  'standing-calf-raise': ['standing-calf-machine'],
  'seated-db-calf-raise': ['dumbbells', 'flat-bench', 'calf-step'],
  'single-leg-calf-raise': ['calf-step'],
};

export const DEFAULT_GYM_PROFILES: GymProfile[] = [
  {
    id: 'commercial-full',
    name: 'Full Commercial Gym',
    items: [...ALL_GEAR_IDS],
    customItems: [],
    isBuiltIn: true,
  },
  {
    id: 'home-garage',
    name: 'Home Barbell Garage',
    items: ['barbell', 'squat-rack', 'flat-bench', 'incline-bench', 'dumbbells', 'pullup-bar', 'dip-bars', 'ab-wheel'],
    customItems: [],
    isBuiltIn: true,
  },
  {
    id: 'apartment-hotel',
    name: 'Apartment / Hotel Gym',
    items: ['dumbbells', 'flat-bench', 'incline-bench', 'cable-tower', 'cable-rope', 'lat-pulldown', 'pullup-bar'],
    customItems: [],
    isBuiltIn: true,
  },
  {
    id: 'home-db-only',
    name: 'Home Dumbbells Only',
    items: ['dumbbells', 'calf-step'],
    customItems: [],
    isBuiltIn: true,
  },
  {
    id: 'travel-no-gear',
    name: 'No Equipment / Travel',
    items: [],
    customItems: [],
    isBuiltIn: true,
  },
];

export function canDoExerciseWithGear(exerciseId: string, ownedItems: Set<GearItemId>): boolean {
  const req = EXERCISE_REQUIRED_GEAR[exerciseId];
  if (!req || req.length === 0) return true;
  return req.every((item) => ownedItems.has(item));
}

export function getMissingGear(exerciseId: string, ownedItems: Set<GearItemId>): GearItemId[] {
  const req = EXERCISE_REQUIRED_GEAR[exerciseId] ?? [];
  return req.filter((item) => !ownedItems.has(item));
}

/** Derive coarse Equipment buckets from a specific GymProfile */
export function deriveEquipmentTypes(profile: GymProfile): Equipment[] {
  const set = new Set<Equipment>(['bodyweight']);
  const itemSet = new Set<GearItemId>(profile.items);
  for (const cat of GEAR_CATALOG) {
    if (itemSet.has(cat.id)) set.add(cat.mapsTo);
  }
  for (const custom of profile.customItems) {
    set.add(custom.mapsTo);
  }
  return Array.from(set);
}

export function countAvailableExercises(exercises: Exercise[], ownedItems: Set<GearItemId>): number {
  return exercises.filter((ex) => canDoExerciseWithGear(ex.id, ownedItems)).length;
}
