import { useMemo, useState } from 'react';
import { Search, ArrowRightLeft, LayoutGrid, List, X, Warehouse } from 'lucide-react';
import type { Exercise, MuscleId } from '../types';
import { EXERCISE_MAP, EXERCISES } from '../data/exercises';
import { GEAR_LABEL_MAP } from '../data/equipment';
import { EQUIPMENT_LIST, MUSCLE_MAP, MUSCLES } from '../data/muscles';
import type { GymEquipmentStore } from '../hooks/useGymEquipment';

interface EncyclopediaViewProps {
  initialMuscle?: MuscleId | 'all';
  onOpenExercise: (ex: Exercise) => void;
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

export function EncyclopediaView({
  initialMuscle = 'all',
  onOpenExercise,
  gym,
  onOpenGymModal,
}: EncyclopediaViewProps) {
  const [query, setQuery] = useState('');
  const [muscleFilter, setMuscleFilter] = useState<string>(initialMuscle);
  const [equipmentFilter, setEquipmentFilter] = useState<string>('all');
  const [mechanicsFilter, setMechanicsFilter] = useState<string>('all');
  const [forceFilter, setForceFilter] = useState<string>('all');
  const [layout, setLayout] = useState<'table' | 'grid'>('table');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return EXERCISES.filter((ex) => {
      if (muscleFilter !== 'all') {
        const hit =
          ex.muscleGroup === muscleFilter ||
          ex.primaryMuscles.includes(muscleFilter as MuscleId) ||
          ex.synergistMuscles.includes(muscleFilter as MuscleId);
        if (!hit) return false;
      }
      if (equipmentFilter !== 'all' && ex.equipment !== equipmentFilter) return false;
      if (mechanicsFilter !== 'all' && ex.mechanics !== mechanicsFilter) return false;
      if (forceFilter !== 'all' && ex.force !== forceFilter) return false;
      if (gym.filterSiteToGym && !gym.canDoExercise(ex.id)) return false;
      if (q) {
        const hay = [
          ex.name,
          ex.jointActions,
          ex.romNote,
          ex.equipment,
          ...ex.primaryMuscles.map((m) => MUSCLE_MAP[m].name),
          ...ex.synergistMuscles.map((m) => MUSCLE_MAP[m].name),
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [query, muscleFilter, equipmentFilter, mechanicsFilter, forceFilter, gym]);

  const hasActiveFilters =
    query || muscleFilter !== 'all' || equipmentFilter !== 'all' || mechanicsFilter !== 'all' || forceFilter !== 'all';

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 border-b border-[#E4E1DA] pb-5 md:flex-row md:items-end">
        <div>
          <div className="font-mono-num text-[11px] font-semibold uppercase tracking-[0.14em] text-[#2C5F8A]">
            Biomechanics Reference · ExRx-Style Index
          </div>
          <h1 className="mt-1.5 font-display text-3xl font-bold tracking-tight text-[#141413] md:text-4xl">
            Exercise Directory
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#5B5852]">
            Compare primary vs. synergist vs. stabilizer recruitment, joint actions, resistance
            profiles, and one-click alternatives when a rack, bench, or machine is occupied.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setLayout('table')}
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
              layout === 'table'
                ? 'border-[#141413] bg-[#141413] text-white'
                : 'border-[#E4E1DA] bg-white text-[#5B5852] hover:text-[#141413]'
            }`}
          >
            <List className="h-3.5 w-3.5" />
            Index
          </button>
          <button
            type="button"
            onClick={() => setLayout('grid')}
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
              layout === 'grid'
                ? 'border-[#141413] bg-[#141413] text-white'
                : 'border-[#E4E1DA] bg-white text-[#5B5852] hover:text-[#141413]'
            }`}
          >
            <LayoutGrid className="h-3.5 w-3.5" />
            Cards
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="grid gap-3 rounded-2xl border border-[#E4E1DA] bg-white p-4 md:grid-cols-12">
        <div className="relative md:col-span-4">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8C887F]" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search exercise, muscle, or joint action..."
            className="w-full rounded-xl border border-[#E4E1DA] bg-[#FAF9F6] py-2 pl-9 pr-3 text-sm text-[#141413] placeholder:text-[#8C887F] focus:border-[#141413] focus:bg-white focus:outline-none"
          />
        </div>

        <select
          value={muscleFilter}
          onChange={(e) => setMuscleFilter(e.target.value)}
          className="rounded-xl border border-[#E4E1DA] bg-[#FAF9F6] px-3 py-2 text-xs font-medium text-[#141413] focus:border-[#141413] focus:outline-none md:col-span-2"
        >
          <option value="all">All Muscles (18)</option>
          {MUSCLES.map((m) => (
            <option key={m.id} value={m.id}>
              {m.name}
            </option>
          ))}
        </select>

        <select
          value={equipmentFilter}
          onChange={(e) => setEquipmentFilter(e.target.value)}
          className="rounded-xl border border-[#E4E1DA] bg-[#FAF9F6] px-3 py-2 text-xs font-medium text-[#141413] focus:border-[#141413] focus:outline-none md:col-span-2"
        >
          {EQUIPMENT_LIST.map((eq) => (
            <option key={eq.id} value={eq.id}>
              {eq.label}
            </option>
          ))}
        </select>

        <select
          value={mechanicsFilter}
          onChange={(e) => setMechanicsFilter(e.target.value)}
          className="rounded-xl border border-[#E4E1DA] bg-[#FAF9F6] px-3 py-2 text-xs font-medium text-[#141413] focus:border-[#141413] focus:outline-none md:col-span-2"
        >
          <option value="all">All Mechanics</option>
          <option value="Compound">Compound</option>
          <option value="Isolation">Isolation</option>
        </select>

        <select
          value={forceFilter}
          onChange={(e) => setForceFilter(e.target.value)}
          className="rounded-xl border border-[#E4E1DA] bg-[#FAF9F6] px-3 py-2 text-xs font-medium text-[#141413] focus:border-[#141413] focus:outline-none md:col-span-2"
        >
          <option value="all">All Patterns</option>
          <option value="Push">Push</option>
          <option value="Pull">Pull</option>
          <option value="Hinge">Hinge</option>
          <option value="Squat">Squat</option>
          <option value="Static">Static</option>
          <option value="Rotation">Rotation</option>
        </select>
      </div>

      {/* Meta strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex flex-wrap items-center gap-4 text-[#5B5852]">
          <span className="font-mono-num font-semibold text-[#141413]">
            {filtered.length} entries shown
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-[#C83223]" />
            Primary Mover
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-[#2C5F8A]" />
            Synergist
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-[#B56A15]" />
            Stabilizer
          </span>
          <button
            type="button"
            onClick={() => gym.setFilterSiteToGym(!gym.filterSiteToGym)}
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition ${
              gym.filterSiteToGym
                ? 'border-[#206A4B] bg-[#206A4B] text-white'
                : 'border-[#E4E1DA] bg-white text-[#206A4B] hover:border-[#206A4B]'
            }`}
          >
            <Warehouse className="h-3 w-3" />
            My Gym Only ({gym.activeProfile.name})
          </button>
          <button
            type="button"
            onClick={onOpenGymModal}
            className="text-[11px] font-semibold text-[#5B5852] hover:text-[#141413] hover:underline"
          >
            Edit gear
          </button>
        </div>

        {hasActiveFilters && (
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setMuscleFilter('all');
              setEquipmentFilter('all');
              setMechanicsFilter('all');
              setForceFilter('all');
            }}
            className="inline-flex items-center gap-1 font-semibold text-[#C83223] hover:underline"
          >
            <X className="h-3.5 w-3.5" />
            Reset filters
          </button>
        )}
      </div>

      {/* Content */}
      {layout === 'table' ? (
        <div className="overflow-hidden rounded-2xl border border-[#E4E1DA] bg-white">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[860px] border-collapse text-left">
              <thead>
                <tr className="border-b border-[#E4E1DA] bg-[#FAF9F6] text-[10px] font-semibold uppercase tracking-wider text-[#8C887F]">
                  <th className="px-4 py-3">Exercise</th>
                  <th className="px-4 py-3">Gear / Type</th>
                  <th className="px-4 py-3">Primary · Synergist · Stabilizer</th>
                  <th className="px-4 py-3">Joint Actions</th>
                  <th className="px-4 py-3">Machine Occupied? Swaps</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0EEE8] text-xs">
                {filtered.map((ex) => (
                  <tr key={ex.id} className="group transition hover:bg-[#FAF9F6]">
                    <td className="px-4 py-3.5">
                      <button
                        type="button"
                        onClick={() => onOpenExercise(ex)}
                        className="flex items-center gap-3 text-left"
                      >
                        <img
                          src={ex.gifPath}
                          alt={ex.name}
                          className="h-11 w-16 shrink-0 rounded-lg border border-[#E4E1DA] bg-[#FAF9F6] object-cover"
                          loading="lazy"
                        />
                        <div>
                          <div className="font-display text-sm font-bold text-[#141413] group-hover:text-[#C83223]">
                            {ex.name}
                          </div>
                          <div className="mt-0.5 font-mono-num text-[10px] text-[#8C887F]">
                            {ex.recommendedReps} · Tempo {ex.tempo}
                          </div>
                        </div>
                      </button>
                    </td>
                    <td className="px-4 py-3.5 align-top">
                      <div className="inline-flex rounded-full border border-[#E4E1DA] bg-white px-2.5 py-0.5 text-[11px] font-semibold text-[#141413]">
                        {EQUIP_LABEL[ex.equipment]}
                      </div>
                      <div className="mt-1 text-[11px] text-[#6B6760]">
                        {ex.mechanics} · {ex.force}
                      </div>
                      {!gym.canDoExercise(ex.id) && (
                        <div className="mt-1 text-[10px] font-medium text-[#C83223]">
                          Needs: {gym.missingGearFor(ex.id).map((id) => GEAR_LABEL_MAP[id]).join(', ')}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3.5 align-top">
                      <div className="flex max-w-[260px] flex-wrap gap-1">
                        {ex.primaryMuscles.map((id) => (
                          <span
                            key={`p-${id}`}
                            className="rounded-full bg-[#FCECE9] px-2 py-0.5 text-[10px] font-semibold text-[#9E2216]"
                          >
                            {MUSCLE_MAP[id].name}
                          </span>
                        ))}
                        {ex.synergistMuscles.map((id) => (
                          <span
                            key={`s-${id}`}
                            className="rounded-full bg-[#E9F1F7] px-2 py-0.5 text-[10px] font-medium text-[#2C5F8A]"
                          >
                            {MUSCLE_MAP[id].name}
                          </span>
                        ))}
                        {ex.stabilizerMuscles.slice(0, 2).map((id) => (
                          <span
                            key={`st-${id}`}
                            className="rounded-full bg-[#FBF2E6] px-2 py-0.5 text-[10px] font-medium text-[#8C500E]"
                          >
                            {MUSCLE_MAP[id].name}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td className="max-w-[220px] px-4 py-3.5 align-top text-[11px] leading-relaxed text-[#4C4943]">
                      {ex.jointActions}
                    </td>
                    <td className="px-4 py-3.5 align-top">
                      <div className="flex flex-col gap-1">
                        {ex.alternatives.slice(0, 2).map((alt) => {
                          const target = EXERCISE_MAP[alt.exerciseId];
                          if (!target) return null;
                          return (
                            <button
                              key={alt.exerciseId}
                              type="button"
                              onClick={() => onOpenExercise(target)}
                              className="inline-flex items-center gap-1.5 text-left text-[11px] font-medium text-[#141413] hover:text-[#C83223]"
                            >
                              <ArrowRightLeft className="h-3 w-3 shrink-0 text-[#8C887F]" />
                              <span className="truncate">{target.name}</span>
                            </button>
                          );
                        })}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {filtered.length === 0 && (
            <div className="p-10 text-center text-sm text-[#5B5852]">
              No exercises match those filters.
            </div>
          )}
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((ex) => (
            <button
              key={ex.id}
              type="button"
              onClick={() => onOpenExercise(ex)}
              className="group flex flex-col overflow-hidden rounded-2xl border border-[#E4E1DA] bg-white text-left transition hover:border-[#C83223]"
            >
              <img
                src={ex.gifPath}
                alt={ex.name}
                className="aspect-[320/220] w-full border-b border-[#EFEDE7] bg-[#FAF9F6] object-cover"
                loading="lazy"
              />
              <div className="p-4">
                <div className="flex items-center justify-between gap-2 text-[10px] font-semibold uppercase tracking-wider text-[#8C887F]">
                  <span>{EQUIP_LABEL[ex.equipment]}</span>
                  <span>{ex.mechanics}</span>
                </div>
                <div className="mt-1 font-display text-base font-bold text-[#141413] group-hover:text-[#C83223]">
                  {ex.name}
                </div>
                <p className="mt-1 text-xs leading-snug text-[#5B5852] line-clamp-2">
                  {ex.romNote}
                </p>
                <div className="mt-3 flex flex-wrap gap-1">
                  {ex.primaryMuscles.map((id) => (
                    <span
                      key={id}
                      className="rounded-full bg-[#FCECE9] px-2 py-0.5 text-[10px] font-semibold text-[#9E2216]"
                    >
                      {MUSCLE_MAP[id].name}
                    </span>
                  ))}
                  {ex.synergistMuscles.slice(0, 2).map((id) => (
                    <span
                      key={id}
                      className="rounded-full bg-[#E9F1F7] px-2 py-0.5 text-[10px] font-medium text-[#2C5F8A]"
                    >
                      {MUSCLE_MAP[id].name}
                    </span>
                  ))}
                </div>
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
