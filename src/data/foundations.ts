export const PROGRESSIVE_OVERLOAD_LEVERS = [
  {
    rank: '01',
    title: 'Add Weight (Load)',
    when: 'Once you hit the top of your prescribed rep range with crisp form on every set.',
    example: 'Bench 3×8 @ 135 lb → next week try 140 lb for 3×6–8.',
    note: 'Add the smallest jump available (2.5–5 lb upper body, 5–10 lb lower body).',
  },
  {
    rank: '02',
    title: 'Add Reps (Double Progression)',
    when: 'Default safest method for hypertrophy & intermediates across 6–15 rep ranges.',
    example: 'Row 3×8–12 @ 60 lb: Week 1 (8,8,8) → Week 2 (10,9,8) → Week 4 (12,12,12) → bump to 65 lb.',
    note: 'Prevents ego-jumping weight before connective tissues and form catch up.',
  },
  {
    rank: '03',
    title: 'Add Working Sets (Volume)',
    when: 'When progress stalls for 2+ weeks despite solid sleep, food, and recovery.',
    example: 'Side Delts: 3 sets twice/week (6) → bump to 4 sets twice/week (8).',
    note: 'Add only 1–2 sets per muscle per week; more is NOT better once recovery fails.',
  },
  {
    rank: '04',
    title: 'Improve Technique / ROM / Tempo',
    when: 'Before declaring a plateau, make sure reps aren’t getting shorter or faster.',
    example: 'Same 100 lb RDL, now with a full 3-second eccentric and 1-second stretched pause.',
    note: 'Better standardized reps create real muscle tension without changing the bar.',
  },
];

export const RPE_TABLE = [
  { rpe: '10', rir: '0', feel: 'Absolute maximal effort. Cannot complete another rep with safe form.', use: 'Rarely — final isolation sets or true max testing.' },
  { rpe: '9', rir: '1', feel: 'Hard grind. Exactly 1 clean rep left in the tank.', use: 'Primary hypertrophy zone on last working set.' },
  { rpe: '8', rir: '2', feel: 'Challenging but crisp. Could perform 2 more solid reps.', use: 'Sweet spot for compounds & volume work (best SFR).' },
  { rpe: '7', rir: '3', feel: 'Bar moves briskly; clear effort, 3 reps left in reserve.', use: 'Back-off volume, speed work, and technique blocks.' },
  { rpe: '6', rir: '4+', feel: 'Moderate / warm-up feel. Bar speed stays snappy.', use: 'Deload weeks and introductory week 1 acclimation.' },
];

export const SUPPLEMENT_TIERS = [
  {
    tier: 'Tier A · Proven',
    color: 'verified',
    items: [
      { name: 'Creatine Monohydrate', dose: '3–5 g / day (any time)', verdict: 'Most studied sports supplement on Earth. +5–10% work capacity, zero loading phase required.' },
      { name: 'Whey / Plant Protein Powder', dose: 'As needed to hit daily protein', verdict: 'Just convenient, cheap food — not magic. Only useful if whole food falls short.' },
      { name: 'Caffeine', dose: '1.5–3 mg/kg, 30–60 min pre-workout', verdict: 'Reliable focus and peak strength boost. Cut off 8–10 hours before bedtime.' },
    ],
  },
  {
    tier: 'Tier B · Situational',
    color: 'synergist',
    items: [
      { name: 'Vitamin D3 + Omega-3', dose: 'Only if sun/fish intake is low', verdict: 'Corrects common deficiencies; get basic bloodwork rather than mega-dosing.' },
      { name: 'Electrolytes (Sodium/Potassium)', dose: 'Heavy sweaters / fasted AM', verdict: 'Helps cramping & pump during long sessions; table salt + water works cheaply.' },
    ],
  },
  {
    tier: 'Tier C · Skip / Marketing Fluff',
    color: 'arterial',
    items: [
      { name: 'BCAAs / EAAs', dose: 'Save your money', verdict: 'Redundant if you already hit ≥1.6 g/kg protein daily from meat, dairy, eggs, or soy.' },
      { name: '"Test Boosters" & Fat Burners', dose: 'Skip completely', verdict: 'Zero meaningful muscle/fat change beyond caffeine and placebo.' },
      { name: 'Detox Teas & Proprietary Blends', dose: 'Skip completely', verdict: 'Your liver & kidneys already detox; transparent dosing or nothing.' },
    ],
  },
];

export const BEGINNER_MYTHS = [
  {
    myth: '“Low reps build strength, high reps only ‘tone’ muscle.”',
    fact: 'Hypertrophy is remarkably similar from 5 to 30 reps as long as sets finish within 0–3 reps of failure (RIR). Heavy reps build maximal strength skill; moderate reps (6–15) balance joint stress, fatigue, and muscle growth best.',
  },
  {
    myth: '“You must confuse your muscles every week with new exercises.”',
    fact: 'Muscles respond to progressive mechanical tension, not novelty. Keep core movements consistent for 8–16 weeks so you can actually track progressive overload.',
  },
  {
    myth: '“Soreness means a workout worked.”',
    fact: 'DOMS reflects novel or eccentric damage, not growth. Once adapted, you should feel mild tightness — not crippled — while weights and reps climb steadily.',
  },
  {
    myth: '“You have a 30-minute anabolic window after your last rep.”',
    fact: 'Total daily protein (~1.6–2.2 g/kg) and total calories drive 90%+ of results. Eating a protein-rich meal within ~2 hours of training is plenty convenient and optimal.',
  },
];
