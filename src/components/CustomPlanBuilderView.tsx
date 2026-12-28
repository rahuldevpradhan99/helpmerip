import { useEffect, useMemo, useState } from 'react';
import {
  Plus,
  Trash2,
  Copy,
  Download,
  Printer,
  Wand2,
  ArrowUp,
  ArrowDown,
  ArrowRightLeft,
  Check,
  Search,
  X,
  Play,
  SlidersHorizontal,
  Home,
  Warehouse,
} from 'lucide-react';
import type {
  CustomPlan,
  CustomPlanConfig,
  CustomPlanDay,
  Exercise,
  MuscleId,
  PlanGoalFormat,
  ProgramLevel,
} from '../types';
import { EXERCISE_MAP, EXERCISES } from '../data/exercises';
import { countAvailableExercises } from '../data/equipment';
import { MUSCLE_MAP, MUSCLES } from '../data/muscles';
import type { GymEquipmentStore } from '../hooks/useGymEquipment';
import {
  computeMuscleCoverage,
  downloadCustomPlanCsv,
  formatPlanAsText,
  generateCustomPlan,
  GOAL_META,
  makeUid,
  SPLIT_OPTIONS,
} from '../utils/planGenerator';
import { BodyMap3D } from './BodyMap3D';
import { IntervalTimer } from './IntervalTimer';

interface CustomPlanBuilderViewProps {
  onOpenExercise: (ex: Exercise) => void;
  gym: GymEquipmentStore;
  onOpenGymModal: () => void;
}

const STORAGE_KEY = 'helpmerip_custom_plans_v1';

const DEFAULT_CONFIG: CustomPlanConfig = {
  goal: 'fat-loss',
  split: 'auto',
  daysPerWeek: 4,
  level: 'Beginner',
  sessionMinutes: 45,
  equipment: ['dumbbells', 'bodyweight'],
  priorityMuscles: [],
  jointFriendly: [],
  locationLabel: 'Home (Dumbbells)',
};

function loadSavedPlans(): CustomPlan[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as CustomPlan[];
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch {
    // Ignore storage issues
  }
  return [
    generateCustomPlan(
      DEFAULT_CONFIG,
      'Home Fat Loss Upper/Lower (Sample Plan)',
    ),
  ];
}

