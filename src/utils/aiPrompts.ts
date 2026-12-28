import type { CustomPlan, DietPreference, MealBudgetTier } from '../types';
import { EXERCISES } from '../data/exercises';
import { GEAR_CATALOG } from '../data/equipment';
import { MUSCLES } from '../data/muscles';

const MUSCLE_IDS_STR = MUSCLES.map((m) => m.id).join(', ');
const EXERCISE_CATALOG_STR = EXERCISES.map(
  (e) => `${e.id} (${e.name} | ${e.equipment} | primary:${e.primaryMuscles.join('/')})`,
).join('\n');
const GEAR_CATALOG_STR = GEAR_CATALOG.map((g) => `${g.id}: ${g.label}`).join('\n');

export function buildPhysiquePrompts(input: {
  heightCm: number;
  weightKg: number;
  age: number;
  sex: 'male' | 'female';
  activityLabel: string;
  diet: DietPreference;
  cuisine: string;
  budget: MealBudgetTier;
  userNotes: string;
  availableExerciseIds: string[];
}) {
  const bmi = (input.weightKg / ((input.heightCm / 100) ** 2)).toFixed(1);
  const availSet = new Set(input.availableExerciseIds);
  const filteredExercises = EXERCISES.filter((e) => availSet.has(e.id))
    .map((e) => `${e.id} (${e.name} | ${e.equipment} | ${e.muscleGroup})`)
    .join('\n');

  const budgetInstruction =
    input.budget === 'budget-100'
      ? `STRICT STUDENT BUDGET MODE: Each main meal MUST realistically cost around ₹60 to ₹100 INR (India local grocery prices: soya chunks, whole eggs, dal, chana, rajma, sprouts, oats, bananas, curd, peanuts, roti, rice, seasonal veggies, paneer only in modest portions). Show honest cost in "approxCostInr" like "₹75" or "₹95". Ensure TOTAL daily protein, carbs, fats, AND fiber targets are genuinely hit affordably!`
      : input.budget === 'exclusive'
        ? `EXCLUSIVE / NO BUDGET CONSTRAINT MODE: Suggest elevated, chef-grade, nutrient-dense performance meals matching the chosen cuisine (e.g., wild salmon, prawns, grass-fed steak, free-range chicken/eggs, Greek yogurt, berries, avocado, quinoa, extra-virgin olive oil, artisanal spice blends, sourdough, miso, nuts/seeds). Still include realistic "approxCostInr" estimates.`
        : `MODERATE EVERYDAY BUDGET MODE: Practical, delicious home-cooked meals with solid grocery prices and complete protein, carbs, fats, and fiber. Include realistic "approxCostInr" estimates.`;

  const systemPrompt = `You are an evidence-based sports nutritionist and biomechanics coach for HelpMeRip.
ZERO bro-science, ZERO body-shaming, respectful and objective tone.
CRITICAL SCIENCE RULE:
- Body fat % from a photo is an approximate visual estimate (±3–5%), NOT a medical DEXA scan. Always output a reasonable range like "18–22%".
- You CANNOT spot-reduce fat from a single body part! Clearly state this in "spotReductionReality": fat decreases systemically across the entire body via calorie deficit + daily steps + protein + sleep, while targeted resistance training builds and shapes the muscle underneath for a visibly leaner, stronger look in those areas.
- Recommend ONLY exact muscle IDs from this list: [${MUSCLE_IDS_STR}]
- Recommend ONLY exact exercise IDs from the user's available equipment list below.
Return ONLY valid JSON matching the exact schema requested — no markdown fences, no commentary outside JSON.`;

  const userPrompt = `Analyze the uploaded physique photo together with the user's stats and preferences:
- Height: ${input.heightCm} cm | Weight: ${input.weightKg} kg | BMI: ${bmi}
- Age: ${input.age} | Sex: ${input.sex} | Activity: ${input.activityLabel}
- Diet preference: ${input.diet}
- Cuisine preference: ${input.cuisine}
- Budget tier: ${input.budget}
- User goal / notes: ${input.userNotes || 'General lean physique, fat loss & muscle definition'}

${budgetInstruction}

Available exercises for this user's gym/home gear (PICK ONLY FROM THESE IDs):
${filteredExercises || EXERCISE_CATALOG_STR}

Return STRICT JSON with this exact shape:
{
  "bodyFatEstimateRange": "e.g. 19–23%",
  "confidence": "Low" | "Moderate" | "Good",
  "physiqueCategory": "e.g. Moderate body fat with good baseline shoulder frame",
  "assessmentSummary": "2–3 respectful, objective sentences on visible fat distribution & frame.",
  "spotReductionReality": "Clear 2-sentence explanation that fat cannot be spot-reduced from one area, and how overall deficit + steps + lifting drops fat across all areas while targeted lifting shapes the muscles underneath.",
  "recommendedGoal": "fat-loss" | "recomp" | "bulking" | "strength" | "hiit" | "general",
  "dailyTargets": {
    "calories": 2000,
    "proteinG": 140,
    "carbsG": 210,
    "fatG": 60,
    "fiberG": 32,
    "stepsPerDay": "8,000–10,000"
  },
  "focusAreas": [
    {
      "muscleId": "one exact ID from muscle list",
      "label": "Area name",
      "why": "Objective observation or benefit of developing this area",
      "howToAddress": "Concrete training + systemic fat loss strategy for this zone"
    }
  ],
  "recommendedExerciseIds": ["6 to 8 exact IDs from the available exercise list"],
  "mealPlan": [
    {
      "slot": "Breakfast",
      "name": "Meal name matching cuisine & diet",
      "cuisine": "${input.cuisine}",
      "approxCostInr": "₹80",
      "calories": 480,
      "proteinG": 32,
      "carbsG": 55,
      "fatG": 12,
      "fiberG": 9,
      "ingredients": ["item 1 (qty)", "item 2 (qty)"],
      "prepTip": "Short 1-sentence quick prep tip"
    }
  ],
  "hydrationAndRecovery": ["short tip 1", "short tip 2", "short tip 3"],
  "disclaimer": "Visual estimate only (±3–5%), not medical or diagnostic advice. Consider a DEXA scan or navy tape method for clinical tracking."
}
Provide 4 meals in mealPlan (Breakfast, Lunch, Snack/Pre-Workout, Dinner) strictly respecting the "${input.diet}" diet and "${input.budget}" budget.`;

  return { systemPrompt, userPrompt };
}

