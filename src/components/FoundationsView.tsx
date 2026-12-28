import { useMemo, useState } from 'react';
import { Calculator, Flame, TrendingUp, ShieldCheck, AlertCircle } from 'lucide-react';
import {
  BEGINNER_MYTHS,
  PROGRESSIVE_OVERLOAD_LEVERS,
  RPE_TABLE,
  SUPPLEMENT_TIERS,
} from '../data/foundations';
import { MUSCLES } from '../data/muscles';

function roundToPlate(weight: number, unit: 'lb' | 'kg'): number {
  const step = unit === 'lb' ? 5 : 2.5;
  return Math.round(weight / step) * step;
}

function calculatePlatesPerSide(totalWeight: number, unit: 'lb' | 'kg') {
  const bar = unit === 'lb' ? 45 : 20;
  const available = unit === 'lb' ? [45, 25, 10, 5, 2.5] : [20, 15, 10, 5, 2.5, 1.25];
  let rem = Math.max(0, (totalWeight - bar) / 2);
  const plates: number[] = [];
  for (const p of available) {
    while (rem + 0.001 >= p) {
      plates.push(p);
      rem -= p;
    }
  }
  return { bar, plates, remainder: Math.max(0, Math.round(rem * 100) / 100) };
}

const PLATE_COLORS: Record<number, { bg: string; h: number }> = {
  45: { bg: '#C83223', h: 72 },
  25: { bg: '#2C5F8A', h: 58 },
  20: { bg: '#2C5F8A', h: 72 },
  15: { bg: '#B56A15', h: 62 },
  10: { bg: '#206A4B', h: 48 },
  5: { bg: '#141413', h: 36 },
  2.5: { bg: '#7D7971', h: 28 },
  1.25: { bg: '#A5A096', h: 22 },
};

