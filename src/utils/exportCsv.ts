import type { CoachProgram, SheetProgramRow } from '../types';
import { EXERCISE_MAP } from '../data/exercises';

function escapeCsvCell(value: string | number): string {
  const str = String(value);
  if (/[",\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function triggerDownload(filename: string, csvContent: string) {
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function downloadCoachProgramCsv(program: CoachProgram) {
  const header = [
    'Program',
    'Coach',
    'Day',
    'Day Focus',
    'Exercise',
    'Primary Muscle',
    'Equipment',
    'Sets',
    'Reps',
    'Intensity / Target',
    'Rest',
    'Week 1 Weight',
    'Week 1 Reps',
    'Week 2 Weight',
    'Week 2 Reps',
    'Week 3 Weight',
    'Week 3 Reps',
    'Week 4 Weight',
    'Week 4 Reps',
    'Notes',
  ];

  const rows: (string | number)[][] = [header];

  // Metadata banner rows at top for Google Sheets import convenience
  for (const day of program.days) {
    for (const entry of day.exercises) {
      const ex = EXERCISE_MAP[entry.exerciseId];
      rows.push([
        program.name,
        program.coach,
        day.dayLabel,
        day.focus,
        ex?.name ?? entry.exerciseId,
        ex?.primaryMuscles.join(' / ') ?? '',
        ex?.equipment ?? '',
        entry.sets,
        entry.reps,
        entry.intensity ?? 'RPE 8',
        entry.rest,
        '',
        '',
        '',
        '',
        '',
        '',
        '',
        '',
        entry.notes ?? program.progressionRule,
      ]);
    }
  }

  const csv = rows.map((r) => r.map(escapeCsvCell).join(',')).join('\n');
  triggerDownload(`helpmerip-${program.id}.csv`, csv);
}

export function downloadSheetRowCsv(row: SheetProgramRow) {
  const header = [
    'Program',
    'Creator',
    'Split',
    'Days/Wk',
    'Goal',
    'Level',
    'Day',
    'Exercise / Prescription',
    'Week 1 Load',
    'Week 1 Reps',
    'Week 2 Load',
    'Week 2 Reps',
    'Week 3 Load',
    'Week 3 Reps',
    'Week 4 Load',
    'Week 4 Reps',
    'Progression Rule',
    'Official Reference',
  ];

  const rows: (string | number)[][] = [header];

  for (const day of row.sampleDays) {
    for (const exLine of day.exercises) {
      rows.push([
        row.name,
        row.creator,
        row.split,
        row.daysPerWeek,
        row.goal,
        row.level,
        day.label,
        exLine,
        '',
        '',
        '',
        '',
        '',
        '',
        '',
        '',
        row.progression,
        row.sourceUrl,
      ]);
    }
  }

  const csv = rows.map((r) => r.map(escapeCsvCell).join(',')).join('\n');
  triggerDownload(`helpmerip-sheet-${row.id}.csv`, csv);
}
