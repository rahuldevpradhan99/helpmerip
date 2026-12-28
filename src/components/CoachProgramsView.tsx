import { useEffect, useMemo, useState } from 'react';
import {
  Download,
  ExternalLink,
  Smartphone,
  Clock,
  CheckCircle2,
  Play,
  RotateCcw,
} from 'lucide-react';
import type { Exercise, MuscleId } from '../types';
import { COACH_PROGRAMS } from '../data/programs';
import { EXERCISE_MAP } from '../data/exercises';
import { downloadCoachProgramCsv } from '../utils/exportCsv';
import { BodyMap3D } from './BodyMap3D';

interface CoachProgramsViewProps {
  onOpenExercise: (ex: Exercise) => void;
}

interface LogEntry {
  weight: string;
  reps: string;
  done: boolean;
}

const STORAGE_KEY = 'helpmerip_program_logs_v1';

export function CoachProgramsView({ onOpenExercise }: CoachProgramsViewProps) {
  const [selectedProgramId, setSelectedProgramId] = useState(COACH_PROGRAMS[0].id);
  const [selectedDayIdx, setSelectedDayIdx] = useState(0);
  const [logs, setLogs] = useState<Record<string, LogEntry>>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(logs));
    } catch {
      // Ignore private browsing quota errors
    }
  }, [logs]);

  const program = COACH_PROGRAMS.find((p) => p.id === selectedProgramId) ?? COACH_PROGRAMS[0];
  const day = program.days[selectedDayIdx] ?? program.days[0];

  // Live 3D body heatmap computed from the selected training day
  const dayMuscles = useMemo(() => {
    const primary = new Set<MuscleId>();
    const synergist = new Set<MuscleId>();
    for (const entry of day.exercises) {
      const ex = EXERCISE_MAP[entry.exerciseId];
      if (!ex) continue;
      ex.primaryMuscles.forEach((m) => primary.add(m));
      ex.synergistMuscles.forEach((m) => {
        if (!primary.has(m)) synergist.add(m);
      });
    }
    return {
      primary: Array.from(primary),
      synergist: Array.from(synergist),
    };
  }, [day]);

  const updateLog = (key: string, patch: Partial<LogEntry>) => {
    setLogs((prev) => {
      const cur = prev[key] ?? { weight: '', reps: '', done: false };
      return { ...prev, [key]: { ...cur, ...patch } };
    });
  };

  const completedCount = day.exercises.filter((_, i) => {
    const key = `${program.id}:${selectedDayIdx}:${i}`;
    return logs[key]?.done;
  }).length;

  const clearDayLogs = () => {
    setLogs((prev) => {
      const next = { ...prev };
      day.exercises.forEach((_, i) => {
        delete next[`${program.id}:${selectedDayIdx}:${i}`];
      });
      return next;
    });
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="border-b border-[#E4E1DA] pb-5">
        <div className="font-mono-num text-[11px] font-semibold uppercase tracking-[0.14em] text-[#206A4B]">
          Free Structured Training · Web + Mobile App Companions
        </div>
        <h1 className="mt-1.5 font-display text-3xl font-bold tracking-tight text-[#141413] md:text-4xl">
          Vetted Coach Programs
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#5B5852]">
          Zero paywalls, zero mystery routines. Proven strength and hypertrophy templates created by
          respected coaches — with live 3D day-by-day muscle heatmaps, instant GIF cues, CSV export
          for Google Sheets, and built-in progress logging saved locally on your device.
        </p>
      </div>

      {/* Program Picker Grid */}
      <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
        {COACH_PROGRAMS.map((p) => {
          const active = p.id === program.id;
          return (
            <button
              key={p.id}
              type="button"
              onClick={() => {
                setSelectedProgramId(p.id);
                setSelectedDayIdx(0);
              }}
              className={`flex flex-col rounded-2xl border p-4 text-left transition ${
                active
                  ? 'border-[#141413] bg-[#141413] text-white shadow-md'
                  : 'border-[#E4E1DA] bg-white text-[#141413] hover:border-[#C83223]'
              }`}
            >
              <div className="flex items-center justify-between gap-2 text-[10px] font-semibold uppercase tracking-wider">
                <span className={active ? 'text-[#FCA79E]' : 'text-[#C83223]'}>{p.goal}</span>
                <span className={active ? 'text-[#CFCBC1]' : 'text-[#8C887F]'}>
                  {p.daysPerWeek}d/wk · {p.level}
                </span>
              </div>
              <div className="mt-1.5 font-display text-lg font-bold leading-snug">{p.name}</div>
              <div className={`mt-1 text-xs ${active ? 'text-[#CFCBC1]' : 'text-[#5B5852]'}`}>
                By {p.coach}
              </div>
              <div
                className={`mt-3 inline-flex w-fit items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[10px] font-medium ${
                  active ? 'bg-white/12 text-white' : 'bg-[#E7F3ED] text-[#206A4B]'
                }`}
              >
                <Smartphone className="h-3 w-3" />
                Web + App Free
              </div>
            </button>
          );
        })}
      </div>

      {/* Selected Program Workbench */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left: Program Details + Day Selector + Interactive Tracker */}
        <div className="space-y-5 lg:col-span-8">
          <div className="rounded-2xl border border-[#E4E1DA] bg-white p-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-[#8C887F]">
                  <span className="rounded-full bg-[#FCECE9] px-2.5 py-0.5 text-[#9E2216]">
                    {program.goal}
                  </span>
                  <span>{program.level}</span>
                  <span>·</span>
                  <span>{program.daysPerWeek} days / week</span>
                  <span>·</span>
                  <span>{program.durationWeeks} wk block</span>
                </div>
                <h2 className="mt-2 font-display text-2xl font-bold tracking-tight text-[#141413]">
                  {program.name}
                </h2>
                <p className="mt-0.5 text-xs font-medium text-[#5B5852]">
                  {program.coach} — {program.coachCredential}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => downloadCoachProgramCsv(program)}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#141413] px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-[#C83223]"
                >
                  <Download className="h-3.5 w-3.5" />
                  Export Sheets CSV
                </button>
                <a
                  href={program.sourceUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#E4E1DA] bg-[#FAF9F6] px-3.5 py-2 text-xs font-semibold text-[#141413] transition hover:border-[#141413]"
                >
                  Official Source
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </div>
            </div>

            <p className="mt-4 text-sm leading-relaxed text-[#4C4943]">{program.summary}</p>

            <div className="mt-4 grid gap-3 border-t border-[#EFEDE7] pt-4 sm:grid-cols-2">
              <div className="rounded-xl bg-[#FAF9F6] p-3.5">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-[#206A4B]">
                  Progression Rule
                </div>
                <p className="mt-1 text-xs leading-relaxed text-[#4C4943]">
                  {program.progressionRule}
                </p>
              </div>
              <div className="rounded-xl bg-[#FAF9F6] p-3.5">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-[#C83223]">
                  Stall / Failure Protocol
                </div>
                <p className="mt-1 text-xs leading-relaxed text-[#4C4943]">
                  {program.failureProtocol}
                </p>
              </div>
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-[#5B5852]">
              <Smartphone className="h-3.5 w-3.5 text-[#206A4B]" />
              <strong className="font-semibold text-[#141413]">Availability:</strong>
              <span>{program.appAvailability}</span>
            </div>
          </div>

          {/* Day Tabs + Interactive Workout Log */}
          <div className="overflow-hidden rounded-2xl border border-[#E4E1DA] bg-white">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E4E1DA] bg-[#FAF9F6] px-4 py-3">
              <div className="flex flex-wrap items-center gap-1.5">
                {program.days.map((d, idx) => (
                  <button
                    key={d.dayLabel}
                    type="button"
                    onClick={() => setSelectedDayIdx(idx)}
                    className={`rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                      selectedDayIdx === idx
                        ? 'bg-[#C83223] text-white'
                        : 'bg-white text-[#5B5852] ring-1 ring-[#E4E1DA] hover:text-[#141413]'
                    }`}
                  >
                    {d.dayLabel}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-3 text-xs text-[#5B5852]">
                <span className="inline-flex items-center gap-1 font-mono-num">
                  <Clock className="h-3.5 w-3.5" />~{day.estimatedMinutes} min
                </span>
                <span className="inline-flex items-center gap-1 font-mono-num font-semibold text-[#206A4B]">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  {completedCount}/{day.exercises.length}
                </span>
                {completedCount > 0 && (
                  <button
                    type="button"
                    onClick={clearDayLogs}
                    className="inline-flex items-center gap-1 text-[11px] text-[#8C887F] hover:text-[#C83223]"
                    title="Reset day checklist"
                  >
                    <RotateCcw className="h-3 w-3" />
                  </button>
                )}
              </div>
            </div>

            <div className="border-b border-[#EFEDE7] px-5 py-3">
              <div className="font-display text-base font-bold text-[#141413]">
                {day.dayLabel} — {day.focus}
              </div>
              <div className="text-[11px] text-[#8C887F]">
                Click any exercise to open its live GIF demo & swaps. Logs persist locally in your browser.
              </div>
            </div>

            <div className="divide-y divide-[#F0EEE8]">
              {day.exercises.map((entry, idx) => {
                const ex = EXERCISE_MAP[entry.exerciseId];
                const key = `${program.id}:${selectedDayIdx}:${idx}`;
                const log = logs[key] ?? { weight: '', reps: '', done: false };
                if (!ex) return null;

                return (
                  <div
                    key={key}
                    className={`flex flex-col gap-3 px-5 py-3.5 transition sm:flex-row sm:items-center sm:justify-between ${
                      log.done ? 'bg-[#F3F9F6]' : 'hover:bg-[#FAF9F6]'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <input
                        type="checkbox"
                        checked={log.done}
                        onChange={(e) => updateLog(key, { done: e.target.checked })}
                        className="mt-1 h-4 w-4 cursor-pointer rounded accent-[#206A4B]"
                        aria-label={`Mark ${ex.name} done`}
                      />
                      <div>
                        <button
                          type="button"
                          onClick={() => onOpenExercise(ex)}
                          className="group inline-flex items-center gap-1.5 text-left font-display text-sm font-bold text-[#141413] hover:text-[#C83223]"
                        >
                          <span className={log.done ? 'line-through opacity-70' : ''}>{ex.name}</span>
                          <Play className="h-3 w-3 text-[#C83223] opacity-70 group-hover:opacity-100" />
                        </button>
                        <div className="mt-0.5 flex flex-wrap items-center gap-2 font-mono-num text-[11px] text-[#5B5852]">
                          <span className="font-semibold text-[#141413]">
                            {entry.sets} × {entry.reps}
                          </span>
                          {entry.intensity && (
                            <span className="rounded bg-[#F6F5F1] px-1.5 py-0.5 text-[10px] font-medium">
                              {entry.intensity}
                            </span>
                          )}
                          <span>Rest {entry.rest}</span>
                        </div>
                        {entry.notes && (
                          <div className="mt-1 text-[11px] text-[#8C887F]">{entry.notes}</div>
                        )}
                      </div>
                    </div>

                    {/* Quick Set Log Inputs */}
                    <div className="flex items-center gap-2 pl-7 sm:pl-0">
                      <input
                        type="text"
                        inputMode="decimal"
                        placeholder="Load"
                        value={log.weight}
                        onChange={(e) => updateLog(key, { weight: e.target.value })}
                        className="w-20 rounded-lg border border-[#E4E1DA] bg-white px-2.5 py-1.5 text-center font-mono-num text-xs text-[#141413] placeholder:text-[#A8A39A] focus:border-[#141413] focus:outline-none"
                      />
                      <input
                        type="text"
                        inputMode="numeric"
                        placeholder="Reps"
                        value={log.reps}
                        onChange={(e) => updateLog(key, { reps: e.target.value })}
                        className="w-16 rounded-lg border border-[#E4E1DA] bg-white px-2.5 py-1.5 text-center font-mono-num text-xs text-[#141413] placeholder:text-[#A8A39A] focus:border-[#141413] focus:outline-none"
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right: Live 3D Day Muscle Heatmap */}
        <div className="space-y-4 lg:sticky lg:top-20 lg:col-span-4 lg:self-start">
          <div className="rounded-2xl border border-[#E4E1DA] bg-white p-4">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-[#8C887F]">
              Live 3D Muscle Heatmap
            </div>
            <div className="mt-0.5 font-display text-lg font-bold text-[#141413]">
              {day.dayLabel} Coverage
            </div>
            <div className="mt-3">
              <BodyMap3D
                key={`${program.id}-${selectedDayIdx}`}
                primaryMuscles={dayMuscles.primary}
                synergistMuscles={dayMuscles.synergist}
                compact
                defaultView={
                  day.focus.toLowerCase().includes('pull') || day.focus.toLowerCase().includes('back')
                    ? 'back'
                    : 'front'
                }
              />
            </div>
            <div className="mt-3 flex flex-wrap gap-1.5 text-[10px]">
              <span className="rounded-full bg-[#FCECE9] px-2.5 py-1 font-semibold text-[#9E2216]">
                {dayMuscles.primary.length} Primary groups
              </span>
              <span className="rounded-full bg-[#E9F1F7] px-2.5 py-1 font-medium text-[#2C5F8A]">
                {dayMuscles.synergist.length} Synergists
              </span>
            </div>
          </div>

          <div className="rounded-2xl border border-[#E4E1DA] bg-[#FAF9F6] p-4 text-xs leading-relaxed text-[#5B5852]">
            <strong className="font-semibold text-[#141413]">Best for:</strong> {program.bestFor}
          </div>
        </div>
      </div>
    </div>
  );
}
