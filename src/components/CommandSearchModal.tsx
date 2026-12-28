import { useEffect, useMemo, useRef, useState } from 'react';
import { Search, X, Dumbbell, BookOpen, FileSpreadsheet, Crosshair, SlidersHorizontal, Sparkles } from 'lucide-react';
import { EXERCISES } from '../data/exercises';
import { MUSCLES } from '../data/muscles';
import { COACH_PROGRAMS } from '../data/programs';
import { SHEETS_DATABASE } from '../data/sheets';
import type { Exercise, MuscleId, NavTab } from '../types';

interface CommandSearchModalProps {
  open: boolean;
  onClose: () => void;
  onPickExercise: (ex: Exercise) => void;
  onPickMuscle: (id: MuscleId) => void;
  onNavigateTab: (tab: NavTab) => void;
}

export function CommandSearchModal({
  open,
  onClose,
  onPickExercise,
  onPickMuscle,
  onNavigateTab,
}: CommandSearchModalProps) {
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const q = query.trim().toLowerCase();

  const matches = useMemo(() => {
    const muscles = MUSCLES.filter(
      (m) => !q || m.name.toLowerCase().includes(q) || m.scientificName.toLowerCase().includes(q),
    ).slice(0, q ? 5 : 4);
    const exercises = EXERCISES.filter(
      (ex) =>
        !q ||
        ex.name.toLowerCase().includes(q) ||
        ex.equipment.toLowerCase().includes(q) ||
        ex.muscleGroup.toLowerCase().includes(q) ||
        ex.jointActions.toLowerCase().includes(q),
    ).slice(0, q ? 8 : 5);
    const programs = COACH_PROGRAMS.filter(
      (p) => !q || p.name.toLowerCase().includes(q) || p.coach.toLowerCase().includes(q),
    ).slice(0, 4);
    const sheets = SHEETS_DATABASE.filter(
      (s) =>
        !q ||
        s.name.toLowerCase().includes(q) ||
        s.split.toLowerCase().includes(q) ||
        s.creator.toLowerCase().includes(q),
    ).slice(0, 4);
    return { muscles, exercises, programs, sheets };
  }, [q]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-[#141413]/45 p-4 pt-20 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl overflow-hidden rounded-2xl border border-[#DFDBD2] bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 border-b border-[#E4E1DA] px-4 py-3.5">
          <Search className="h-4 w-4 text-[#8C887F]" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search muscles, exercises, coaches, PPL, 5/3/1, GZCLP..."
            className="w-full bg-transparent text-sm text-[#141413] placeholder:text-[#8C887F] focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1 text-[#8C887F] hover:bg-[#F6F5F1] hover:text-[#141413]"
            aria-label="Close search"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-[420px] overflow-y-auto p-2">
          {(!q || 'custom plan builder hiit fat loss bulking home workout split'.includes(q) || q.includes('plan') || q.includes('build') || q.includes('hiit') || q.includes('fat') || q.includes('bulk')) && (
            <div className="mb-2">
              <div className="px-3 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-[#8C887F]">
                Custom Workout Architect
              </div>
              <button
                type="button"
                onClick={() => {
                  onNavigateTab('ai');
                  onClose();
                }}
                className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left transition hover:bg-[#FCECE9]"
              >
                <Sparkles className="h-3.5 w-3.5 text-[#C83223]" />
                <div>
                  <div className="text-xs font-semibold text-[#141413]">
                    AI Studio (Puter.js + BYOK)
                  </div>
                  <div className="text-[11px] text-[#8C887F]">
                    Photo fat-% &amp; ₹100/exclusive diet · Gym photo scanner · Plan mutator · Voice · Pose checker
                  </div>
                </div>
              </button>
              <button
                type="button"
                onClick={() => {
                  onNavigateTab('builder');
                  onClose();
                }}
                className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left transition hover:bg-[#FCECE9]"
              >
                <SlidersHorizontal className="h-3.5 w-3.5 text-[#C83223]" />
                <div>
                  <div className="text-xs font-semibold text-[#141413]">
                    Open Custom Plan Builder
                  </div>
                  <div className="text-[11px] text-[#8C887F]">
                    Home or gym equipment · Fat loss, HIIT, bulking, strength, recomp & blank canvas
                  </div>
                </div>
              </button>
            </div>
          )}

          {matches.muscles.length > 0 && (
            <div className="mb-2">
              <div className="px-3 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-[#8C887F]">
                Muscles (3D Body Map)
              </div>
              {matches.muscles.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    onPickMuscle(m.id);
                    onClose();
                  }}
                  className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left transition hover:bg-[#FCECE9]"
                >
                  <Crosshair className="h-3.5 w-3.5 text-[#C83223]" />
                  <div>
                    <div className="text-xs font-semibold text-[#141413]">{m.name}</div>
                    <div className="text-[11px] text-[#8C887F]">{m.scientificName}</div>
                  </div>
                </button>
              ))}
            </div>
          )}

          {matches.exercises.length > 0 && (
            <div className="mb-2">
              <div className="px-3 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-[#8C887F]">
                Exercises & GIF Demos
              </div>
              {matches.exercises.map((ex) => (
                <button
                  key={ex.id}
                  type="button"
                  onClick={() => {
                    onPickExercise(ex);
                    onClose();
                  }}
                  className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-left transition hover:bg-[#F6F5F1]"
                >
                  <span className="flex items-center gap-3">
                    <Dumbbell className="h-3.5 w-3.5 text-[#5B5852]" />
                    <span>
                      <span className="block text-xs font-semibold text-[#141413]">{ex.name}</span>
                      <span className="block text-[11px] capitalize text-[#8C887F]">
                        {ex.equipment} · {ex.mechanics}
                      </span>
                    </span>
                  </span>
                  <span className="font-mono-num text-[10px] text-[#8C887F]">{ex.recommendedReps}</span>
                </button>
              ))}
            </div>
          )}

          {matches.programs.length > 0 && (
            <div className="mb-2">
              <div className="px-3 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-[#8C887F]">
                Vetted Coach Programs
              </div>
              {matches.programs.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    onNavigateTab('programs');
                    onClose();
                  }}
                  className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left transition hover:bg-[#F6F5F1]"
                >
                  <BookOpen className="h-3.5 w-3.5 text-[#2C5F8A]" />
                  <div>
                    <div className="text-xs font-semibold text-[#141413]">{p.name}</div>
                    <div className="text-[11px] text-[#8C887F]">
                      {p.coach} · {p.daysPerWeek} days/wk
                    </div>
                  </div>
                </button>
              ))}
            </div>
          )}

          {matches.sheets.length > 0 && (
            <div>
              <div className="px-3 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-[#8C887F]">
                Google Sheets Database
              </div>
              {matches.sheets.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => {
                    onNavigateTab('sheets');
                    onClose();
                  }}
                  className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left transition hover:bg-[#F6F5F1]"
                >
                  <FileSpreadsheet className="h-3.5 w-3.5 text-[#206A4B]" />
                  <div>
                    <div className="text-xs font-semibold text-[#141413]">{s.name}</div>
                    <div className="text-[11px] text-[#8C887F]">
                      {s.split} · {s.daysPerWeek} days/wk · {s.level}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
