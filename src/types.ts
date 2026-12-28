export type MuscleId =
  | 'chest'
  | 'front-delts'
  | 'side-delts'
  | 'rear-delts'
  | 'traps'
  | 'upper-back'
  | 'lats'
  | 'lower-back'
  | 'biceps'
  | 'triceps'
  | 'forearms'
  | 'abs'
  | 'obliques'
  | 'glutes'
  | 'quads'
  | 'hamstrings'
  | 'adductors'
  | 'calves';

export type Equipment = 'barbell' | 'dumbbells' | 'cables' | 'bodyweight' | 'machine';

export type Mechanics = 'Compound' | 'Isolation';

export type ForceType = 'Push' | 'Pull' | 'Hinge' | 'Squat' | 'Static' | 'Rotation';

export type Difficulty = 'Beginner' | 'Intermediate' | 'Advanced';

export type BodyRegion = 'Upper Push' | 'Upper Pull' | 'Arms' | 'Core' | 'Lower Body';

export interface MuscleInfo {
  id: MuscleId;
  name: string;
  scientificName: string;
  region: BodyRegion;
  view: 'anterior' | 'posterior' | 'both';
  functionSummary: string;
  commonSynergists: MuscleId[];
  mevSetsPerWeek: number;
  mavSetsPerWeek: string;
  mrvSetsPerWeek: number;
}

export interface ExerciseAlternative {
  exerciseId: string;
  reason: string;
}

export interface FormCues {
  setup: string[];
  execution: string[];
  breathing: string;
  commonErrors: string[];
}

export interface Exercise {
  id: string;
  name: string;
  muscleGroup: MuscleId;
  equipment: Equipment;
  primaryMuscles: MuscleId[];
  synergistMuscles: MuscleId[];
  stabilizerMuscles: MuscleId[];
  mechanics: Mechanics;
  force: ForceType;
  difficulty: Difficulty;
  jointActions: string;
  tempo: string;
  recommendedReps: string;
  romNote: string;
  demoPattern: string;
  gifPath: string;
  formCues: FormCues;
  alternatives: ExerciseAlternative[];
}

export type ProgramGoal = 'Strength' | 'Hypertrophy' | 'Powerbuilding' | 'Beginner Foundation';

export type ProgramLevel = 'Novice' | 'Beginner' | 'Intermediate' | 'Advanced';

export interface ProgramExerciseEntry {
  exerciseId: string;
  sets: string;
  reps: string;
  intensity?: string;
  rest: string;
  notes?: string;
}

export interface ProgramDay {
  dayLabel: string;
  focus: string;
  estimatedMinutes: number;
  exercises: ProgramExerciseEntry[];
}

export interface CoachProgram {
  id: string;
  name: string;
  coach: string;
  coachCredential: string;
  sourceLabel: string;
  sourceUrl: string;
  appAvailability: string;
  goal: ProgramGoal;
  level: ProgramLevel;
  daysPerWeek: number;
  durationWeeks: number;
  split: string;
  equipment: string;
  summary: string;
  progressionRule: string;
  failureProtocol: string;
  bestFor: string;
  days: ProgramDay[];
}

export type SheetSplit =
  | 'PPL'
  | 'Upper / Lower'
  | 'Full Body'
  | '5/3/1'
  | 'PHUL / PHAT'
  | 'GZCL'
  | 'nSuns'
  | 'Powerlifting'
  | 'Bodypart / Bro';

export type SheetEquipment = 'Full Gym' | 'Barbell Home' | 'Dumbbells Only' | 'Bodyweight';

export interface SheetProgramRow {
  id: string;
  name: string;
  creator: string;
  split: SheetSplit;
  daysPerWeek: number;
  goal: ProgramGoal;
  level: ProgramLevel;
  equipment: SheetEquipment;
  durationWeeks: string;
  sessionMinutes: string;
  progression: string;
  sourceDomain: string;
  sourceUrl: string;
  hasAppVersion: boolean;
  appNote?: string;
  notes: string;
  sampleDays: { label: string; exercises: string[] }[];
}

export type NavTab = 'bodymap' | 'encyclopedia' | 'programs' | 'builder' | 'ai' | 'sheets' | 'foundations';

export type AIProvider = 'puter' | 'gemini' | 'openai';

export interface AISettings {
  provider: AIProvider;
  puterModel: string;
  geminiKey: string;
  geminiModel: string;
  openaiBaseUrl: string;
  openaiKey: string;
  openaiModel: string;
}

