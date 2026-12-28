import { useMemo, useState } from 'react';
import { ArrowRight, ArrowRightLeft, Layers, Warehouse } from 'lucide-react';
import type { Equipment, Exercise, MuscleId } from '../types';
import { EXERCISES } from '../data/exercises';
import { EQUIPMENT_LIST, MUSCLE_MAP, MUSCLES, REGION_ORDER } from '../data/muscles';
import type { GymEquipmentStore } from '../hooks/useGymEquipment';
import { BodyMap3D } from './BodyMap3D';

interface BodyMapExplorerProps {
  selectedMuscle: MuscleId;
  onSelectMuscle: (id: MuscleId) => void;
  onOpenExercise: (ex: Exercise) => void;
  onOpenEncyclopedia: (muscleId?: MuscleId) => void;
  gym: GymEquipmentStore;
  onOpenGymModal: () => void;
}

const EQUIP_LABELS: Record<Equipment, string> = {
  barbell: 'Barbell',
  dumbbells: 'Dumbbells',
  cables: 'Cables',
  bodyweight: 'Bodyweight',
  machine: 'Machine',
};

export function BodyMapExplorer({
  selectedMuscle,
  onSelectMuscle,
  onOpenExercise,
  onOpenEncyclopedia,
  gym,
  onOpenGymModal,
}: BodyMapExplorerProps) {
  const [equipmentFilter, setEquipmentFilter] = useState<string>('all');
  const [showSynergists, setShowSynergists] = useState(true);
  const [hoveredEx, setHoveredEx] = useState<Exercise | null>(null);

  const muscleInfo = MUSCLE_MAP[selectedMuscle];

  const exerciseCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const m of MUSCLES) {
      counts[m.id] = EXERCISES.filter(
        (ex) =>
          (ex.primaryMuscles.includes(m.id) || ex.muscleGroup === m.id) &&
          (equipmentFilter === 'all' || ex.equipment === equipmentFilter) &&
          (!gym.filterSiteToGym || gym.canDoExercise(ex.id)),
      ).length;
    }
    return counts;
  }, [equipmentFilter, gym]);

  const filteredExercises = useMemo(() => {
    return EXERCISES.filter((ex) => {
      const matchesMuscle =
        ex.muscleGroup === selectedMuscle || ex.primaryMuscles.includes(selectedMuscle);
      const matchesEquip = equipmentFilter === 'all' || ex.equipment === equipmentFilter;
      const matchesGym = !gym.filterSiteToGym || gym.canDoExercise(ex.id);
      return matchesMuscle && matchesEquip && matchesGym;
    });
  }, [selectedMuscle, equipmentFilter, gym]);

  const activePrimary: MuscleId[] = hoveredEx ? hoveredEx.primaryMuscles : [selectedMuscle];
  const activeSynergists: MuscleId[] = hoveredEx
    ? hoveredEx.synergistMuscles
    : showSynergists
      ? muscleInfo.commonSynergists
      : [];
  const activeStabilizers: MuscleId[] = hoveredEx ? hoveredEx.stabilizerMuscles : [];

  return (
    <div className="space-y-6">
      {/* Compact Editorial Intro Strip */}
      <div className="flex flex-col justify-between gap-4 border-b border-[#E4E1DA] pb-5 md:flex-row md:items-end">
        <div>
          <div className="font-mono-num text-[11px] font-semibold uppercase tracking-[0.14em] text-[#C83223]">
            Interactive 3D Muscle Atlas · Zero Ads · Zero Bro-Science
          </div>
          <h1 className="mt-1.5 font-display text-3xl font-bold tracking-tight text-[#141413] md:text-[2.45rem] md:leading-[1.08]">
            Click a muscle. Filter gear. Lift with precision.
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#5B5852]">
            Rotate the 3D anatomical atlas and select any of 18 muscle groups to pull up instant
            looping GIF demonstrations, setup & execution cues, and occupied-machine alternatives.
          </p>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <div className="rounded-xl border border-[#E4E1DA] bg-white px-3.5 py-2 text-center">
            <div className="font-display text-lg font-bold leading-none tabular-nums text-[#141413]">
              18
            </div>
            <div className="mt-1 text-[10px] font-medium uppercase tracking-wider text-[#8C887F]">
              Muscles
            </div>
          </div>
          <div className="rounded-xl border border-[#E4E1DA] bg-white px-3.5 py-2 text-center">
            <div className="font-display text-lg font-bold leading-none tabular-nums text-[#141413]">
              {EXERCISES.length}
            </div>
            <div className="mt-1 text-[10px] font-medium uppercase tracking-wider text-[#8C887F]">
              GIF Demos
            </div>
          </div>
          <div className="rounded-xl border border-[#E4E1DA] bg-white px-3.5 py-2 text-center">
            <div className="font-display text-lg font-bold leading-none tabular-nums text-[#206A4B]">
              100%
            </div>
            <div className="mt-1 text-[10px] font-medium uppercase tracking-wider text-[#8C887F]">
              Free
            </div>
          </div>
        </div>
      </div>

      {/* Main Split Stage: 3D Atlas Left, Instant Equipment + GIF Cards Right */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left: Sticky 3D Body Map + Quick Muscle Region Index */}
        <div className="space-y-4 lg:sticky lg:top-20 lg:col-span-5 lg:self-start">
          <BodyMap3D
            selectedMuscle={hoveredEx ? null : selectedMuscle}
            primaryMuscles={activePrimary}
            synergistMuscles={activeSynergists}
            stabilizerMuscles={activeStabilizers}
            onSelectMuscle={(id) => id && onSelectMuscle(id)}
            exerciseCounts={exerciseCounts}
            defaultView={muscleInfo.view === 'posterior' ? 'back' : 'front'}
          />

          {/* Compact Muscle Toggle Controls */}
          <div className="flex items-center justify-between px-1">
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-[#5B5852]">
              <input
                type="checkbox"
                checked={showSynergists}
                onChange={(e) => setShowSynergists(e.target.checked)}
                className="h-3.5 w-3.5 rounded accent-[#2C5F8A]"
              />
              Highlight common synergists
            </label>
            <span className="font-mono-num text-[11px] text-[#8C887F]">
              Hover card to preview
            </span>
          </div>

          {/* Grouped Muscle Quick Chips (Great for mobile & keyboard) */}
          <div className="rounded-2xl border border-[#E4E1DA] bg-white p-4">
            <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-[#8C887F]">
              <Layers className="h-3.5 w-3.5" />
              Muscle Index ({equipmentFilter === 'all' ? 'All gear' : equipmentFilter})
            </div>
            <div className="mt-3 space-y-2.5">
              {REGION_ORDER.map((region) => (
                <div key={region} className="flex flex-wrap items-center gap-1.5">
                  <span className="w-[78px] shrink-0 text-[10px] font-semibold uppercase tracking-wider text-[#8C887F]">
                    {region}
                  </span>
                  {MUSCLES.filter((m) => m.region === region).map((m) => {
                    const active = selectedMuscle === m.id;
                    const count = exerciseCounts[m.id] ?? 0;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => onSelectMuscle(m.id)}
                        className={`rounded-full px-2.5 py-1 text-[11px] font-medium transition ${
                          active
                            ? 'bg-[#C83223] text-white'
                            : count === 0
                              ? 'bg-[#F6F5F1] text-[#A8A39A]'
                              : 'bg-[#F6F5F1] text-[#141413] hover:bg-[#FCECE9] hover:text-[#9E2216]'
                        }`}
                      >
                        {m.name}
                        <span
                          className={`ml-1 font-mono-num text-[10px] ${
                            active ? 'text-[#FCECE9]' : 'text-[#8C887F]'
                          }`}
                        >
                          {count}
                        </span>
                      </button>
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right: Active Muscle Profile + Equipment Filter + Instant GIF Demos */}
        <div className="space-y-5 lg:col-span-7">
          {/* Selected Muscle Summary Card */}
          <div className="rounded-2xl border border-[#E4E1DA] bg-white p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#C83223]" />
                  <h2 className="font-display text-2xl font-bold tracking-tight text-[#141413]">
                    {muscleInfo.name}
                  </h2>
                  <span className="text-sm font-medium text-[#8C887F]">
                    {muscleInfo.scientificName}
                  </span>
                </div>
                <p className="mt-1.5 text-sm leading-relaxed text-[#5B5852]">
                  {muscleInfo.functionSummary}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onOpenEncyclopedia(selectedMuscle)}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#E4E1DA] bg-[#FAF9F6] px-3 py-1.5 text-xs font-semibold text-[#141413] transition hover:border-[#141413]"
              >
                Full Directory
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-[#EFEDE7] pt-3.5 text-xs">
              <div>
                <span className="text-[#8C887F]">Optimal weekly volume:</span>{' '}
                <span className="font-mono-num font-semibold text-[#141413]">
                  {muscleInfo.mavSetsPerWeek} sets
                </span>
              </div>
              <div>
                <span className="text-[#8C887F]">MEV / MRV:</span>{' '}
                <span className="font-mono-num font-semibold text-[#141413]">
                  {muscleInfo.mevSetsPerWeek} / {muscleInfo.mrvSetsPerWeek}
                </span>
              </div>
              {muscleInfo.commonSynergists.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[#8C887F]">Common synergists:</span>
                  {muscleInfo.commonSynergists.map((sid) => (
                    <button
                      key={sid}
                      type="button"
                      onClick={() => onSelectMuscle(sid)}
                      className="rounded-full bg-[#E9F1F7] px-2 py-0.5 text-[11px] font-medium text-[#2C5F8A] hover:underline"
                    >
                      {MUSCLE_MAP[sid].name}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Equipment Filter Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-1.5">
              {EQUIPMENT_LIST.map((eq) => {
                const active = equipmentFilter === eq.id;
                return (
                  <button
                    key={eq.id}
                    type="button"
                    onClick={() => setEquipmentFilter(eq.id)}
                    className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                      active
                        ? 'border-[#141413] bg-[#141413] text-white'
                        : 'border-[#E4E1DA] bg-white text-[#5B5852] hover:border-[#141413] hover:text-[#141413]'
                    }`}
                  >
                    {eq.label}
                  </button>
                );
              })}
              <button
                type="button"
                onClick={() => gym.setFilterSiteToGym(!gym.filterSiteToGym)}
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                  gym.filterSiteToGym
                    ? 'border-[#206A4B] bg-[#206A4B] text-white'
                    : 'border-[#E4E1DA] bg-[#E7F3ED]/60 text-[#206A4B] hover:border-[#206A4B]'
                }`}
              >
                <Warehouse className="h-3 w-3" />
                My Gym Only
              </button>
              <button
                type="button"
                onClick={onOpenGymModal}
                className="text-[11px] font-semibold text-[#5B5852] underline-offset-2 hover:text-[#141413] hover:underline"
              >
                Edit gear
              </button>
            </div>
            <span className="font-mono-num text-xs text-[#8C887F]">
              {filteredExercises.length}{' '}
              {filteredExercises.length === 1 ? 'exercise' : 'exercises'}
            </span>
          </div>

          {/* Instant No-Fluff GIF Demonstration Cards */}
          {filteredExercises.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#D6D1C6] bg-white p-10 text-center">
              <p className="text-sm font-semibold text-[#141413]">
                No {equipmentFilter} exercise logged directly for {muscleInfo.name}.
              </p>
              <p className="mt-1 text-xs text-[#5B5852]">
                Switch back to All Equipment to see the highest-evidence movements and swaps.
              </p>
              <button
                type="button"
                onClick={() => setEquipmentFilter('all')}
                className="mt-4 rounded-full bg-[#C83223] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#9E2216]"
              >
                Show All Equipment
              </button>
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              {filteredExercises.map((ex) => (
                <article
                  key={ex.id}
                  onMouseEnter={() => setHoveredEx(ex)}
                  onMouseLeave={() => setHoveredEx(null)}
                  className="group flex flex-col overflow-hidden rounded-2xl border border-[#E4E1DA] bg-white transition hover:border-[#C83223]/60 hover:shadow-md"
                >
                  {/* Instant Looping GIF */}
                  <button
                    type="button"
                    onClick={() => onOpenExercise(ex)}
                    className="relative block w-full overflow-hidden border-b border-[#EFEDE7] bg-[#FAF9F6] text-left"
                  >
                    <img
                      src={ex.gifPath}
                      alt={`${ex.name} looping form demonstration`}
                      className="block aspect-[320/220] w-full object-cover transition duration-300 group-hover:scale-[1.02]"
                      loading="eager"
                    />
                    <span className="absolute left-3 top-3 rounded-full border border-[#E4E1DA] bg-white/90 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[#141413] backdrop-blur-sm">
                      {EQUIP_LABELS[ex.equipment]}
                    </span>
                    <span className="absolute right-3 top-3 rounded-full bg-[#141413]/80 px-2 py-0.5 font-mono-num text-[10px] font-medium text-white backdrop-blur-sm">
                      GIF
                    </span>
                  </button>

                  {/* Minimalist No-Fluff Form Cues */}
                  <div className="flex flex-1 flex-col p-4">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="font-display text-base font-bold leading-snug tracking-tight text-[#141413]">
                        {ex.name}
                      </h3>
                      <span className="shrink-0 font-mono-num text-[11px] font-semibold text-[#C83223]">
                        {ex.recommendedReps}
                      </span>
                    </div>

                    <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[10px] font-medium">
                      <span className="rounded bg-[#FCECE9] px-1.5 py-0.5 text-[#9E2216]">
                        {ex.mechanics}
                      </span>
                      <span className="rounded bg-[#F6F5F1] px-1.5 py-0.5 text-[#5B5852]">
                        Tempo {ex.tempo}
                      </span>
                      {ex.synergistMuscles.slice(0, 2).map((sid) => (
                        <span
                          key={sid}
                          className="rounded bg-[#E9F1F7] px-1.5 py-0.5 text-[#2C5F8A]"
                        >
                          +{MUSCLE_MAP[sid].name}
                        </span>
                      ))}
                    </div>

                    <ul className="mt-3 space-y-1.5 border-t border-[#F0EEE8] pt-3 text-[12px] leading-snug text-[#4C4943]">
                      <li className="flex gap-2">
                        <span className="font-mono-num text-[11px] font-semibold text-[#8C887F]">
                          1
                        </span>
                        <span>{ex.formCues.setup[0]}</span>
                      </li>
                      <li className="flex gap-2">
                        <span className="font-mono-num text-[11px] font-semibold text-[#C83223]">
                          2
                        </span>
                        <span>{ex.formCues.execution[0]}</span>
                      </li>
                    </ul>

                    <div className="mt-auto flex items-center justify-between gap-2 pt-4">
                      <span className="inline-flex items-center gap-1 text-[11px] text-[#8C887F]">
                        <ArrowRightLeft className="h-3 w-3" />
                        {ex.alternatives.length} swaps
                      </span>
                      <button
                        type="button"
                        onClick={() => onOpenExercise(ex)}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[#141413] transition group-hover:text-[#C83223]"
                      >
                        Biomechanics & cues
                        <ArrowRight className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