export function FoundationsView() {
  // 1RM + Plate Loader state
  const [unit, setUnit] = useState<'lb' | 'kg'>('lb');
  const [liftWeight, setLiftWeight] = useState(185);
  const [liftReps, setLiftReps] = useState(5);

  // TDEE & Macro state
  const [sex, setSex] = useState<'male' | 'female'>('male');
  const [age, setAge] = useState(26);
  const [weightKg, setWeightKg] = useState(76);
  const [heightCm, setHeightCm] = useState(178);
  const [activity, setActivity] = useState(1.55);
  const [goalMode, setGoalMode] = useState<'cut' | 'maintain' | 'bulk'>('bulk');

  const e1rm = useMemo(() => {
    const w = Math.max(0, Number(liftWeight) || 0);
    const r = Math.max(1, Math.min(20, Number(liftReps) || 1));
    if (r === 1) return w;
    const epley = w * (1 + r / 30);
    const brzycki = w * (36 / (37 - Math.min(r, 30)));
    return Math.round((epley + brzycki) / 2);
  }, [liftWeight, liftReps]);

  const trainingMax = useMemo(() => roundToPlate(e1rm * 0.9, unit), [e1rm, unit]);
  const plateBreakdown = useMemo(
    () => calculatePlatesPerSide(roundToPlate(e1rm * 0.85, unit), unit),
    [e1rm, unit],
  );

  const nutrition = useMemo(() => {
    const base = 10 * weightKg + 6.25 * heightCm - 5 * age + (sex === 'male' ? 5 : -161);
    const tdee = Math.round(base * activity);
    const target =
      goalMode === 'cut' ? tdee - 400 : goalMode === 'bulk' ? tdee + 250 : tdee;
    const proteinG = Math.round(weightKg * (goalMode === 'cut' ? 2.1 : 1.8));
    const fatG = Math.round((target * 0.25) / 9);
    const carbG = Math.max(0, Math.round((target - proteinG * 4 - fatG * 9) / 4));
    return { tdee, target, proteinG, fatG, carbG };
  }, [sex, age, weightKg, heightCm, activity, goalMode]);

  return (
    <div className="space-y-10">
      {/* Header */}
      <div className="border-b border-[#E4E1DA] pb-5">
        <div className="font-mono-num text-[11px] font-semibold uppercase tracking-[0.14em] text-[#C83223]">
          No Ads · No Bro-Science · Evidence-Based Essentials
        </div>
        <h1 className="mt-1.5 font-display text-3xl font-bold tracking-tight text-[#141413] md:text-4xl">
          Training & Nutrition Foundations
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#5B5852]">
          Everything a beginner-to-intermediate lifter actually needs — progressive overload mechanics,
          RPE/RIR, realistic calories & protein, volume landmarks, and honest supplement science.
        </p>
      </div>

      {/* SECTION 1: Interactive Calculators (1RM/Plates + TDEE/Macros) */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* 1RM & Visual Plate Loader */}
        <section className="rounded-2xl border border-[#E4E1DA] bg-white p-6">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Calculator className="h-4 w-4 text-[#C83223]" />
              <h2 className="font-display text-xl font-bold text-[#141413]">
                1RM, Training Max & Plate Loader
              </h2>
            </div>
            <div className="inline-flex rounded-full border border-[#E4E1DA] bg-[#FAF9F6] p-0.5 text-[11px] font-semibold">
              {(['lb', 'kg'] as const).map((u) => (
                <button
                  key={u}
                  type="button"
                  onClick={() => {
                    if (u === unit) return;
                    setUnit(u);
                    setLiftWeight(u === 'kg' ? Math.round(liftWeight / 2.2046) : Math.round(liftWeight * 2.2046));
                  }}
                  className={`rounded-full px-2.5 py-1 uppercase transition ${
                    unit === u ? 'bg-[#141413] text-white' : 'text-[#5B5852]'
                  }`}
                >
                  {u}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-3">
            <label className="block">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[#8C887F]">
                Weight Lifted ({unit})
              </span>
              <input
                type="number"
                value={liftWeight}
                onChange={(e) => setLiftWeight(Number(e.target.value))}
                className="mt-1 w-full rounded-xl border border-[#E4E1DA] bg-[#FAF9F6] px-3 py-2 font-mono-num text-base font-semibold text-[#141413] focus:border-[#141413] focus:bg-white focus:outline-none"
              />
            </label>
            <label className="block">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[#8C887F]">
                Clean Reps
              </span>
              <input
                type="number"
                min={1}
                max={20}
                value={liftReps}
                onChange={(e) => setLiftReps(Number(e.target.value))}
                className="mt-1 w-full rounded-xl border border-[#E4E1DA] bg-[#FAF9F6] px-3 py-2 font-mono-num text-base font-semibold text-[#141413] focus:border-[#141413] focus:bg-white focus:outline-none"
              />
            </label>
          </div>

          <div className="mt-4 grid grid-cols-3 gap-3">
            <div className="rounded-xl bg-[#FCECE9] p-3">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-[#9E2216]">
                Est. 1RM
              </div>
              <div className="mt-1 font-display text-2xl font-bold tabular-nums text-[#9E2216]">
                {e1rm} {unit}
              </div>
            </div>
            <div className="rounded-xl bg-[#FAF9F6] p-3">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-[#8C887F]">
                90% TM (5/3/1)
              </div>
              <div className="mt-1 font-display text-2xl font-bold tabular-nums text-[#141413]">
                {trainingMax} {unit}
              </div>
            </div>
            <div className="rounded-xl bg-[#FAF9F6] p-3">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-[#8C887F]">
                85% (≈5–6 reps)
              </div>
              <div className="mt-1 font-display text-2xl font-bold tabular-nums text-[#141413]">
                {roundToPlate(e1rm * 0.85, unit)} {unit}
              </div>
            </div>
          </div>

          {/* Visual Barbell Sleeve Plate Loader */}
          <div className="mt-5 rounded-xl border border-[#E4E1DA] bg-[#FAF9F6] p-4">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-semibold uppercase tracking-wider text-[#8C887F]">
                Plates Per Side @ {roundToPlate(e1rm * 0.85, unit)} {unit} ({plateBreakdown.bar} {unit} bar)
              </span>
              <span className="font-mono-num text-[#141413]">
                {plateBreakdown.plates.length > 0
                  ? plateBreakdown.plates.join(' + ')
                  : 'Empty bar'}
              </span>
            </div>
            <div className="mt-4 flex h-20 items-center">
              {/* Bar shaft */}
              <div className="h-3 w-10 rounded-l bg-[#6F6B64]" />
              <div className="h-6 w-2 rounded-sm bg-[#141413]" />
              <div className="flex items-center gap-1 bg-transparent pl-1">
                {plateBreakdown.plates.map((p, idx) => {
                  const style = PLATE_COLORS[p] ?? { bg: '#4C4943', h: 36 };
                  return (
                    <div
                      key={`${p}-${idx}`}
                      className="flex w-5 items-center justify-center rounded-sm text-[9px] font-bold text-white shadow-sm"
                      style={{ backgroundColor: style.bg, height: `${style.h}px` }}
                      title={`${p} ${unit}`}
                    >
                      <span className="-rotate-90 font-mono-num">{p}</span>
                    </div>
                  );
                })}
              </div>
              <div className="h-2.5 flex-1 rounded-r bg-[#A5A096]" />
            </div>
          </div>

          {/* % Table */}
          <div className="mt-4 grid grid-cols-4 gap-2 text-center text-[11px]">
            {[95, 85, 75, 65].map((pct) => (
              <div key={pct} className="rounded-lg border border-[#EFEDE7] py-1.5">
                <div className="text-[#8C887F]">{pct}%</div>
                <div className="font-mono-num font-bold text-[#141413]">
                  {roundToPlate(e1rm * (pct / 100), unit)}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* TDEE & Macro Calculator */}
        <section className="rounded-2xl border border-[#E4E1DA] bg-white p-6">
          <div className="flex items-center gap-2">
            <Flame className="h-4 w-4 text-[#206A4B]" />
            <h2 className="font-display text-xl font-bold text-[#141413]">
              Straightforward TDEE & Macro Calculator
            </h2>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <label className="block">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-[#8C887F]">
                Sex
              </span>
              <select
                value={sex}
                onChange={(e) => setSex(e.target.value as 'male' | 'female')}
                className="mt-1 w-full rounded-xl border border-[#E4E1DA] bg-[#FAF9F6] px-2.5 py-2 text-xs font-semibold text-[#141413]"
              >
                <option value="male">Male</option>
                <option value="female">Female</option>
              </select>
            </label>
            <label className="block">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-[#8C887F]">
                Age
              </span>
              <input
                type="number"
                value={age}
                onChange={(e) => setAge(Number(e.target.value))}
                className="mt-1 w-full rounded-xl border border-[#E4E1DA] bg-[#FAF9F6] px-2.5 py-2 font-mono-num text-xs font-semibold text-[#141413]"
              />
            </label>
            <label className="block">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-[#8C887F]">
                Weight (kg)
              </span>
              <input
                type="number"
                value={weightKg}
                onChange={(e) => setWeightKg(Number(e.target.value))}
                className="mt-1 w-full rounded-xl border border-[#E4E1DA] bg-[#FAF9F6] px-2.5 py-2 font-mono-num text-xs font-semibold text-[#141413]"
              />
            </label>
            <label className="block">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-[#8C887F]">
                Height (cm)
              </span>
              <input
                type="number"
                value={heightCm}
                onChange={(e) => setHeightCm(Number(e.target.value))}
                className="mt-1 w-full rounded-xl border border-[#E4E1DA] bg-[#FAF9F6] px-2.5 py-2 font-mono-num text-xs font-semibold text-[#141413]"
              />
            </label>
          </div>

          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <label className="block">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-[#8C887F]">
                Activity Level
              </span>
              <select
                value={activity}
                onChange={(e) => setActivity(Number(e.target.value))}
                className="mt-1 w-full rounded-xl border border-[#E4E1DA] bg-[#FAF9F6] px-3 py-2 text-xs font-medium text-[#141413]"
              >
                <option value={1.375}>Light (1–3 gym days/wk)</option>
                <option value={1.55}>Moderate (3–5 gym days/wk)</option>
                <option value={1.725}>High (6 days + active job)</option>
              </select>
            </label>

            <div>
              <span className="text-[10px] font-semibold uppercase tracking-wider text-[#8C887F]">
                Goal
              </span>
              <div className="mt-1 grid grid-cols-3 gap-1 rounded-xl border border-[#E4E1DA] bg-[#FAF9F6] p-1 text-xs font-semibold">
                {([
                  ['cut', 'Cut (−400)'],
                  ['maintain', 'Maintain'],
                  ['bulk', 'Bulk (+250)'],
                ] as const).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setGoalMode(id)}
                    className={`rounded-lg py-1.5 text-[11px] transition ${
                      goalMode === id ? 'bg-[#141413] text-white' : 'text-[#5B5852]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-xl bg-[#E7F3ED] p-3">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-[#206A4B]">
                Daily Target
              </div>
              <div className="mt-1 font-display text-2xl font-bold tabular-nums text-[#206A4B]">
                {nutrition.target}
              </div>
              <div className="text-[10px] text-[#206A4B]/80">kcal · TDEE {nutrition.tdee}</div>
            </div>
            <div className="rounded-xl bg-[#FAF9F6] p-3">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-[#C83223]">
                Protein
              </div>
              <div className="mt-1 font-display text-2xl font-bold tabular-nums text-[#141413]">
                {nutrition.proteinG}g
              </div>
              <div className="text-[10px] text-[#8C887F]">
                {goalMode === 'cut' ? '2.1 g/kg' : '1.8 g/kg'}
              </div>
            </div>
            <div className="rounded-xl bg-[#FAF9F6] p-3">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-[#2C5F8A]">
                Carbs
              </div>
              <div className="mt-1 font-display text-2xl font-bold tabular-nums text-[#141413]">
                {nutrition.carbG}g
              </div>
              <div className="text-[10px] text-[#8C887F]">Training fuel</div>
            </div>
            <div className="rounded-xl bg-[#FAF9F6] p-3">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-[#B56A15]">
                Fats
              </div>
              <div className="mt-1 font-display text-2xl font-bold tabular-nums text-[#141413]">
                {nutrition.fatG}g
              </div>
              <div className="text-[10px] text-[#8C887F]">~25% calories</div>
            </div>
          </div>

          <p className="mt-4 text-xs leading-relaxed text-[#5B5852]">
            Equation: <strong className="text-[#141413]">Mifflin-St Jeor</strong> starting estimate.
            Track your morning scale weight averaged across 2 weeks — adjust ±150–200 kcal if the trend
            misses your goal (~0.5–1% BW/wk loss on a cut, ~0.25–0.5% BW/wk gain on a lean bulk).
          </p>
        </section>
      </div>

      {/* SECTION 2: Progressive Overload 4 Levers */}
      <section className="space-y-4">
        <div className="flex items-center gap-2">
          <TrendingUp className="h-4 w-4 text-[#C83223]" />
          <h2 className="font-display text-2xl font-bold text-[#141413]">
            How Progressive Overload Actually Works
          </h2>
        </div>
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {PROGRESSIVE_OVERLOAD_LEVERS.map((item) => (
            <div
              key={item.rank}
              className="rounded-2xl border border-[#E4E1DA] bg-white p-5"
            >
              <div className="font-mono-num text-xs font-semibold text-[#C83223]">{item.rank}</div>
              <h3 className="mt-1 font-display text-lg font-bold text-[#141413]">{item.title}</h3>
              <p className="mt-2 text-xs leading-relaxed text-[#5B5852]">{item.when}</p>
              <div className="mt-3 rounded-xl bg-[#FAF9F6] p-3 font-mono-num text-[11px] leading-relaxed text-[#141413]">
                {item.example}
              </div>
              <p className="mt-2.5 text-[11px] text-[#8C887F]">{item.note}</p>
            </div>
          ))}
        </div>
      </section>

      {/* SECTION 3: RPE/RIR + Volume Landmarks */}
      <div className="grid gap-6 lg:grid-cols-12">
        <section className="overflow-hidden rounded-2xl border border-[#E4E1DA] bg-white lg:col-span-5">
          <div className="border-b border-[#E4E1DA] px-5 py-4">
            <h2 className="font-display text-lg font-bold text-[#141413]">
              RPE / RIR Effort Scale
            </h2>
            <p className="text-xs text-[#5B5852]">
              Most muscle growth comes from working sets finished at 0–3 reps in reserve (RIR).
            </p>
          </div>
          <div className="divide-y divide-[#F0EEE8] text-xs">
            {RPE_TABLE.map((row) => (
              <div key={row.rpe} className="grid grid-cols-12 gap-2 px-5 py-3">
                <div className="col-span-3 font-mono-num">
                  <span className="font-bold text-[#141413]">RPE {row.rpe}</span>
                  <span className="block text-[10px] text-[#C83223]">{row.rir} RIR</span>
                </div>
                <div className="col-span-9 text-[#4C4943]">
                  <div className="font-medium text-[#141413]">{row.feel}</div>
                  <div className="mt-0.5 text-[11px] text-[#8C887F]">{row.use}</div>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="overflow-hidden rounded-2xl border border-[#E4E1DA] bg-white lg:col-span-7">
          <div className="border-b border-[#E4E1DA] px-5 py-4">
            <h2 className="font-display text-lg font-bold text-[#141413]">
              Weekly Hard-Set Volume Landmarks (Direct Sets)
            </h2>
            <p className="text-xs text-[#5B5852]">
              Practical hypertrophy guidelines: MEV (minimum effective) · MAV (adaptive sweet spot) · MRV (max recoverable).
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#EFEDE7] bg-[#FAF9F6] text-[10px] font-semibold uppercase tracking-wider text-[#8C887F]">
                  <th className="px-4 py-2.5">Muscle</th>
                  <th className="px-3 py-2.5">MEV</th>
                  <th className="px-3 py-2.5">MAV (Sweet Spot)</th>
                  <th className="px-3 py-2.5">MRV</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0EEE8]">
                {MUSCLES.slice(0, 12).map((m) => (
                  <tr key={m.id} className="hover:bg-[#FAF9F6]">
                    <td className="px-4 py-2 font-semibold text-[#141413]">{m.name}</td>
                    <td className="px-3 py-2 font-mono-num text-[#6B6760]">{m.mevSetsPerWeek}</td>
                    <td className="px-3 py-2 font-mono-num font-semibold text-[#206A4B]">
                      {m.mavSetsPerWeek} sets
                    </td>
                    <td className="px-3 py-2 font-mono-num text-[#C83223]">{m.mrvSetsPerWeek}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      {/* SECTION 4: Supplement Evidence Tiers + Myths */}
      <div className="grid gap-6 lg:grid-cols-12">
        <section className="space-y-4 lg:col-span-7">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-[#206A4B]" />
            <h2 className="font-display text-2xl font-bold text-[#141413]">
              Honest Supplement Evidence Tiers
            </h2>
          </div>
          {SUPPLEMENT_TIERS.map((group) => (
            <div key={group.tier} className="rounded-2xl border border-[#E4E1DA] bg-white p-4">
              <div
                className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                  group.color === 'verified'
                    ? 'bg-[#E7F3ED] text-[#206A4B]'
                    : group.color === 'synergist'
                      ? 'bg-[#E9F1F7] text-[#2C5F8A]'
                      : 'bg-[#FCECE9] text-[#9E2216]'
                }`}
              >
                {group.tier}
              </div>
              <div className="mt-3 divide-y divide-[#F0EEE8]">
                {group.items.map((it) => (
                  <div key={it.name} className="py-2.5 first:pt-0 last:pb-0">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <span className="font-display text-sm font-bold text-[#141413]">
                        {it.name}
                      </span>
                      <span className="font-mono-num text-[11px] text-[#8C887F]">{it.dose}</span>
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-[#5B5852]">{it.verdict}</p>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </section>

        <section className="space-y-4 lg:col-span-5">
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 text-[#C83223]" />
            <h2 className="font-display text-2xl font-bold text-[#141413]">
              Bro-Science Myths, Debunked
            </h2>
          </div>
          <div className="space-y-3">
            {BEGINNER_MYTHS.map((m, i) => (
              <div key={i} className="rounded-2xl border border-[#E4E1DA] bg-white p-4">
                <div className="text-xs font-bold text-[#9E2216]">{m.myth}</div>
                <p className="mt-1.5 text-xs leading-relaxed text-[#4C4943]">{m.fact}</p>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