export type MealBudgetTier = 'budget-100' | 'moderate' | 'exclusive';

export type DietPreference = 'veg' | 'eggitarian' | 'non-veg' | 'vegan' | 'jain';

export interface AIMealItem {
  slot: string;
  name: string;
  cuisine: string;
  approxCostInr: string;
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  fiberG: number;
  ingredients: string[];
  prepTip: string;
}

export interface PhysiqueAnalysisResult {
  bodyFatEstimateRange: string;
  confidence: 'Low' | 'Moderate' | 'Good';
  physiqueCategory: string;
  assessmentSummary: string;
  spotReductionReality: string;
  recommendedGoal: PlanGoalFormat;
  dailyTargets: {
    calories: number;
    proteinG: number;
    carbsG: number;
    fatG: number;
    fiberG: number;
    stepsPerDay: string;
  };
  focusAreas: {
    muscleId: MuscleId;
    label: string;
    why: string;
    howToAddress: string;
  }[];
  recommendedExerciseIds: string[];
  mealPlan: AIMealItem[];
  hydrationAndRecovery: string[];
  disclaimer: string;
}

export interface GymScanResult {
  detectedGearIds: GearItemId[];
  customGearDetected: { label: string; mapsTo: Equipment; reason: string }[];
  summary: string;
}

export interface PlanPatchOperation {
  dayIndex: number;
  exerciseUid?: string;
  action: 'swap' | 'update' | 'add' | 'remove';
  newExerciseId?: string;
  sets?: string;
  reps?: string;
  rest?: string;
  reason: string;
}

export interface PlanPatchResult {
  summary: string;
  highlightMuscles: MuscleId[];
  operations: PlanPatchOperation[];
}

export type PlanGoalFormat =
  | 'fat-loss'
  | 'hiit'
  | 'bulking'
  | 'strength'
  | 'recomp'
  | 'general';

export type PlanSplitFormat =
  | 'auto'
  | 'full-body'
  | 'upper-lower'
  | 'ppl'
  | 'ppl-ul'
  | 'arnold'
  | 'hiit-circuit'
  | 'bodypart'
  | 'blank';

export interface CustomPlanExercise {
  uid: string;
  exerciseId: string;
  sets: string;
  reps: string;
  rest: string;
  notes?: string;
  completed?: boolean;
  loggedWeight?: string;
  loggedReps?: string;
}

export interface CustomPlanDay {
  id: string;
  name: string;
  focus: string;
  estimatedMinutes: number;
  exercises: CustomPlanExercise[];
}

export interface CustomPlanConfig {
  goal: PlanGoalFormat;
  split: PlanSplitFormat;
  daysPerWeek: number;
  level: ProgramLevel;
  sessionMinutes: number;
  equipment: Equipment[];
  priorityMuscles: MuscleId[];
  jointFriendly: ('lower-back' | 'knees' | 'shoulders')[];
  locationLabel: string;
}

export interface CustomPlan {
  id: string;
  name: string;
  createdAt: string;
  config: CustomPlanConfig;
  hiitPreset?: { workSec: number; restSec: number; rounds: number };
  days: CustomPlanDay[];
}

export type GearItemId =
  | 'barbell'
  | 'squat-rack'
  | 'flat-bench'
  | 'incline-bench'
  | 'dumbbells'
  | 'cable-tower'
  | 'lat-pulldown'
  | 'seated-row-station'
  | 'cable-rope'
  | 'chest-press-machine'
  | 'leg-press'
  | 'leg-extension'
  | 'leg-curl'
  | 'reverse-pec-deck'
  | 'lateral-raise-machine'
  | 'hip-adduction'
  | 'standing-calf-machine'
  | 'pullup-bar'
  | 'dip-bars'
  | 'roman-chair'
  | 'ab-wheel'
  | 'calf-step';

export type GearCategory = 'Free Weights & Racks' | 'Cables' | 'Machines' | 'Bodyweight & Floor' | 'Custom Gear';

export interface GearCatalogItem {
  id: GearItemId;
  label: string;
  category: Exclude<GearCategory, 'Custom Gear'>;
  mapsTo: Equipment;
}

export interface CustomGearItem {
  id: string;
  label: string;
  mapsTo: Equipment;
  notes?: string;
}

export interface GymProfile {
  id: string;
  name: string;
  items: GearItemId[];
  customItems: CustomGearItem[];
  isBuiltIn?: boolean;
}
