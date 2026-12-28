import { useEffect } from 'react';
import { X, ArrowRightLeft, AlertTriangle, Wind, CheckCircle2, Dumbbell, Warehouse } from 'lucide-react';
import type { Exercise, MuscleId } from '../types';
import { EXERCISE_MAP } from '../data/exercises';
import { EXERCISE_REQUIRED_GEAR, GEAR_LABEL_MAP } from '../data/equipment';
import { MUSCLE_MAP } from '../data/muscles';
import type { GymEquipmentStore } from '../hooks/useGymEquipment';
import { BodyMap3D } from './BodyMap3D';

interface ExerciseDetailModalProps {
  exercise: Exercise | null;
  onClose: () => void;
  onSelectExercise: (ex: Exercise) => void;
  onJumpToMuscle?: (id: MuscleId) => void;
  gym: GymEquipmentStore;
  onOpenGymModal: () => void;
}

const EQUIP_LABEL: Record<string, string> = {
  barbell: 'Barbell',
  dumbbells: 'Dumbbells',
  cables: 'Cables',
  bodyweight: 'Bodyweight',
  machine: 'Machine',
};

export function ExerciseDetailModal({
  exercise,
  onClose,
  onSelectExercise,
  onJumpToMuscle,
  gym,
  onOpenGymModal,
}: ExerciseDetailModalProps) {
  useEffect(() => {
    if (!exercise) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [exercise, onClose]);

  if (!exercise) return null;

  const primaryGroup = MUSCLE_MAP[exercise.muscleGroup];
  const defaultView = primaryGroup.view === 'posterior' ? 'back' : 'front';

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-[#141413]/55 p-4 backdrop-blur-[2px] md:p-8"
      onClick={onClose}
    >
      <div
        className="relative my-auto w-full max-w-5xl overflow-hidden rounded-3xl border border-[#DFDBD2] bg-[#FAF9F6] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-[#E4E1DA] bg-white px-6 py-5">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-[#8C887F]">
              <span className="inline-flex items-center gap-1 rounded-full bg-[#FCECE9] px-2.5 py-0.5 text-[#9E2216]">
                {primaryGroup.name}
              </span>
              <span className="rounded-full border border-[#E4E1DA] bg-[#F6F5F1] px-2.5 py-0.5 text-[#141413]">
                {EQUIP_LABEL[exercise.equipment]}
              </span>
              <span>{exercise.mechanics}</span>
              <span>·</span>
              <span>{exercise.force}</span>
              <span>·</span>
              <span>{exercise.difficulty}</span>
            </div>
            <h2 className="mt-2 font-display text-2xl font-bold tracking-tight text-[#141413] md:text-3xl">
              {exercise.name}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#E4E1DA] bg-white text-[#5B5852] transition hover:border-[#141413] hover:text-[#141413]"
            aria-label="Close exercise detail"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="grid gap-6 p-6 lg:grid-cols-12">
          {/* Left column: Looping GIF + 3D Muscle Highlight */}
          <div className="space-y-4 lg:col-span-5">
            <div className="overflow-hidden rounded-2xl border border-[#E4E1DA] bg-white">
              <div className="flex items-center justify-between border-b border-[#EFEDE7] px-3.5 py-2">
                <span className="font-mono-num text-[10px] font-semibold uppercase tracking-wider text-[#8C887F]">
                  Live Loop Demo · GIF
                </span>
                <span className="font-mono-num text-[11px] font-medium text-[#141413]">
                  Tempo {exercise.tempo}
                </span>
              </div>
              <img
                src={exercise.gifPath}
                alt={`${exercise.name} animated demonstration`}
                className="block h-auto w-full bg-[#FAF9F6] object-contain"
              />
            </div>

            <BodyMap3D
              key={`${exercise.id}-${defaultView}`}
              primaryMuscles={exercise.primaryMuscles}
              synergistMuscles={exercise.synergistMuscles}
              stabilizerMuscles={exercise.stabilizerMuscles}
              onSelectMuscle={(id) => {
                if (id && onJumpToMuscle) {
                  onJumpToMuscle(id);
                  onClose();
                }
              }}
              compact
              defaultView={defaultView}
            />
          </div>

          {/* Right column: Biomechanics + Form Cues + Alternatives */}
          <div className="space-y-5 lg:col-span-7">
            {/* Spec Grid */}
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              <div className="rounded-xl border border-[#E4E1DA] bg-white p-3">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-[#8C887F]">
                  Target Volume
                </div>
                <div className="mt-1 font-mono-num text-sm font-semibold text-[#141413]">
                  {exercise.recommendedReps}
                </div>
              </div>
              <div className="rounded-xl border border-[#E4E1DA] bg-white p-3">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-[#8C887F]">
                  Mechanics / Force
                </div>
                <div className="mt-1 text-sm font-semibold text-[#141413]">
                  {exercise.mechanics} · {exercise.force}
                </div>
              </div>
              <div className="col-span-2 rounded-xl border border-[#E4E1DA] bg-white p-3 sm:col-span-1">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-[#8C887F]">
                  Tempo (E-P-C-P)
                </div>
                <div className="mt-1 font-mono-num text-sm font-semibold text-[#141413]">
                  {exercise.tempo}
                </div>
              </div>
            </div>

            {/* Required Gear vs My Gym */}
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E4E1DA] bg-white px-4 py-2.5 text-xs">
              <div className="flex flex-wrap items-center gap-1.5">
                <Warehouse className="h-3.5 w-3.5 text-[#5B5852]" />
                <span className="font-semibold text-[#141413]">Required gear:</span>
                {(EXERCISE_REQUIRED_GEAR[exercise.id] ?? []).length === 0 ? (
                  <span className="rounded-full bg-[#E7F3ED] px-2 py-0.5 text-[10px] font-semibold text-[#206A4B]">
                    None — pure bodyweight
                  </span>
                ) : (
                  (EXERCISE_REQUIRED_GEAR[exercise.id] ?? []).map((gid) => {
                    const owned = gym.ownedItemSet.has(gid);
                    return (
                      <span
                        key={gid}
                        className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                          owned
                            ? 'bg-[#E7F3ED] text-[#206A4B]'
                            : 'bg-[#FCECE9] text-[#9E2216]'
                        }`}
                      >
                        {owned ? '✓ ' : 'Missing: '}
                        {GEAR_LABEL_MAP[gid]}
                      </span>
                    );
                  })
                )}
              </div>
              <button
                type="button"
                onClick={onOpenGymModal}
                className="text-[11px] font-semibold text-[#2C5F8A] hover:underline"
              >
                Edit My Gym
              </button>
            </div>

            {/* Muscle Classification */}
            <div className="rounded-2xl border border-[#E4E1DA] bg-white p-4">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-[#8C887F]">
                Muscles & Joint Actions
              </div>
              <p className="mt-1.5 text-sm font-medium text-[#141413]">{exercise.jointActions}</p>
              <div className="mt-3 flex flex-wrap gap-2">
                {exercise.primaryMuscles.map((id) => (
                  <span
                    key={`p-${id}`}
                    className="inline-flex items-center gap-1.5 rounded-full bg-[#FCECE9] px-2.5 py-1 text-xs font-semibold text-[#9E2216]"
                  >
                    <span className="h-1.5 w-1.5 rounded-full bg-[#C83223]" />
                    Primary: {MUSCLE_MAP[id].name}
                  </span>
                ))}
                {exercise.synergistMuscles.map((id) => (
                  <span
                    key={`s-${id}`}
                    className="inline-flex items-center gap-1.5 rounded-full bg-[#E9F1F7] px-2.5 py-1 text-xs font-medium text-[#2C5F8A]"
                  >
                    <span className="h-1.5 w-1.5 rounded-full bg-[#2C5F8A]" />
                    Synergist: {MUSCLE_MAP[id].name}
                  </span>
                ))}
                {exercise.stabilizerMuscles.map((id) => (
                  <span
                    key={`st-${id}`}
                    className="inline-flex items-center gap-1.5 rounded-full bg-[#FBF2E6] px-2.5 py-1 text-xs font-medium text-[#8C500E]"
                  >
                    <span className="h-1.5 w-1.5 rounded-full bg-[#B56A15]" />
                    Stabilizer: {MUSCLE_MAP[id].name}
                  </span>
                ))}
              </div>
              <p className="mt-3 border-t border-[#EFEDE7] pt-3 text-xs leading-relaxed text-[#5B5852]">
                <strong className="font-semibold text-[#141413]">Biomechanics note:</strong>{' '}
                {exercise.romNote}
              </p>
            </div>

            {/* Form Cues */}
            <div className="rounded-2xl border border-[#E4E1DA] bg-white p-4">
              <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-[#8C887F]">
                <CheckCircle2 className="h-3.5 w-3.5 text-[#206A4B]" />
                No-Fluff Form Cues
              </div>
              <div className="mt-3 grid gap-4 sm:grid-cols-2">
                <div>
                  <div className="text-xs font-semibold text-[#141413]">1. Setup</div>
                  <ul className="mt-1.5 space-y-1.5 text-xs leading-relaxed text-[#4C4943]">
                    {exercise.formCues.setup.map((c, i) => (
                      <li key={i} className="flex gap-2">
                        <span className="font-mono-num text-[#8C887F]">0{i + 1}</span>
                        <span>{c}</span>
                      </li>
                    ))}
                  </ul>
                </div>
                <div>
                  <div className="text-xs font-semibold text-[#141413]">2. Execution</div>
                  <ul className="mt-1.5 space-y-1.5 text-xs leading-relaxed text-[#4C4943]">
                    {exercise.formCues.execution.map((c, i) => (
                      <li key={i} className="flex gap-2">
                        <span className="font-mono-num text-[#C83223]">0{i + 1}</span>
                        <span>{c}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
              <div className="mt-4 grid gap-3 border-t border-[#EFEDE7] pt-3 sm:grid-cols-2">
                <div className="flex gap-2 text-xs text-[#4C4943]">
                  <Wind className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#2C5F8A]" />
                  <div>
                    <strong className="font-semibold text-[#141413]">Breathing:</strong>{' '}
                    {exercise.formCues.breathing}
                  </div>
                </div>
                <div className="flex gap-2 text-xs text-[#4C4943]">
                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#C83223]" />
                  <div>
                    <strong className="font-semibold text-[#141413]">Avoid:</strong>{' '}
                    {exercise.formCues.commonErrors[0]}
                  </div>
                </div>
              </div>
            </div>

            {/* Machine Occupied Alternatives */}
            <div className="rounded-2xl border border-[#E4E1DA] bg-white p-4">
              <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-[#8C887F]">
                <ArrowRightLeft className="h-3.5 w-3.5 text-[#141413]" />
                Equipment Occupied? Instant Alternatives
              </div>
              <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
                {exercise.alternatives.map((alt) => {
                  const target = EXERCISE_MAP[alt.exerciseId];
                  if (!target) return null;
                  return (
                    <button
                      key={alt.exerciseId}
                      type="button"
                      onClick={() => onSelectExercise(target)}
                      className="group flex items-start gap-3 rounded-xl border border-[#E4E1DA] bg-[#FAF9F6] p-3 text-left transition hover:border-[#C83223] hover:bg-white"
                    >
                      <div className="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white text-[#5B5852] ring-1 ring-[#E4E1DA] group-hover:text-[#C83223]">
                        <Dumbbell className="h-4 w-4" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-xs font-semibold text-[#141413] group-hover:text-[#C83223]">
                          {target.name}
                        </div>
                        <div className="mt-0.5 text-[11px] leading-snug text-[#6B6760]">
                          {alt.reason}
                        </div>
                        <div className="mt-1 flex flex-wrap items-center gap-1.5 font-mono-num text-[10px] font-medium uppercase tracking-wide text-[#8C887F]">
                          <span>{EQUIP_LABEL[target.equipment]}</span>
                          {gym.canDoExercise(target.id) && (
                            <span className="rounded bg-[#E7F3ED] px-1.5 py-0.5 font-sans font-semibold normal-case text-[#206A4B]">
                              ✓ In your gym
                            </span>
                          )}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
