import { Fragment, useMemo, useState } from 'react';
import {
  Search,
  Download,
  ExternalLink,
  ChevronDown,
  ChevronUp,
  ArrowUpDown,
  Smartphone,
  X,
} from 'lucide-react';
import { SHEETS_DATABASE } from '../data/sheets';
import type { SheetProgramRow } from '../types';
import { downloadSheetRowCsv } from '../utils/exportCsv';

type SortKey = 'name' | 'daysPerWeek' | 'level' | 'goal' | 'split';

const LEVEL_RANK: Record<string, number> = {
  Novice: 1,
  Beginner: 2,
  Intermediate: 3,
  Advanced: 4,
};

export function SheetsDatabaseView() {
  const [query, setQuery] = useState('');
  const [daysFilter, setDaysFilter] = useState<string>('all');
  const [goalFilter, setGoalFilter] = useState<string>('all');
  const [levelFilter, setLevelFilter] = useState<string>('all');
  const [splitFilter, setSplitFilter] = useState<string>('all');
  const [equipFilter, setEquipFilter] = useState<string>('all');
  const [sortKey, setSortKey] = useState<SortKey>('daysPerWeek');
  const [sortAsc, setSortAsc] = useState(true);
  const [expandedId, setExpandedId] = useState<string | null>('reddit-ppl');

  const splitOptions = useMemo(() => {
    return Array.from(new Set(SHEETS_DATABASE.map((r) => r.split)));
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = SHEETS_DATABASE.filter((r) => {
      if (daysFilter !== 'all' && r.daysPerWeek !== Number(daysFilter)) return false;
      if (goalFilter !== 'all' && r.goal !== goalFilter) return false;
      if (levelFilter !== 'all' && r.level !== levelFilter) return false;
      if (splitFilter !== 'all' && r.split !== splitFilter) return false;
      if (equipFilter !== 'all' && r.equipment !== equipFilter) return false;
      if (q) {
        const hay = `${r.name} ${r.creator} ${r.split} ${r.goal} ${r.level} ${r.notes} ${r.progression}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    list.sort((a: SheetProgramRow, b: SheetProgramRow) => {
      let cmp = 0;
      if (sortKey === 'daysPerWeek') cmp = a.daysPerWeek - b.daysPerWeek;
      else if (sortKey === 'level') cmp = LEVEL_RANK[a.level] - LEVEL_RANK[b.level];
      else cmp = String(a[sortKey]).localeCompare(String(b[sortKey]));
      return sortAsc ? cmp : -cmp;
    });
    return list;
  }, [query, daysFilter, goalFilter, levelFilter, splitFilter, equipFilter, sortKey, sortAsc]);

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) setSortAsc((v) => !v);
    else {
      setSortKey(key);
      setSortAsc(true);
    }
  };

  const hasFilters =
    query ||
    daysFilter !== 'all' ||
    goalFilter !== 'all' ||
    levelFilter !== 'all' ||
    splitFilter !== 'all' ||
    equipFilter !== 'all';

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 border-b border-[#E4E1DA] pb-5 md:flex-row md:items-end">
        <div>
          <div className="font-mono-num text-[11px] font-semibold uppercase tracking-[0.14em] text-[#206A4B]">
            Searchable Spreadsheet Catalog · Zero Ads · Ready for Google Sheets
          </div>
          <h1 className="mt-1.5 font-display text-3xl font-bold tracking-tight text-[#141413] md:text-4xl">
            Free Google Sheets Programs
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#5B5852]">
            Filter {SHEETS_DATABASE.length} proven routines — PPL, Upper/Lower, 5/3/1, PHUL, PHAT,
            GZCL, nSuns, Candito, Bodyweight & Dumbbell-Only — by schedule, goal, and experience.
            Download any template as a clean CSV (in Google Sheets:{' '}
            <span className="font-mono-num text-[#141413]">File → Import → Upload</span>).
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <div className="rounded-xl border border-[#E4E1DA] bg-white px-3.5 py-2 text-center">
            <div className="font-display text-lg font-bold leading-none tabular-nums text-[#141413]">
              {SHEETS_DATABASE.length}
            </div>
            <div className="mt-1 text-[10px] font-medium uppercase tracking-wider text-[#8C887F]">
              Programs
            </div>
          </div>
          <div className="rounded-xl border border-[#E4E1DA] bg-white px-3.5 py-2 text-center">
            <div className="font-display text-lg font-bold leading-none tabular-nums text-[#206A4B]">
              CSV
            </div>
            <div className="mt-1 text-[10px] font-medium uppercase tracking-wider text-[#8C887F]">
              1-Click Sheet
            </div>
          </div>
        </div>
      </div>

      {/* Days/Week Quick Pills */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="mr-1 text-[11px] font-semibold uppercase tracking-wider text-[#8C887F]">
          Days / Week:
        </span>
        {['all', '2', '3', '4', '5', '6'].map((d) => {
          const active = daysFilter === d;
          return (
            <button
              key={d}
              type="button"
              onClick={() => setDaysFilter(d)}
              className={`rounded-full border px-3 py-1 text-xs font-semibold transition ${
                active
                  ? 'border-[#141413] bg-[#141413] text-white'
                  : 'border-[#E4E1DA] bg-white text-[#5B5852] hover:border-[#141413]'
              }`}
            >
              {d === 'all' ? 'Any' : `${d} days`}
            </button>
          );
        })}
      </div>

      {/* Filter Bar */}
      <div className="grid gap-3 rounded-2xl border border-[#E4E1DA] bg-white p-4 md:grid-cols-12">
        <div className="relative md:col-span-4">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8C887F]" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search PPL, 5/3/1, PHUL, nSuns, dumbbell..."
            className="w-full rounded-xl border border-[#E4E1DA] bg-[#FAF9F6] py-2 pl-9 pr-3 text-sm text-[#141413] placeholder:text-[#8C887F] focus:border-[#141413] focus:bg-white focus:outline-none"
          />
        </div>

        <select
          value={goalFilter}
          onChange={(e) => setGoalFilter(e.target.value)}
          className="rounded-xl border border-[#E4E1DA] bg-[#FAF9F6] px-3 py-2 text-xs font-medium text-[#141413] focus:border-[#141413] focus:outline-none md:col-span-2"
        >
          <option value="all">All Goals</option>
          <option value="Beginner Foundation">Beginner Foundation</option>
          <option value="Strength">Strength</option>
          <option value="Hypertrophy">Hypertrophy</option>
          <option value="Powerbuilding">Powerbuilding</option>
        </select>

        <select
          value={levelFilter}
          onChange={(e) => setLevelFilter(e.target.value)}
          className="rounded-xl border border-[#E4E1DA] bg-[#FAF9F6] px-3 py-2 text-xs font-medium text-[#141413] focus:border-[#141413] focus:outline-none md:col-span-2"
        >
          <option value="all">All Levels</option>
          <option value="Novice">Novice</option>
          <option value="Beginner">Beginner</option>
          <option value="Intermediate">Intermediate</option>
          <option value="Advanced">Advanced</option>
        </select>

        <select
          value={splitFilter}
          onChange={(e) => setSplitFilter(e.target.value)}
          className="rounded-xl border border-[#E4E1DA] bg-[#FAF9F6] px-3 py-2 text-xs font-medium text-[#141413] focus:border-[#141413] focus:outline-none md:col-span-2"
        >
          <option value="all">All Splits</option>
          {splitOptions.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>

        <select
          value={equipFilter}
          onChange={(e) => setEquipFilter(e.target.value)}
          className="rounded-xl border border-[#E4E1DA] bg-[#FAF9F6] px-3 py-2 text-xs font-medium text-[#141413] focus:border-[#141413] focus:outline-none md:col-span-2"
        >
          <option value="all">All Gear</option>
          <option value="Full Gym">Full Gym</option>
          <option value="Barbell Home">Barbell Home</option>
          <option value="Dumbbells Only">Dumbbells Only</option>
          <option value="Bodyweight">Bodyweight</option>
        </select>
      </div>

      {/* Count & reset */}
      <div className="flex items-center justify-between text-xs">
        <span className="font-mono-num font-semibold text-[#141413]">
          {filtered.length} of {SHEETS_DATABASE.length} routines matching
        </span>
        {hasFilters && (
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setDaysFilter('all');
              setGoalFilter('all');
              setLevelFilter('all');
              setSplitFilter('all');
              setEquipFilter('all');
            }}
            className="inline-flex items-center gap-1 font-semibold text-[#C83223] hover:underline"
          >
            <X className="h-3.5 w-3.5" />
            Clear filters
          </button>
        )}
      </div>

      {/* Database Table */}
      <div className="overflow-hidden rounded-2xl border border-[#E4E1DA] bg-white">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[920px] border-collapse text-left">
            <thead>
              <tr className="border-b border-[#E4E1DA] bg-[#FAF9F6] text-[10px] font-semibold uppercase tracking-wider text-[#8C887F]">
                <th className="px-4 py-3">
                  <button
                    type="button"
                    onClick={() => toggleSort('name')}
                    className="inline-flex items-center gap-1 hover:text-[#141413]"
                  >
                    Program <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
                <th className="px-3 py-3">
                  <button
                    type="button"
                    onClick={() => toggleSort('split')}
                    className="inline-flex items-center gap-1 hover:text-[#141413]"
                  >
                    Split <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
                <th className="px-3 py-3">
                  <button
                    type="button"
                    onClick={() => toggleSort('daysPerWeek')}
                    className="inline-flex items-center gap-1 hover:text-[#141413]"
                  >
                    Days <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
                <th className="px-3 py-3">
                  <button
                    type="button"
                    onClick={() => toggleSort('goal')}
                    className="inline-flex items-center gap-1 hover:text-[#141413]"
                  >
                    Goal <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
                <th className="px-3 py-3">
                  <button
                    type="button"
                    onClick={() => toggleSort('level')}
                    className="inline-flex items-center gap-1 hover:text-[#141413]"
                  >
                    Level <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
                <th className="px-3 py-3">Gear</th>
                <th className="px-4 py-3 text-right">Sheet / Source</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F0EEE8] text-xs">
              {filtered.map((row) => {
                const open = expandedId === row.id;
                return (
                  <Fragment key={row.id}>
                    <tr
                      className={`cursor-pointer transition ${
                        open ? 'bg-[#FAF9F6]' : 'hover:bg-[#FAF9F6]'
                      }`}
                      onClick={() => setExpandedId(open ? null : row.id)}
                    >
                      <td className="px-4 py-3.5">
                        <div className="flex items-start gap-2">
                          <span className="mt-0.5 text-[#8C887F]">
                            {open ? (
                              <ChevronUp className="h-3.5 w-3.5" />
                            ) : (
                              <ChevronDown className="h-3.5 w-3.5" />
                            )}
                          </span>
                          <div>
                            <div className="font-display text-sm font-bold text-[#141413]">
                              {row.name}
                            </div>
                            <div className="mt-0.5 text-[11px] text-[#6B6760]">
                              {row.creator} · {row.durationWeeks} · {row.sessionMinutes}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-3 py-3.5">
                        <span className="rounded-md bg-[#F6F5F1] px-2 py-0.5 font-mono-num text-[11px] font-medium text-[#141413]">
                          {row.split}
                        </span>
                      </td>
                      <td className="px-3 py-3.5 font-mono-num font-bold text-[#141413]">
                        {row.daysPerWeek}d/wk
                      </td>
                      <td className="px-3 py-3.5">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${
                            row.goal === 'Strength'
                              ? 'bg-[#E9F1F7] text-[#2C5F8A]'
                              : row.goal === 'Hypertrophy'
                                ? 'bg-[#FCECE9] text-[#9E2216]'
                                : row.goal === 'Powerbuilding'
                                  ? 'bg-[#FBF2E6] text-[#8C500E]'
                                  : 'bg-[#E7F3ED] text-[#206A4B]'
                          }`}
                        >
                          {row.goal}
                        </span>
                      </td>
                      <td className="px-3 py-3.5 font-medium text-[#4C4943]">{row.level}</td>
                      <td className="px-3 py-3.5 text-[11px] text-[#6B6760]">{row.equipment}</td>
                      <td
                        className="px-4 py-3.5 text-right"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => downloadSheetRowCsv(row)}
                            className="inline-flex items-center gap-1 rounded-full bg-[#141413] px-2.5 py-1 text-[11px] font-semibold text-white transition hover:bg-[#206A4B]"
                            title="Download Google Sheets CSV template"
                          >
                            <Download className="h-3 w-3" />
                            CSV
                          </button>
                          <a
                            href={row.sourceUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-[#E4E1DA] bg-white text-[#5B5852] transition hover:border-[#141413] hover:text-[#141413]"
                            title={`Open official reference (${row.sourceDomain})`}
                            aria-label={`Open ${row.sourceDomain}`}
                          >
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        </div>
                      </td>
                    </tr>
                    {open && (
                      <tr className="bg-[#FAF9F6]">
                        <td colSpan={7} className="px-6 py-4">
                          <div className="grid gap-4 md:grid-cols-12">
                            <div className="space-y-2 md:col-span-5">
                              <div className="text-[10px] font-semibold uppercase tracking-wider text-[#8C887F]">
                                Overview & Progression
                              </div>
                              <p className="text-xs leading-relaxed text-[#4C4943]">{row.notes}</p>
                              <div className="text-xs text-[#141413]">
                                <strong className="font-semibold">Progression:</strong>{' '}
                                <span className="text-[#4C4943]">{row.progression}</span>
                              </div>
                              {row.hasAppVersion && (
                                <div className="inline-flex items-center gap-1.5 rounded-full bg-[#E7F3ED] px-2.5 py-1 text-[10px] font-semibold text-[#206A4B]">
                                  <Smartphone className="h-3 w-3" />
                                  Also free on app: {row.appNote}
                                </div>
                              )}
                            </div>
                            <div className="md:col-span-7">
                              <div className="text-[10px] font-semibold uppercase tracking-wider text-[#8C887F]">
                                Sample Split Structure
                              </div>
                              <div className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                                {row.sampleDays.map((sd) => (
                                  <div
                                    key={sd.label}
                                    className="rounded-xl border border-[#E4E1DA] bg-white p-3"
                                  >
                                    <div className="font-display text-xs font-bold text-[#141413]">
                                      {sd.label}
                                    </div>
                                    <ul className="mt-1.5 space-y-1 text-[11px] text-[#5B5852]">
                                      {sd.exercises.map((e, idx) => (
                                        <li key={idx}>· {e}</li>
                                      ))}
                                    </ul>
                                  </div>
                                ))}
                              </div>
                            </div>
                          </div>
                        </td>
                      </tr>
                    )}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
        {filtered.length === 0 && (
          <div className="p-10 text-center text-sm text-[#5B5852]">
            No spreadsheet programs match your filters.
          </div>
        )}
      </div>
    </div>
  );
}
