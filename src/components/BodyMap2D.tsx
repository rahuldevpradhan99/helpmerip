import type { MuscleId } from '../types';

interface BodyMap2DProps {
  selectedMuscle?: MuscleId | null;
  primaryMuscles?: MuscleId[];
  synergistMuscles?: MuscleId[];
  stabilizerMuscles?: MuscleId[];
  onSelectMuscle?: (id: MuscleId | null) => void;
  side: 'front' | 'back';
}

export function BodyMap2D({
  selectedMuscle = null,
  primaryMuscles = [],
  synergistMuscles = [],
  stabilizerMuscles = [],
  onSelectMuscle,
  side,
}: BodyMap2DProps) {
  const fillOf = (id: MuscleId) => {
    if (selectedMuscle === id || primaryMuscles.includes(id)) return '#C83223';
    if (synergistMuscles.includes(id)) return '#2C5F8A';
    if (stabilizerMuscles.includes(id)) return '#B56A15';
    return '#D2CDC3';
  };

  const muscleProps = (id: MuscleId, label: string) => ({
    fill: fillOf(id),
    stroke: '#242320',
    strokeWidth: 1.1,
    className: 'cursor-pointer transition-opacity hover:opacity-85',
    onClick: () => onSelectMuscle?.(id),
    role: 'button' as const,
    'aria-label': label,
  });

  return (
    <div className="flex h-full w-full items-center justify-center gap-6">
      {(side === 'front' ? ['front'] : ['back']).map((v) => (
        <svg key={v} viewBox="0 0 220 440" className="h-full max-h-[460px] w-auto select-none">
          {/* Head & Neck */}
          <ellipse cx="110" cy="40" rx="22" ry="27" fill="#C9C3B8" stroke="#242320" strokeWidth="1.2" />
          <rect x="98" y="65" width="24" height="22" rx="8" fill="#C2BCB1" stroke="#242320" strokeWidth="1.1" />

          {/* Hands & Feet */}
          <ellipse cx="32" cy="242" rx="8" ry="15" fill="#C9C3B8" stroke="#242320" strokeWidth="1.1" />
          <ellipse cx="188" cy="242" rx="8" ry="15" fill="#C9C3B8" stroke="#242320" strokeWidth="1.1" />
          <ellipse cx="86" cy="414" rx="14" ry="8" fill="#C9C3B8" stroke="#242320" strokeWidth="1.1" />
          <ellipse cx="134" cy="414" rx="14" ry="8" fill="#C9C3B8" stroke="#242320" strokeWidth="1.1" />

          {v === 'front' ? (
            <>
              <path d="M92,76 Q110,80 128,76 L146,94 L74,94 Z" {...muscleProps('traps', 'Traps')} />
              <ellipse cx="90" cy="119" rx="20" ry="18" {...muscleProps('chest', 'Chest')} />
              <ellipse cx="130" cy="119" rx="20" ry="18" {...muscleProps('chest', 'Chest')} />
              <ellipse cx="64" cy="108" rx="13" ry="16" {...muscleProps('front-delts', 'Front Delts')} />
              <ellipse cx="156" cy="108" rx="13" ry="16" {...muscleProps('front-delts', 'Front Delts')} />
              <ellipse cx="52" cy="106" rx="8" ry="15" {...muscleProps('side-delts', 'Side Delts')} />
              <ellipse cx="168" cy="106" rx="8" ry="15" {...muscleProps('side-delts', 'Side Delts')} />
              <ellipse cx="52" cy="152" rx="10" ry="26" transform="rotate(8 52 152)" {...muscleProps('biceps', 'Biceps')} />
              <ellipse cx="168" cy="152" rx="10" ry="26" transform="rotate(-8 168 152)" {...muscleProps('biceps', 'Biceps')} />
              <ellipse cx="39" cy="204" rx="8" ry="28" transform="rotate(10 39 204)" {...muscleProps('forearms', 'Forearms')} />
              <ellipse cx="181" cy="204" rx="8" ry="28" transform="rotate(-10 181 204)" {...muscleProps('forearms', 'Forearms')} />
              <rect x="92" y="142" width="36" height="68" rx="10" {...muscleProps('abs', 'Abs')} />
              <path d="M74,142 Q78,176 80,204 L92,204 L92,142 Z" {...muscleProps('obliques', 'Obliques')} />
              <path d="M146,142 Q142,176 140,204 L128,204 L128,142 Z" {...muscleProps('obliques', 'Obliques')} />
              <path d="M98,214 L110,214 L106,288 L95,288 Z" {...muscleProps('adductors', 'Adductors')} />
              <path d="M110,214 L122,214 L125,288 L114,288 Z" {...muscleProps('adductors', 'Adductors')} />
              <ellipse cx="83" cy="272" rx="16" ry="50" {...muscleProps('quads', 'Quads')} />
              <ellipse cx="137" cy="272" rx="16" ry="50" {...muscleProps('quads', 'Quads')} />
              <ellipse cx="86" cy="364" rx="12" ry="38" {...muscleProps('calves', 'Calves')} />
              <ellipse cx="134" cy="364" rx="12" ry="38" {...muscleProps('calves', 'Calves')} />
            </>
          ) : (
            <>
              <path d="M92,76 L128,76 L142,102 L110,122 L78,102 Z" {...muscleProps('traps', 'Traps')} />
              <ellipse cx="64" cy="108" rx="13" ry="15" {...muscleProps('rear-delts', 'Rear Delts')} />
              <ellipse cx="156" cy="108" rx="13" ry="15" {...muscleProps('rear-delts', 'Rear Delts')} />
              <path d="M84,114 L136,114 L126,154 L94,154 Z" {...muscleProps('upper-back', 'Upper Back')} />
              <path d="M72,118 L94,132 L88,194 L72,174 Z" {...muscleProps('lats', 'Lats')} />
              <path d="M148,118 L126,132 L132,194 L148,174 Z" {...muscleProps('lats', 'Lats')} />
              <rect x="92" y="156" width="36" height="44" rx="8" {...muscleProps('lower-back', 'Lower Back')} />
              <ellipse cx="52" cy="152" rx="11" ry="27" transform="rotate(8 52 152)" {...muscleProps('triceps', 'Triceps')} />
              <ellipse cx="168" cy="152" rx="11" ry="27" transform="rotate(-8 168 152)" {...muscleProps('triceps', 'Triceps')} />
              <ellipse cx="39" cy="204" rx="8" ry="28" transform="rotate(10 39 204)" {...muscleProps('forearms', 'Forearms')} />
              <ellipse cx="181" cy="204" rx="8" ry="28" transform="rotate(-10 181 204)" {...muscleProps('forearms', 'Forearms')} />
              <ellipse cx="90" cy="222" rx="22" ry="24" {...muscleProps('glutes', 'Glutes')} />
              <ellipse cx="130" cy="222" rx="22" ry="24" {...muscleProps('glutes', 'Glutes')} />
              <ellipse cx="83" cy="284" rx="15" ry="44" {...muscleProps('hamstrings', 'Hamstrings')} />
              <ellipse cx="137" cy="284" rx="15" ry="44" {...muscleProps('hamstrings', 'Hamstrings')} />
              <ellipse cx="86" cy="364" rx="13" ry="38" {...muscleProps('calves', 'Calves')} />
              <ellipse cx="134" cy="364" rx="13" ry="38" {...muscleProps('calves', 'Calves')} />
            </>
          )}
        </svg>
      ))}
    </div>
  );
}