export function CustomPlanBuilderView({
  onOpenExercise,
  gym,
  onOpenGymModal,
}: CustomPlanBuilderViewProps) {
  const [plans, setPlans] = useState<CustomPlan[]>(loadSavedPlans);
  const [activePlanId, setActivePlanId] = useState<string>(() => plans[0]?.id ?? '');
  const [activeDayIdx, setActiveDayIdx] = useState(0);
  const [heatmapScope, setHeatmapScope] = useState<'day' | 'week'>('day');
  const [showGenerator, setShowGenerator] = useState(true);
  const [config, setConfig] = useState<CustomPlanConfig>(
    () => plans[0]?.config ?? DEFAULT_CONFIG,
  );
  const [draftName, setDraftName] = useState('');
  const [copied, setCopied] = useState(false);

  // Add / Swap exercise picker modal
  const [pickerState, setPickerState] = useState<{
    mode: 'add' | 'swap';
    replaceUid?: string;
    seedMuscle?: MuscleId;
  } | null>(null);
  const [pickerQuery, setPickerQuery] = useState('');
  const [pickerMuscle, setPickerMuscle] = useState<string>('all');
  const [pickerOnlyOwned, setPickerOnlyOwned] = useState(true);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(plans));
    } catch {
      // Ignore quota errors
    }
  }, [plans]);

  const activePlan = plans.find((p) => p.id === activePlanId) ?? plans[0];
  const activeDay = activePlan?.days[activeDayIdx] ?? activePlan?.days[0];

  const updateActivePlan = (updater: (plan: CustomPlan) => CustomPlan) => {
    setPlans((prev) => prev.map((p) => (p.id === activePlan.id ? updater(p) : p)));
  };

  const handleGenerate = () => {
    const newPlan = generateCustomPlan(
      {
        ...config,
        equipment: gym.equipmentTypes,
        locationLabel: gym.activeProfile.name,
      },
      draftName,
      gym.ownedItemSet,
    );
    setPlans((prev) => [newPlan, ...prev]);
    setActivePlanId(newPlan.id);
    setActiveDayIdx(0);
    setDraftName('');
    setShowGenerator(false);
  };

  const togglePriority = (m: MuscleId) => {
    setConfig((prev) => ({
      ...prev,
      priorityMuscles: prev.priorityMuscles.includes(m)
        ? prev.priorityMuscles.filter((x) => x !== m)
        : prev.priorityMuscles.length < 3
          ? [...prev.priorityMuscles, m]
          : prev.priorityMuscles,
    }));
  };

  const toggleJoint = (j: 'lower-back' | 'knees' | 'shoulders') => {
    setConfig((prev) => ({
      ...prev,
      jointFriendly: prev.jointFriendly.includes(j)
        ? prev.jointFriendly.filter((x) => x !== j)
        : [...prev.jointFriendly, j],
    }));
  };

  const addDay = () => {
    const nextIdx = activePlan.days.length;
    updateActivePlan((p) => {
      const newDay: CustomPlanDay = {
        id: makeUid('day'),
        name: `Day ${p.days.length + 1} · Custom`,
        focus: 'Custom exercises',
        estimatedMinutes: 45,
        exercises: [],
      };
      return { ...p, days: [...p.days, newDay] };
    });
    setActiveDayIdx(nextIdx);
  };

  const deleteDay = (idx: number) => {
    if (activePlan.days.length <= 1) return;
    updateActivePlan((p) => ({
      ...p,
      days: p.days.filter((_, i) => i !== idx),
    }));
    setActiveDayIdx(Math.max(0, idx - 1));
  };

  const duplicatePlan = () => {
    const copy: CustomPlan = {
      ...activePlan,
      id: makeUid('plan'),
      name: `${activePlan.name} (Copy)`,
      createdAt: new Date().toISOString().slice(0, 10),
      days: activePlan.days.map((d) => ({
        ...d,
        id: makeUid('day'),
        exercises: d.exercises.map((e) => ({ ...e, uid: makeUid('ex') })),
      })),
    };
    setPlans((prev) => [copy, ...prev]);
    setActivePlanId(copy.id);
    setActiveDayIdx(0);
  };

  const deletePlan = (id: string) => {
    if (plans.length <= 1) return;
    const next = plans.filter((p) => p.id !== id);
    setPlans(next);
    if (activePlanId === id) {
      setActivePlanId(next[0].id);
      setActiveDayIdx(0);
    }
  };

  const moveExercise = (idx: number, dir: -1 | 1) => {
    updateActivePlan((p) => ({
      ...p,
      days: p.days.map((d, di) => {
        if (di !== activeDayIdx) return d;
        const target = idx + dir;
        if (target < 0 || target >= d.exercises.length) return d;
        const arr = [...d.exercises];
        [arr[idx], arr[target]] = [arr[target], arr[idx]];
        return { ...d, exercises: arr };
      }),
    }));
  };

  const removeExercise = (uid: string) => {
    updateActivePlan((p) => ({
      ...p,
      days: p.days.map((d, di) =>
        di !== activeDayIdx ? d : { ...d, exercises: d.exercises.filter((e) => e.uid !== uid) },
      ),
    }));
  };

  const patchExercise = (
    uid: string,
    patch: Partial<CustomPlanDay['exercises'][number]>,
  ) => {
    updateActivePlan((p) => ({
      ...p,
      days: p.days.map((d, di) =>
        di !== activeDayIdx
          ? d
          : {
              ...d,
              exercises: d.exercises.map((e) => (e.uid === uid ? { ...e, ...patch } : e)),
            },
      ),
    }));
  };

  const pickExerciseForPlan = (ex: Exercise) => {
    if (!pickerState) return;
    if (pickerState.mode === 'swap' && pickerState.replaceUid) {
      patchExercise(pickerState.replaceUid, { exerciseId: ex.id });
    } else {
      const isHiit = activePlan.config.goal === 'hiit';
      updateActivePlan((p) => ({
        ...p,
        days: p.days.map((d, di) =>
          di !== activeDayIdx
            ? d
            : {
                ...d,
                exercises: [
                  ...d.exercises,
                  {
                    uid: makeUid('ex'),
                    exerciseId: ex.id,
                    sets: isHiit ? '3 rounds' : '3',
                    reps: isHiit ? '40s work' : ex.mechanics === 'Compound' ? '8–12' : '12–15',
                    rest: isHiit ? '20s rest' : ex.mechanics === 'Compound' ? '2 min' : '60–90s',
                  },
                ],
              },
        ),
      }));
    }
    setPickerState(null);
  };

  const handleCopyText = async () => {
    try {
      await navigator.clipboard.writeText(formatPlanAsText(activePlan));
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Fallback ignored
    }
  };

  // Heatmap + Weekly Volume Analytics
  const dayCoverage = useMemo(
    () => (activeDay ? computeMuscleCoverage([activeDay]) : { primary: [], synergist: [], weeklySets: {} }),
    [activeDay],
  );
  const weekCoverage = useMemo(
    () => computeMuscleCoverage(activePlan.days),
    [activePlan.days],
  );
  const activeCoverage = heatmapScope === 'day' ? dayCoverage : weekCoverage;

  const pickerCandidates = useMemo(() => {
    const q = pickerQuery.trim().toLowerCase();
    return EXERCISES.filter((ex) => {
      if (pickerOnlyOwned && !gym.canDoExercise(ex.id)) return false;
      if (pickerMuscle !== 'all') {
        const hit =
          ex.muscleGroup === pickerMuscle || ex.primaryMuscles.includes(pickerMuscle as MuscleId);
        if (!hit) return false;
      }
      if (q) {
        const hay = `${ex.name} ${ex.equipment} ${ex.muscleGroup} ${ex.jointActions}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [pickerQuery, pickerMuscle, pickerOnlyOwned, gym]);

  const weeklyBarList = useMemo(() => {
    return MUSCLES.map((m) => ({
      muscle: m,
      sets: weekCoverage.weeklySets[m.id] ?? 0,
    }))
      .sort((a, b) => b.sets - a.sets)
      .slice(0, 10);
  }, [weekCoverage.weeklySets]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 border-b border-[#E4E1DA] pb-5 md:flex-row md:items-end no-print">
        <div>
          <div className="font-mono-num text-[11px] font-semibold uppercase tracking-[0.14em] text-[#C83223]">
            Personal Workout Architect · Home or Gym · Saved Locally
          </div>
          <h1 className="mt-1.5 font-display text-3xl font-bold tracking-tight text-[#141413] md:text-4xl">
            Custom Plan Builder
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#5B5852]">
            Build your exact routine from scratch or auto-generate a balanced plan around your{' '}
            <strong>home or gym equipment</strong>, target goal (fat loss, HIIT, bulking, strength,
            recomp), split format, schedule, and joint comfort — complete with live 3D muscle balance
            tracking, built-in HIIT timer, and Google Sheets export.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowGenerator((v) => !v)}
          className={`inline-flex shrink-0 items-center gap-2 rounded-full px-4 py-2.5 text-xs font-semibold transition ${
            showGenerator
              ? 'border border-[#E4E1DA] bg-white text-[#141413] hover:border-[#141413]'
              : 'bg-[#C83223] text-white hover:bg-[#9E2216]'
          }`}
        >
          <Wand2 className="h-3.5 w-3.5" />
          {showGenerator ? 'Hide Generator' : 'New Custom Plan'}
        </button>
      </div>

      {/* Saved Plans Strip */}
      <div className="flex flex-wrap items-center gap-2 no-print">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-[#8C887F]">
          My Plans ({plans.length}):
        </span>
        {plans.map((p) => {
          const active = p.id === activePlan.id;
          return (
            <div key={p.id} className="inline-flex items-center">
              <button
                type="button"
                onClick={() => {
                  setActivePlanId(p.id);
                  setActiveDayIdx(0);
                }}
                className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
                  active
                    ? 'border-[#141413] bg-[#141413] text-white'
                    : 'border-[#E4E1DA] bg-white text-[#5B5852] hover:border-[#141413] hover:text-[#141413]'
                }`}
              >
                <span className="max-w-[200px] truncate">{p.name}</span>
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[9px] uppercase ${
                    active ? 'bg-white/20 text-white' : 'bg-[#F6F5F1] text-[#8C887F]'
                  }`}
                >
                  {GOAL_META[p.config.goal].short}
                </span>
              </button>
            </div>
          );
        })}
      </div>

      {/* ==================== SMART GENERATOR PANEL ==================== */}
      {showGenerator && (
        <section className="rounded-3xl border border-[#DFDBD2] bg-white p-5 shadow-sm md:p-6 no-print">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EFEDE7] pb-4">
            <div className="flex items-center gap-2">
              <SlidersHorizontal className="h-4 w-4 text-[#C83223]" />
              <h2 className="font-display text-xl font-bold text-[#141413]">
                Configure Your Custom Plan
              </h2>
            </div>
            <span className="text-[11px] text-[#8C887F]">
              Generates instantly using only exercises matching your selected gear
            </span>
          </div>

          <div className="mt-5 grid gap-6 lg:grid-cols-12">
            {/* Step 1: Goal Format */}
            <div className="space-y-4 lg:col-span-6">
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-wider text-[#8C887F]">
                  1. Workout Goal / Format
                </div>
                <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {(Object.keys(GOAL_META) as PlanGoalFormat[]).map((g) => {
                    const active = config.goal === g;
                    return (
                      <button
                        key={g}
                        type="button"
                        onClick={() => setConfig((prev) => ({ ...prev, goal: g }))}
                        className={`rounded-xl border p-2.5 text-left transition ${
                          active
                            ? 'border-[#C83223] bg-[#FCECE9]/65 ring-1 ring-[#C83223]'
                            : 'border-[#E4E1DA] bg-[#FAF9F6] hover:border-[#141413]'
                        }`}
                      >
                        <div className="font-display text-xs font-bold text-[#141413]">
                          {GOAL_META[g].short}
                        </div>
                        <div className="mt-0.5 text-[10px] leading-snug text-[#6B6760] line-clamp-2">
                          {GOAL_META[g].desc}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Step 2: Split Format */}
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-wider text-[#8C887F]">
                  2. Training Split Format
                </div>
                <div className="mt-2 grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                  {SPLIT_OPTIONS.map((sp) => {
                    const active = config.split === sp.id;
                    return (
                      <button
                        key={sp.id}
                        type="button"
                        onClick={() => setConfig((prev) => ({ ...prev, split: sp.id }))}
                        className={`rounded-xl border px-2.5 py-2 text-left transition ${
                          active
                            ? 'border-[#141413] bg-[#141413] text-white'
                            : 'border-[#E4E1DA] bg-white text-[#141413] hover:border-[#141413]'
                        }`}
                      >
                        <div className="text-[11px] font-semibold">{sp.label}</div>
                        <div
                          className={`text-[9.5px] ${
                            active ? 'text-[#CFCBC1]' : 'text-[#8C887F]'
                          }`}
                        >
                          {sp.hint}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Step 3: Equipment + Schedule + Priorities */}
            <div className="space-y-4 lg:col-span-6">
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-semibold uppercase tracking-wider text-[#8C887F]">
                  <span className="flex items-center gap-1.5">
                    <Home className="h-3.5 w-3.5 text-[#206A4B]" />
                    3. Active Gym Profile & Exact Equipment
                  </span>
                  <button
                    type="button"
                    onClick={onOpenGymModal}
                    className="inline-flex items-center gap-1 rounded-full bg-[#141413] px-2.5 py-1 text-[10px] font-semibold normal-case text-white hover:bg-[#206A4B]"
                  >
                    <Warehouse className="h-3 w-3" />
                    Add / Edit Gear ({gym.activeProfile.items.length + gym.activeProfile.customItems.length})
                  </button>
                </div>

                {/* Saved Gym Profile Switcher */}
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {gym.profiles.map((p) => {
                    const active = p.id === gym.activeProfile.id;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => gym.selectProfile(p.id)}
                        className={`rounded-full border px-3 py-1 text-[11px] font-semibold transition ${
                          active
                            ? 'border-[#206A4B] bg-[#E7F3ED] text-[#206A4B]'
                            : 'border-[#E4E1DA] bg-[#FAF9F6] text-[#5B5852] hover:border-[#141413]'
                        }`}
                      >
                        {p.name}
                      </button>
                    );
                  })}
                </div>

                <div className="mt-2 flex items-center justify-between rounded-xl border border-[#EFEDE7] bg-[#FAF9F6] px-3 py-2 text-[11px]">
                  <span className="text-[#4C4943]">
                    Using <strong className="text-[#141413]">{gym.activeProfile.name}</strong>:{' '}
                    <span className="font-mono-num font-semibold text-[#206A4B]">
                      {countAvailableExercises(EXERCISES, gym.ownedItemSet)}/{EXERCISES.length}
                    </span>{' '}
                    exercises unlocked
                    {gym.activeProfile.customItems.length > 0 &&
                      ` · +${gym.activeProfile.customItems.length} custom item(s)`}
                  </span>
                  <button
                    type="button"
                    onClick={onOpenGymModal}
                    className="font-semibold text-[#2C5F8A] hover:underline"
                  >
                    Customize
                  </button>
                </div>
              </div>

              {/* Schedule + Level + Duration */}
              <div className="grid grid-cols-3 gap-3">
                <label className="block">
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-[#8C887F]">
                    Days / Week
                  </span>
                  <select
                    value={config.daysPerWeek}
                    onChange={(e) =>
                      setConfig((prev) => ({ ...prev, daysPerWeek: Number(e.target.value) }))
                    }
                    className="mt-1 w-full rounded-xl border border-[#E4E1DA] bg-[#FAF9F6] px-2.5 py-2 text-xs font-semibold text-[#141413]"
                  >
                    {[2, 3, 4, 5, 6].map((d) => (
                      <option key={d} value={d}>
                        {d} days / wk
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block">
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-[#8C887F]">
                    Session Time
                  </span>
                  <select
                    value={config.sessionMinutes}
                    onChange={(e) =>
                      setConfig((prev) => ({ ...prev, sessionMinutes: Number(e.target.value) }))
                    }
                    className="mt-1 w-full rounded-xl border border-[#E4E1DA] bg-[#FAF9F6] px-2.5 py-2 text-xs font-semibold text-[#141413]"
                  >
                    <option value={25}>25–30 min</option>
                    <option value={45}>40–45 min</option>
                    <option value={60}>55–60 min</option>
                    <option value={75}>75+ min</option>
                  </select>
                </label>

                <label className="block">
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-[#8C887F]">
                    Level
                  </span>
                  <select
                    value={config.level}
                    onChange={(e) =>
                      setConfig((prev) => ({ ...prev, level: e.target.value as ProgramLevel }))
                    }
                    className="mt-1 w-full rounded-xl border border-[#E4E1DA] bg-[#FAF9F6] px-2.5 py-2 text-xs font-semibold text-[#141413]"
                  >
                    {(['Novice', 'Beginner', 'Intermediate', 'Advanced'] as ProgramLevel[]).map(
                      (lv) => (
                        <option key={lv} value={lv}>
                          {lv}
                        </option>
                      ),
                    )}
                  </select>
                </label>
              </div>

              {/* Priority Muscles + Joint-friendly */}
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-[#8C887F]">
                    Focus Muscles (up to 3)
                  </div>
                  <div className="mt-1.5 flex flex-wrap gap-1">
                    {(['chest', 'lats', 'glutes', 'quads', 'side-delts', 'biceps', 'abs'] as MuscleId[]).map(
                      (m) => {
                        const on = config.priorityMuscles.includes(m);
                        return (
                          <button
                            key={m}
                            type="button"
                            onClick={() => togglePriority(m)}
                            className={`rounded-full px-2 py-0.5 text-[10px] font-semibold transition ${
                              on
                                ? 'bg-[#C83223] text-white'
                                : 'bg-[#F6F5F1] text-[#5B5852] hover:text-[#141413]'
                            }`}
                          >
                            {MUSCLE_MAP[m].name}
                          </button>
                        );
                      },
                    )}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-[#8C887F]">
                    Joint-Friendly Filter
                  </div>
                  <div className="mt-1.5 flex flex-wrap gap-1">
                    {(
                      [
                        ['lower-back', 'Lower Back Safe'],
                        ['knees', 'Knee Friendly'],
                        ['shoulders', 'Shoulder Friendly'],
                      ] as const
                    ).map(([id, label]) => {
                      const on = config.jointFriendly.includes(id);
                      return (
                        <button
                          key={id}
                          type="button"
                          onClick={() => toggleJoint(id)}
                          className={`rounded-full px-2 py-0.5 text-[10px] font-semibold transition ${
                            on
                              ? 'bg-[#2C5F8A] text-white'
                              : 'bg-[#F6F5F1] text-[#5B5852] hover:text-[#141413]'
                          }`}
                        >
                          {label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Plan Name + Generate CTA */}
              <div className="flex flex-col gap-2 pt-1 sm:flex-row">
                <input
                  type="text"
                  value={draftName}
                  onChange={(e) => setDraftName(e.target.value)}
                  placeholder="Optional plan name (e.g., Summer Home Shred)"
                  className="flex-1 rounded-xl border border-[#E4E1DA] bg-[#FAF9F6] px-3 py-2.5 text-xs text-[#141413] placeholder:text-[#8C887F] focus:border-[#141413] focus:bg-white focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleGenerate}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#C83223] px-5 py-2.5 text-xs font-bold text-white transition hover:bg-[#9E2216]"
                >
                  <Wand2 className="h-3.5 w-3.5" />
                  {config.split === 'blank' ? 'Create Blank Plan' : 'Generate Custom Plan'}
                </button>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* ==================== ACTIVE PLAN WORKBENCH ==================== */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left: Editable Plan Days & Exercises */}
        <div className="space-y-4 lg:col-span-8">
          {/* Plan Title & Quick Actions Bar */}
          <div className="rounded-2xl border border-[#E4E1DA] bg-white p-5">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
              <div className="min-w-0 flex-1">
                <input
                  type="text"
                  value={activePlan.name}
                  onChange={(e) => updateActivePlan((p) => ({ ...p, name: e.target.value }))}
                  className="w-full bg-transparent font-display text-2xl font-bold tracking-tight text-[#141413] focus:outline-none focus:ring-2 focus:ring-[#FCECE9] rounded-md"
                  aria-label="Edit plan name"
                />
                <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px]">
                  <span
                    className={`rounded-full px-2.5 py-0.5 font-semibold ${GOAL_META[activePlan.config.goal].badge}`}
                  >
                    {GOAL_META[activePlan.config.goal].label}
                  </span>
                  <span className="rounded-full bg-[#F6F5F1] px-2.5 py-0.5 font-medium text-[#141413]">
                    {SPLIT_OPTIONS.find((s) => s.id === activePlan.config.split)?.label ??
                      activePlan.config.split}
                  </span>
                  <span className="rounded-full bg-[#F6F5F1] px-2.5 py-0.5 font-medium text-[#5B5852]">
                    {activePlan.days.length} days/wk · {activePlan.config.locationLabel}
                  </span>
                  <span className="rounded-full border border-[#E4E1DA] px-2.5 py-0.5 capitalize text-[#6B6760]">
                    Gear: {activePlan.config.equipment.join(', ')}
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5 no-print">
                <button
                  type="button"
                  onClick={() => downloadCustomPlanCsv(activePlan)}
                  className="inline-flex items-center gap-1 rounded-full bg-[#141413] px-3 py-1.5 text-[11px] font-semibold text-white transition hover:bg-[#206A4B]"
                >
                  <Download className="h-3 w-3" />
                  CSV
                </button>
                <button
                  type="button"
                  onClick={handleCopyText}
                  className="inline-flex items-center gap-1 rounded-full border border-[#E4E1DA] bg-[#FAF9F6] px-3 py-1.5 text-[11px] font-semibold text-[#141413] hover:border-[#141413]"
                >
                  {copied ? <Check className="h-3 w-3 text-[#206A4B]" /> : <Copy className="h-3 w-3" />}
                  {copied ? 'Copied' : 'Copy'}
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1 rounded-full border border-[#E4E1DA] bg-[#FAF9F6] px-3 py-1.5 text-[11px] font-semibold text-[#141413] hover:border-[#141413]"
                  title="Print or save PDF"
                >
                  <Printer className="h-3 w-3" />
                </button>
                <button
                  type="button"
                  onClick={duplicatePlan}
                  className="rounded-full border border-[#E4E1DA] bg-[#FAF9F6] px-2.5 py-1.5 text-[11px] font-semibold text-[#5B5852] hover:border-[#141413] hover:text-[#141413]"
                  title="Duplicate plan"
                >
                  Clone
                </button>
                {plans.length > 1 && (
                  <button
                    type="button"
                    onClick={() => deletePlan(activePlan.id)}
                    className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-[#E4E1DA] text-[#8C887F] hover:border-[#C83223] hover:text-[#C83223]"
                    title="Delete this plan"
                    aria-label="Delete plan"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Day Tabs + Editable Exercise Rows */}
          <div className="overflow-hidden rounded-2xl border border-[#E4E1DA] bg-white">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E4E1DA] bg-[#FAF9F6] px-4 py-3 no-print">
              <div className="flex flex-wrap items-center gap-1.5">
                {activePlan.days.map((d, idx) => (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => setActiveDayIdx(idx)}
                    className={`rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                      activeDayIdx === idx
                        ? 'bg-[#C83223] text-white'
                        : 'bg-white text-[#5B5852] ring-1 ring-[#E4E1DA] hover:text-[#141413]'
                    }`}
                  >
                    {d.name}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={addDay}
                  className="inline-flex items-center gap-1 rounded-full border border-dashed border-[#C9C4B8] px-2.5 py-1.5 text-xs font-semibold text-[#5B5852] transition hover:border-[#141413] hover:text-[#141413]"
                >
                  <Plus className="h-3 w-3" />
                  Add Day
                </button>
              </div>

              {activePlan.days.length > 1 && (
                <button
                  type="button"
                  onClick={() => deleteDay(activeDayIdx)}
                  className="text-[11px] font-medium text-[#8C887F] hover:text-[#C83223]"
                >
                  Remove day
                </button>
              )}
            </div>

            {activeDay && (
              <>
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EFEDE7] px-5 py-3.5">
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <input
                      type="text"
                      value={activeDay.name}
                      onChange={(e) =>
                        updateActivePlan((p) => ({
                          ...p,
                          days: p.days.map((d, i) =>
                            i === activeDayIdx ? { ...d, name: e.target.value } : d,
                          ),
                        }))
                      }
                      className="w-full max-w-sm bg-transparent font-display text-lg font-bold text-[#141413] focus:outline-none"
                      aria-label="Edit day name"
                    />
                    <input
                      type="text"
                      value={activeDay.focus}
                      onChange={(e) =>
                        updateActivePlan((p) => ({
                          ...p,
                          days: p.days.map((d, i) =>
                            i === activeDayIdx ? { ...d, focus: e.target.value } : d,
                          ),
                        }))
                      }
                      className="w-full max-w-md bg-transparent text-xs text-[#6B6760] focus:outline-none"
                      aria-label="Edit day focus"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setPickerQuery('');
                      setPickerMuscle('all');
                      setPickerOnlyOwned(true);
                      setPickerState({ mode: 'add' });
                    }}
                    className="inline-flex items-center gap-1.5 rounded-full bg-[#141413] px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-[#C83223] no-print"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add Exercise
                  </button>
                </div>

                {activeDay.exercises.length === 0 ? (
                  <div className="p-10 text-center">
                    <p className="text-sm font-semibold text-[#141413]">This day is empty.</p>
                    <p className="mt-1 text-xs text-[#5B5852]">
                      Click &ldquo;Add Exercise&rdquo; to pick any movement matching your equipment.
                    </p>
                  </div>
                ) : (
                  <div className="divide-y divide-[#F0EEE8]">
                    {activeDay.exercises.map((entry, idx) => {
                      const ex = EXERCISE_MAP[entry.exerciseId];
                      if (!ex) return null;
                      return (
                        <div
                          key={entry.uid}
                          className={`p-4 transition ${
                            entry.completed ? 'bg-[#F3F9F6]' : 'hover:bg-[#FAF9F6]'
                          }`}
                        >
                          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                            <div className="flex items-start gap-3">
                              <input
                                type="checkbox"
                                checked={!!entry.completed}
                                onChange={(e) =>
                                  patchExercise(entry.uid, { completed: e.target.checked })
                                }
                                className="mt-2 h-4 w-4 shrink-0 cursor-pointer rounded accent-[#206A4B] no-print"
                                aria-label={`Mark ${ex.name} complete`}
                              />
                              <button
                                type="button"
                                onClick={() => onOpenExercise(ex)}
                                className="shrink-0 overflow-hidden rounded-lg border border-[#E4E1DA] bg-[#FAF9F6]"
                                title="View GIF demo & form cues"
                              >
                                <img
                                  src={ex.gifPath}
                                  alt={ex.name}
                                  className="h-12 w-[70px] object-cover"
                                  loading="lazy"
                                />
                              </button>
                              <div className="min-w-0">
                                <button
                                  type="button"
                                  onClick={() => onOpenExercise(ex)}
                                  className="inline-flex items-center gap-1.5 text-left font-display text-sm font-bold text-[#141413] hover:text-[#C83223]"
                                >
                                  <span className={entry.completed ? 'line-through opacity-70' : ''}>
                                    {ex.name}
                                  </span>
                                  <Play className="h-3 w-3 shrink-0 text-[#C83223] opacity-75 no-print" />
                                </button>
                                <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[10px]">
                                  <span className="rounded bg-[#FCECE9] px-1.5 py-0.5 font-semibold text-[#9E2216]">
                                    {MUSCLE_MAP[ex.primaryMuscles[0]].name}
                                  </span>
                                  <span className="rounded bg-[#F6F5F1] px-1.5 py-0.5 capitalize text-[#5B5852]">
                                    {ex.equipment}
                                  </span>
                                  <span className="text-[#8C887F]">{ex.mechanics}</span>
                                  {!gym.canDoExercise(ex.id) && (
                                    <span className="rounded bg-[#FCECE9] px-1.5 py-0.5 font-semibold text-[#9E2216]">
                                      Gear missing in {gym.activeProfile.name} — tap Swap
                                    </span>
                                  )}
                                </div>
                              </div>
                            </div>

                            {/* Order / Swap / Remove controls */}
                            <div className="flex items-center gap-1 self-end sm:self-center no-print">
                              <button
                                type="button"
                                onClick={() => moveExercise(idx, -1)}
                                disabled={idx === 0}
                                className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-[#E4E1DA] bg-white text-[#5B5852] disabled:opacity-30 hover:text-[#141413]"
                                aria-label="Move up"
                              >
                                <ArrowUp className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => moveExercise(idx, 1)}
                                disabled={idx === activeDay.exercises.length - 1}
                                className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-[#E4E1DA] bg-white text-[#5B5852] disabled:opacity-30 hover:text-[#141413]"
                                aria-label="Move down"
                              >
                                <ArrowDown className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setPickerQuery('');
                                  setPickerMuscle(ex.muscleGroup);
                                  setPickerOnlyOwned(true);
                                  setPickerState({
                                    mode: 'swap',
                                    replaceUid: entry.uid,
                                    seedMuscle: ex.muscleGroup,
                                  });
                                }}
                                className="inline-flex items-center gap-1 rounded-lg border border-[#E4E1DA] bg-white px-2 py-1 text-[11px] font-semibold text-[#141413] hover:border-[#C83223] hover:text-[#C83223]"
                                title="Swap exercise"
                              >
                                <ArrowRightLeft className="h-3 w-3" />
                                Swap
                              </button>
                              <button
                                type="button"
                                onClick={() => removeExercise(entry.uid)}
                                className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-[#E4E1DA] bg-white text-[#8C887F] hover:border-[#C83223] hover:text-[#C83223]"
                                aria-label="Remove exercise"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>

                          {/* Editable Prescription + Log Fields */}
                          <div className="mt-3 grid grid-cols-2 gap-2 pl-0 sm:grid-cols-5 sm:pl-7">
                            <label className="block">
                              <span className="text-[9.5px] font-semibold uppercase text-[#8C887F]">
                                Sets
                              </span>
                              <input
                                type="text"
                                value={entry.sets}
                                onChange={(e) => patchExercise(entry.uid, { sets: e.target.value })}
                                className="mt-0.5 w-full rounded-lg border border-[#E4E1DA] bg-white px-2 py-1 font-mono-num text-xs text-[#141413] focus:border-[#141413] focus:outline-none"
                              />
                            </label>
                            <label className="block">
                              <span className="text-[9.5px] font-semibold uppercase text-[#8C887F]">
                                Reps / Time
                              </span>
                              <input
                                type="text"
                                value={entry.reps}
                                onChange={(e) => patchExercise(entry.uid, { reps: e.target.value })}
                                className="mt-0.5 w-full rounded-lg border border-[#E4E1DA] bg-white px-2 py-1 font-mono-num text-xs text-[#141413] focus:border-[#141413] focus:outline-none"
                              />
                            </label>
                            <label className="block">
                              <span className="text-[9.5px] font-semibold uppercase text-[#8C887F]">
                                Rest
                              </span>
                              <input
                                type="text"
                                value={entry.rest}
                                onChange={(e) => patchExercise(entry.uid, { rest: e.target.value })}
                                className="mt-0.5 w-full rounded-lg border border-[#E4E1DA] bg-white px-2 py-1 font-mono-num text-xs text-[#141413] focus:border-[#141413] focus:outline-none"
                              />
                            </label>
                            <label className="block">
                              <span className="text-[9.5px] font-semibold uppercase text-[#8C887F]">
                                Log Load
                              </span>
                              <input
                                type="text"
                                placeholder="e.g. 20kg"
                                value={entry.loggedWeight ?? ''}
                                onChange={(e) =>
                                  patchExercise(entry.uid, { loggedWeight: e.target.value })
                                }
                                className="mt-0.5 w-full rounded-lg border border-[#E4E1DA] bg-white px-2 py-1 font-mono-num text-xs text-[#141413] placeholder:text-[#B5B0A6] focus:border-[#141413] focus:outline-none"
                              />
                            </label>
                            <label className="col-span-2 block sm:col-span-1">
                              <span className="text-[9.5px] font-semibold uppercase text-[#8C887F]">
                                Notes
                              </span>
                              <input
                                type="text"
                                placeholder="Cue / RPE"
                                value={entry.notes ?? ''}
                                onChange={(e) => patchExercise(entry.uid, { notes: e.target.value })}
                                className="mt-0.5 w-full rounded-lg border border-[#E4E1DA] bg-white px-2 py-1 text-xs text-[#141413] placeholder:text-[#B5B0A6] focus:border-[#141413] focus:outline-none"
                              />
                            </label>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </>
            )}
          </div>
        </div>

        {/* Right: Sticky Live 3D Balance Heatmap + Weekly Volume + HIIT Timer */}
        <div className="space-y-4 lg:sticky lg:top-20 lg:col-span-4 lg:self-start">
          {/* 3D Coverage */}
          <div className="rounded-2xl border border-[#E4E1DA] bg-white p-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <div className="text-[10px] font-semibold uppercase tracking-wider text-[#8C887F]">
                  Live 3D Balance Check
                </div>
                <div className="font-display text-base font-bold text-[#141413]">
                  {heatmapScope === 'day' ? activeDay?.name ?? 'This Day' : 'Full Week Coverage'}
                </div>
              </div>
              <div className="inline-flex rounded-full border border-[#E4E1DA] bg-[#FAF9F6] p-0.5 text-[10px] font-semibold no-print">
                {(['day', 'week'] as const).map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setHeatmapScope(s)}
                    className={`rounded-full px-2.5 py-1 capitalize transition ${
                      heatmapScope === s ? 'bg-[#141413] text-white' : 'text-[#5B5852]'
                    }`}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-3">
              <BodyMap3D
                key={`${activePlan.id}-${heatmapScope}-${activeDayIdx}`}
                primaryMuscles={activeCoverage.primary}
                synergistMuscles={activeCoverage.synergist}
                compact
              />
            </div>

            {/* Weekly Sets Bar Breakdown */}
            <div className="mt-4 space-y-2 border-t border-[#EFEDE7] pt-3">
              <div className="flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider text-[#8C887F]">
                <span>Weekly Volume (Sets)</span>
                <span>Target ~10–18</span>
              </div>
              {weeklyBarList.map(({ muscle, sets }) => {
                const pct = Math.min(100, (sets / 20) * 100);
                return (
                  <div key={muscle.id} className="grid grid-cols-12 items-center gap-2 text-[11px]">
                    <span className="col-span-4 truncate font-medium text-[#141413]">
                      {muscle.name}
                    </span>
                    <div className="col-span-6 h-2 overflow-hidden rounded-full bg-[#F1EFE9]">
                      <div
                        className={`h-full rounded-full transition-all ${
                          sets >= 10
                            ? 'bg-[#206A4B]'
                            : sets >= 5
                              ? 'bg-[#C83223]'
                              : sets > 0
                                ? 'bg-[#B56A15]'
                                : 'bg-transparent'
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <span className="col-span-2 text-right font-mono-num text-[10px] font-semibold text-[#5B5852]">
                      {sets}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Built-in HIIT & Rest Timer */}
          <IntervalTimer
            key={activePlan.id}
            defaultWork={activePlan.hiitPreset?.workSec ?? 40}
            defaultRest={activePlan.hiitPreset?.restSec ?? 20}
            defaultRounds={activePlan.hiitPreset?.rounds ?? 4}
          />
        </div>
      </div>

      {/* ==================== ADD / SWAP EXERCISE PICKER MODAL ==================== */}
      {pickerState && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-[#141413]/50 p-4 pt-14 backdrop-blur-[2px] no-print"
          onClick={() => setPickerState(null)}
        >
          <div
            className="w-full max-w-2xl overflow-hidden rounded-2xl border border-[#DFDBD2] bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#E4E1DA] px-5 py-4">
              <div>
                <h3 className="font-display text-lg font-bold text-[#141413]">
                  {pickerState.mode === 'swap' ? 'Swap Exercise' : 'Add Exercise to Day'}
                </h3>
                <p className="text-[11px] text-[#8C887F]">
                  Showing instant GIF previews — toggle filter to unlock all 65 movements
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPickerState(null)}
                className="rounded-full p-1.5 text-[#8C887F] hover:bg-[#F6F5F1] hover:text-[#141413]"
                aria-label="Close picker"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid gap-2.5 border-b border-[#EFEDE7] bg-[#FAF9F6] p-4 sm:grid-cols-12">
              <div className="relative sm:col-span-5">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#8C887F]" />
                <input
                  type="text"
                  value={pickerQuery}
                  onChange={(e) => setPickerQuery(e.target.value)}
                  placeholder="Search exercise..."
                  className="w-full rounded-lg border border-[#E4E1DA] bg-white py-1.5 pl-8 pr-3 text-xs text-[#141413] focus:border-[#141413] focus:outline-none"
                />
              </div>
              <select
                value={pickerMuscle}
                onChange={(e) => setPickerMuscle(e.target.value)}
                className="rounded-lg border border-[#E4E1DA] bg-white px-2.5 py-1.5 text-xs font-medium text-[#141413] sm:col-span-4"
              >
                <option value="all">All Muscles</option>
                {MUSCLES.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </select>
              <label className="flex cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-[#E4E1DA] bg-white px-2.5 py-1.5 text-[11px] font-medium text-[#141413] sm:col-span-3">
                <input
                  type="checkbox"
                  checked={pickerOnlyOwned}
                  onChange={(e) => setPickerOnlyOwned(e.target.checked)}
                  className="accent-[#206A4B]"
                />
                My gear only
              </label>
            </div>

            <div className="max-h-[420px] divide-y divide-[#F0EEE8] overflow-y-auto">
              {pickerCandidates.map((ex) => (
                <button
                  key={ex.id}
                  type="button"
                  onClick={() => pickExerciseForPlan(ex)}
                  className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition hover:bg-[#FCECE9]/45"
                >
                  <div className="flex items-center gap-3">
                    <img
                      src={ex.gifPath}
                      alt={ex.name}
                      className="h-11 w-16 shrink-0 rounded-lg border border-[#E4E1DA] bg-[#FAF9F6] object-cover"
                    />
                    <div>
                      <div className="font-display text-sm font-bold text-[#141413]">{ex.name}</div>
                      <div className="mt-0.5 text-[11px] capitalize text-[#6B6760]">
                        {MUSCLE_MAP[ex.muscleGroup].name} · {ex.equipment} · {ex.mechanics}
                      </div>
                    </div>
                  </div>
                  <span className="shrink-0 rounded-full bg-[#141413] px-3 py-1 text-[10px] font-semibold text-white">
                    {pickerState.mode === 'swap' ? 'Use Swap' : 'Add'}
                  </span>
                </button>
              ))}
              {pickerCandidates.length === 0 && (
                <div className="p-8 text-center text-xs text-[#5B5852]">
                  No exercises match your owned gear + filter. Uncheck &ldquo;My gear only&rdquo; to see all 65.
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