export function buildGymScanPrompts() {
  const systemPrompt = `You are a gym equipment recognition assistant for HelpMeRip.
Identify every exercise machine, rack, bench, barbell, dumbbell, cable, or calisthenics item clearly visible in the uploaded photo(s).
Map recognized standard items ONLY to exact IDs from this catalog:
${GEAR_CATALOG_STR}
List any notable extra items NOT in that catalog (e.g., Kettlebells, Smith Machine, Trap Bar, TRX, Resistance Bands, Hack Squat, EZ-Curl Bar) under customGearDetected.
Return ONLY valid JSON — no prose outside JSON.`;

  const userPrompt = `Inspect the attached gym photo(s) and return STRICT JSON:
{
  "detectedGearIds": ["exact gear IDs clearly visible"],
  "customGearDetected": [
    { "label": "Smith Machine", "mapsTo": "machine", "reason": "Visible guided vertical bar frame" }
  ],
  "summary": "Brief 1-2 sentence overview of what this gym supports."
}
Valid mapsTo values: "barbell", "dumbbells", "cables", "bodyweight", "machine". Only include items you actually see or have strong visual evidence for.`;

  return { systemPrompt, userPrompt };
}

export function buildPlanMutatorPrompts(
  plan: CustomPlan,
  constraint: string,
  ownedExerciseIds: string[],
) {
  const planSnapshot = plan.days.map((d, di) => ({
    dayIndex: di,
    name: d.name,
    exercises: d.exercises.map((e) => ({
      uid: e.uid,
      exerciseId: e.exerciseId,
      sets: e.sets,
      reps: e.reps,
      rest: e.rest,
    })),
  }));
  const availSet = new Set(ownedExerciseIds);
  const availList = EXERCISES.filter((e) => availSet.has(e.id))
    .map((e) => `${e.id} (${e.name} | ${e.equipment} | ${e.muscleGroup})`)
    .join('\n');

  const systemPrompt = `You are an evidence-based strength coach modifying a user's structured workout plan.
Use ONLY exercise IDs from the user's available equipment list below.
Use ONLY valid muscle IDs: [${MUSCLE_IDS_STR}].
Return ONLY valid JSON with exact patch operations matching the plan's dayIndex and exerciseUid.`;

  const userPrompt = `User constraint / request: "${constraint}"

Current plan "${plan.name}" (${plan.config.goal}, ${plan.config.split}):
${JSON.stringify(planSnapshot, null, 2)}

Available exercises in user's active gym (USE ONLY THESE):
${availList}

Return STRICT JSON:
{
  "summary": "1-2 clear sentences explaining the adjustments made.",
  "highlightMuscles": ["muscle IDs impacted"],
  "operations": [
    {
      "dayIndex": 0,
      "exerciseUid": "existing uid for swap/update/remove",
      "action": "swap" | "update" | "add" | "remove",
      "newExerciseId": "exact id for swap/add",
      "sets": "optional updated sets",
      "reps": "optional updated reps",
      "rest": "optional updated rest",
      "reason": "short concrete biomechanical or time rationale"
    }
  ]
}`;

  return { systemPrompt, userPrompt };
}

export function buildVoiceCopilotPrompts(question: string, ownedExerciseIds: string[], activeGymName: string) {
  const availSet = new Set(ownedExerciseIds);
  const availList = EXERCISES.filter((e) => availSet.has(e.id))
    .map((e) => `${e.id}: ${e.name} (${e.equipment}, ${e.muscleGroup})`)
    .join('\n');

  const systemPrompt = `You are HelpMeRip's ultra-concise, zero-fluff, evidence-based in-gym voice copilot.
Keep spoken answers under 45 words, direct and practical.
Suggest ONLY exercises from the user's active gym ("${activeGymName}").
Return STRICT JSON.`;

  const userPrompt = `User asks: "${question}"

Available exercises in "${activeGymName}":
${availList}

Return JSON:
{
  "spokenAnswer": "Short crisp answer (max 45 words, zero fluff)",
  "recommendedExerciseIds": ["up to 3 exact IDs from available list"],
  "quickCue": "Single most actionable form cue"
}`;

  return { systemPrompt, userPrompt };
}
