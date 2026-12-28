import { useMemo, useRef, useState } from 'react';
import {
  Sparkles,
  Upload,
  Camera,
  Warehouse,
  Wand2,
  Mic,
  MicOff,
  Settings,
  AlertTriangle,
  Check,
  Utensils,
  Play,
  Volume2,
  KeyRound,
  X,
  ArrowRight,
  Loader2,
  ShieldCheck,
} from 'lucide-react';
import type {
  AIProvider,
  CustomPlan,
  DietPreference,
  Exercise,
  GearItemId,
  GymScanResult,
  MealBudgetTier,
  MuscleId,
  PhysiqueAnalysisResult,
  PlanPatchResult,
} from '../types';
import { EXERCISE_MAP, EXERCISES } from '../data/exercises';
import { GEAR_CATALOG, GEAR_LABEL_MAP } from '../data/equipment';
import { MUSCLE_MAP } from '../data/muscles';
import type { GymEquipmentStore } from '../hooks/useGymEquipment';
import type { AISettingsStore } from '../hooks/useAISettings';
import { callUnifiedAI, compressImageToDataUrl, parseJsonResponse } from '../utils/aiClient';
import {
  buildGymScanPrompts,
  buildPhysiquePrompts,
  buildPlanMutatorPrompts,
  buildVoiceCopilotPrompts,
} from '../utils/aiPrompts';
import { generateCustomPlan, GOAL_META, makeUid } from '../utils/planGenerator';
import { BodyMap3D } from './BodyMap3D';
import { FormCheckerPanel } from './FormCheckerPanel';

interface AIStudioViewProps {
  gym: GymEquipmentStore;
  ai: AISettingsStore;
  onOpenExercise: (ex: Exercise) => void;
  onOpenGymModal: () => void;
  onJumpToBuilder: () => void;
}

type AIToolTab = 'physique' | 'scanner' | 'mutator' | 'voice' | 'pose';

const CUSTOM_PLANS_KEY = 'helpmerip_custom_plans_v1';

const CUISINES = [
  'North Indian',
  'South Indian',
  'East / West Indian',
  'Mediterranean',
  'East Asian',
  'Mexican / Tex-Mex',
  'Continental / Western',
  'Mixed / Any Cuisine',
];

function loadCustomPlans(): CustomPlan[] {
  try {
    const raw = localStorage.getItem(CUSTOM_PLANS_KEY);
    return raw ? (JSON.parse(raw) as CustomPlan[]) : [];
  } catch {
    return [];
  }
}

function saveCustomPlans(plans: CustomPlan[]) {
  try {
    localStorage.setItem(CUSTOM_PLANS_KEY, JSON.stringify(plans));
  } catch {
    // Ignore storage issues
  }
}

interface VoiceResult {
  spokenAnswer: string;
  recommendedExerciseIds: string[];
  quickCue: string;
}

export function AIStudioView({
  gym,
  ai,
  onOpenExercise,
  onOpenGymModal,
  onJumpToBuilder,
}: AIStudioViewProps) {
  const [toolTab, setToolTab] = useState<AIToolTab>('physique');
  const [settingsOpen, setSettingsOpen] = useState(false);

  // Shared error / loading states
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  // ---- Tool 1: Physique & Diet Analyzer ----
  const [physiquePhoto, setPhysiquePhoto] = useState<string | null>(null);
  const [heightCm, setHeightCm] = useState(175);
  const [weightKg, setWeightKg] = useState(74);
  const [age, setAge] = useState(23);
  const [sex, setSex] = useState<'male' | 'female'>('male');
  const [activityLabel, setActivityLabel] = useState('Moderate (3–5 gym days/wk)');
  const [diet, setDiet] = useState<DietPreference>('veg');
  const [cuisine, setCuisine] = useState('North Indian');
  const [budget, setBudget] = useState<MealBudgetTier>('budget-100');
  const [userNotes, setUserNotes] = useState('');
  const [physiqueResult, setPhysiqueResult] = useState<PhysiqueAnalysisResult | null>(null);

  // ---- Tool 2: Gym Photo Scanner ----
  const [gymPhotos, setGymPhotos] = useState<string[]>([]);
  const [scanResult, setScanResult] = useState<GymScanResult | null>(null);
  const [selectedScannedGear, setSelectedScannedGear] = useState<GearItemId[]>([]);
  const [scannedGymName, setScannedGymName] = useState('');
  const [scanSaved, setScanSaved] = useState(false);

  // ---- Tool 3: Fix My Plan Mutator ----
  const [plansSnapshot, setPlansSnapshot] = useState<CustomPlan[]>(loadCustomPlans);
  const [targetPlanId, setTargetPlanId] = useState<string>(() => loadCustomPlans()[0]?.id ?? '');
  const [constraint, setConstraint] = useState('');
  const [patchResult, setPatchResult] = useState<PlanPatchResult | null>(null);
  const [patchApplied, setPatchApplied] = useState(false);

  // ---- Tool 4: Voice Copilot ----
  const [voiceQuery, setVoiceQuery] = useState('');
  const [listening, setListening] = useState(false);
  const [voiceResult, setVoiceResult] = useState<VoiceResult | null>(null);
  const [speakOut, setSpeakOut] = useState(true);
  const recognitionRef = useRef<{ stop: () => void } | null>(null);

  const ownedExerciseIds = useMemo(
    () => EXERCISES.filter((e) => gym.canDoExercise(e.id)).map((e) => e.id),
    [gym],
  );

  const bmi = useMemo(
    () => (weightKg / ((Math.max(100, heightCm) / 100) ** 2)).toFixed(1),
    [weightKg, heightCm],
  );

  const handlePhysiqueUpload = async (file: File | undefined) => {
    if (!file) return;
    setError('');
    try {
      const dataUrl = await compressImageToDataUrl(file, 960, 0.8);
      setPhysiquePhoto(dataUrl);
      setPhysiqueResult(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load photo.');
    }
  };

  const runPhysiqueAnalysis = async () => {
    if (!physiquePhoto) {
      setError('Upload a photo first so the AI can estimate visual body composition.');
      return;
    }
    setError('');
    setBusy(true);
    setPhysiqueResult(null);
    try {
      const { systemPrompt, userPrompt } = buildPhysiquePrompts({
        heightCm,
        weightKg,
        age,
        sex,
        activityLabel,
        diet,
        cuisine,
        budget,
        userNotes,
        availableExerciseIds: ownedExerciseIds,
      });
      const raw = await callUnifiedAI({
        settings: ai.settings,
        systemPrompt,
        userPrompt,
        images: [physiquePhoto],
        jsonMode: true,
      });
      const parsed = parseJsonResponse<PhysiqueAnalysisResult>(raw);
      setPhysiqueResult(parsed);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Analysis failed.');
    } finally {
      setBusy(false);
    }
  };

  const sendPhysiqueToBuilder = () => {
    if (!physiqueResult) return;
    const priority = physiqueResult.focusAreas
      .map((f) => f.muscleId)
      .filter((m): m is MuscleId => Boolean(MUSCLE_MAP[m]))
      .slice(0, 3);
    const plan = generateCustomPlan(
      {
        goal: GOAL_META[physiqueResult.recommendedGoal] ? physiqueResult.recommendedGoal : 'fat-loss',
        split: 'auto',
        daysPerWeek: 4,
        level: 'Beginner',
        sessionMinutes: 45,
        equipment: gym.equipmentTypes,
        priorityMuscles: priority,
        jointFriendly: [],
        locationLabel: gym.activeProfile.name,
      },
      `AI ${GOAL_META[physiqueResult.recommendedGoal]?.short ?? 'Custom'} Plan (${physiqueResult.bodyFatEstimateRange})`,
      gym.ownedItemSet,
    );
    const existing = loadCustomPlans();
    saveCustomPlans([plan, ...existing]);
    setPlansSnapshot([plan, ...existing]);
    onJumpToBuilder();
  };

  const handleGymPhotosUpload = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setError('');
    try {
      const arr: string[] = [];
      for (const f of Array.from(files).slice(0, 3)) {
        arr.push(await compressImageToDataUrl(f, 960, 0.78));
      }
      setGymPhotos(arr);
      setScanResult(null);
      setScanSaved(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not read gym photo(s).');
    }
  };

  const runGymScan = async () => {
    if (gymPhotos.length === 0) {
      setError('Upload 1 to 3 photos of your gym floor or home setup.');
      return;
    }
    setError('');
    setBusy(true);
    setScanSaved(false);
    try {
      const { systemPrompt, userPrompt } = buildGymScanPrompts();
      const raw = await callUnifiedAI({
        settings: ai.settings,
        systemPrompt,
        userPrompt,
        images: gymPhotos,
        jsonMode: true,
      });
      const parsed = parseJsonResponse<GymScanResult>(raw);
      const validIds = parsed.detectedGearIds.filter((id) =>
        GEAR_CATALOG.some((g) => g.id === id),
      );
      setScanResult({ ...parsed, detectedGearIds: validIds });
      setSelectedScannedGear(validIds);
      setScannedGymName(`Scanned Gym (${new Date().toLocaleDateString()})`);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Gym scan failed.');
    } finally {
      setBusy(false);
    }
  };

  const saveScannedGymProfile = () => {
    if (!scanResult) return;
    gym.createProfileWithItems(
      scannedGymName.trim() || 'Scanned Gym',
      selectedScannedGear,
      scanResult.customGearDetected.map((c) => ({
        label: c.label,
        mapsTo: c.mapsTo,
        notes: c.reason,
      })),
    );
    setScanSaved(true);
  };

  const runPlanMutator = async () => {
    const freshPlans = loadCustomPlans();
    setPlansSnapshot(freshPlans);
    const plan = freshPlans.find((p) => p.id === targetPlanId) ?? freshPlans[0];
    if (!plan) {
      setError('Create a plan in Plan Builder first so AI has a plan to mutate.');
      return;
    }
    if (!constraint.trim()) {
      setError('Describe your constraint (e.g., "Shoulder hurts on bench, only 30 min today").');
      return;
    }
    setError('');
    setBusy(true);
    setPatchResult(null);
    setPatchApplied(false);
    try {
      const { systemPrompt, userPrompt } = buildPlanMutatorPrompts(
        plan,
        constraint,
        ownedExerciseIds,
      );
      const raw = await callUnifiedAI({
        settings: ai.settings,
        systemPrompt,
        userPrompt,
        jsonMode: true,
      });
      const parsed = parseJsonResponse<PlanPatchResult>(raw);
      setPatchResult(parsed);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Plan mutation failed.');
    } finally {
      setBusy(false);
    }
  };

  const applyPlanPatch = () => {
    if (!patchResult) return;
    const allPlans = loadCustomPlans();
    const target = allPlans.find((p) => p.id === targetPlanId) ?? allPlans[0];
    if (!target) return;

    const updated: CustomPlan = {
      ...target,
      days: target.days.map((d, di) => {
        let exs = [...d.exercises];
        for (const op of patchResult.operations) {
          if (op.dayIndex !== di) continue;
          if (op.action === 'remove' && op.exerciseUid) {
            exs = exs.filter((e) => e.uid !== op.exerciseUid);
          } else if (op.action === 'swap' && op.exerciseUid && op.newExerciseId && EXERCISE_MAP[op.newExerciseId]) {
            exs = exs.map((e) =>
              e.uid === op.exerciseUid
                ? {
                    ...e,
                    exerciseId: op.newExerciseId!,
                    sets: op.sets ?? e.sets,
                    reps: op.reps ?? e.reps,
                    rest: op.rest ?? e.rest,
                    notes: op.reason,
                  }
                : e,
            );
          } else if (op.action === 'update' && op.exerciseUid) {
            exs = exs.map((e) =>
              e.uid === op.exerciseUid
                ? {
                    ...e,
                    sets: op.sets ?? e.sets,
                    reps: op.reps ?? e.reps,
                    rest: op.rest ?? e.rest,
                    notes: op.reason,
                  }
                : e,
            );
          } else if (op.action === 'add' && op.newExerciseId && EXERCISE_MAP[op.newExerciseId]) {
            exs.push({
              uid: makeUid('ex'),
              exerciseId: op.newExerciseId,
              sets: op.sets ?? '3',
              reps: op.reps ?? '10–12',
              rest: op.rest ?? '90s',
              notes: op.reason,
            });
          }
        }
        return { ...d, exercises: exs };
      }),
    };

    const next = allPlans.map((p) => (p.id === target.id ? updated : p));
    saveCustomPlans(next);
    setPlansSnapshot(next);
    setPatchApplied(true);
  };

  const runVoiceCopilot = async (overrideText?: string) => {
    const q = (overrideText ?? voiceQuery).trim();
    if (!q) return;
    setVoiceQuery(q);
    setError('');
    setBusy(true);
    try {
      const { systemPrompt, userPrompt } = buildVoiceCopilotPrompts(
        q,
        ownedExerciseIds,
        gym.activeProfile.name,
      );
      const raw = await callUnifiedAI({
        settings: ai.settings,
        systemPrompt,
        userPrompt,
        jsonMode: true,
      });
      const parsed = parseJsonResponse<VoiceResult>(raw);
      setVoiceResult(parsed);
      if (speakOut && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(
          `${parsed.spokenAnswer} ${parsed.quickCue ? `Cue: ${parsed.quickCue}` : ''}`,
        );
        utter.rate = 1.04;
        window.speechSynthesis.speak(utter);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Voice copilot request failed.');
    } finally {
      setBusy(false);
    }
  };

  const toggleMic = () => {
    const SpeechRec =
      (window as unknown as { SpeechRecognition?: new () => unknown; webkitSpeechRecognition?: new () => unknown })
        .SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: new () => unknown }).webkitSpeechRecognition;

    if (!SpeechRec) {
      setError('Speech recognition is not supported in this browser. Try Chrome, Edge, or type below.');
      return;
    }

    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
      return;
    }

    const rec = new SpeechRec() as {
      lang: string;
      interimResults: boolean;
      onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
      onerror: () => void;
      onend: () => void;
      start: () => void;
      stop: () => void;
    };
    rec.lang = 'en-IN';
    rec.interimResults = false;
    rec.onresult = (e) => {
      const text = e.results?.[0]?.[0]?.transcript ?? '';
      if (text) runVoiceCopilot(text);
    };
    rec.onerror = () => setListening(false);
    rec.onend = () => setListening(false);
    recognitionRef.current = rec;
    setListening(true);
    rec.start();
  };

  const providerLabel: Record<AIProvider, string> = {
    puter: 'Puter.js (Free · No API Key)',
    gemini: 'BYOK · Google Gemini API',
    openai: 'BYOK · OpenAI-Compatible',
  };

  return (
    <div className="space-y-6">
      {/* Header + Provider Bar */}
      <div className="flex flex-col justify-between gap-4 border-b border-[#E4E1DA] pb-5 md:flex-row md:items-end">
        <div>
          <div className="font-mono-num text-[11px] font-semibold uppercase tracking-[0.14em] text-[#C83223]">
            Puter.js + Bring-Your-Own-Key · Local MediaPipe Pose · Zero Server Storage
          </div>
          <h1 className="mt-1.5 font-display text-3xl font-bold tracking-tight text-[#141413] md:text-4xl">
            AI Studio
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#5B5852]">
            Real AI wired directly into your 3D body atlas, 65 GIF demos, and{' '}
            <strong>{gym.activeProfile.name}</strong> equipment inventory — not a generic chatbot.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setSettingsOpen((v) => !v)}
          className="inline-flex shrink-0 items-center gap-2 rounded-full border border-[#E4E1DA] bg-white px-4 py-2 text-xs font-semibold text-[#141413] transition hover:border-[#141413]"
        >
          <Settings className="h-3.5 w-3.5 text-[#C83223]" />
          <span>{providerLabel[ai.settings.provider]}</span>
        </button>
      </div>

      {/* Collapsible AI Engine Settings (Puter.js vs BYOK Gemini vs BYOK OpenAI) */}
      {settingsOpen && (
        <section className="rounded-2xl border border-[#DFDBD2] bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between gap-2 border-b border-[#EFEDE7] pb-3">
            <div className="flex items-center gap-2">
              <KeyRound className="h-4 w-4 text-[#C83223]" />
              <h2 className="font-display text-base font-bold text-[#141413]">
                AI Engine Settings (Puter.js or BYOK)
              </h2>
            </div>
            <button
              type="button"
              onClick={() => setSettingsOpen(false)}
              className="rounded-full p-1 text-[#8C887F] hover:text-[#141413]"
              aria-label="Close AI settings"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="mt-4 grid gap-3 md:grid-cols-3">
            {(
              [
                ['puter', 'Puter.js (Recommended)', 'Zero API key needed. Uses Puter user-pays browser login.'],
                ['gemini', 'BYOK · Google Gemini', 'Paste your own Gemini API key (free tier available in AI Studio).'],
                ['openai', 'BYOK · OpenAI-Compatible', 'Works with OpenAI, OpenRouter, Groq, or local Ollama.'],
              ] as const
            ).map(([id, title, desc]) => {
              const active = ai.settings.provider === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => ai.setProvider(id)}
                  className={`rounded-xl border p-3.5 text-left transition ${
                    active
                      ? 'border-[#141413] bg-[#141413] text-white'
                      : 'border-[#E4E1DA] bg-[#FAF9F6] text-[#141413] hover:border-[#141413]'
                  }`}
                >
                  <div className="font-display text-xs font-bold">{title}</div>
                  <div className={`mt-1 text-[11px] ${active ? 'text-[#CFCBC1]' : 'text-[#6B6760]'}`}>
                    {desc}
                  </div>
                </button>
              );
            })}
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {ai.settings.provider === 'puter' && (
              <label className="block sm:col-span-2">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-[#8C887F]">
                  Puter.js Vision Model
                </span>
                <select
                  value={ai.settings.puterModel}
                  onChange={(e) => ai.updateSettings({ puterModel: e.target.value })}
                  className="mt-1 w-full max-w-sm rounded-xl border border-[#E4E1DA] bg-[#FAF9F6] px-3 py-2 text-xs font-medium text-[#141413]"
                >
                  <option value="gpt-4o-mini">gpt-4o-mini (Fast & Vision)</option>
                  <option value="gpt-4o">gpt-4o (High Accuracy Vision)</option>
                  <option value="google/gemini-2.5-flash">google/gemini-2.5-flash</option>
                  <option value="claude-sonnet-4">claude-sonnet-4</option>
                </select>
                <p className="mt-1.5 text-[11px] text-[#6B6760]">
                  First call opens a quick Puter sign-in popup. Zero keys stored on HelpMeRip.
                </p>
              </label>
            )}

            {ai.settings.provider === 'gemini' && (
              <>
                <label className="block">
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-[#8C887F]">
                    Gemini API Key (Saved locally only)
                  </span>
                  <input
                    type="password"
                    value={ai.settings.geminiKey}
                    onChange={(e) => ai.updateSettings({ geminiKey: e.target.value })}
                    placeholder="AIzaSy..."
                    className="mt-1 w-full rounded-xl border border-[#E4E1DA] bg-[#FAF9F6] px-3 py-2 font-mono-num text-xs text-[#141413]"
                  />
                </label>
                <label className="block">
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-[#8C887F]">
                    Model
                  </span>
                  <input
                    type="text"
                    value={ai.settings.geminiModel}
                    onChange={(e) => ai.updateSettings({ geminiModel: e.target.value })}
                    className="mt-1 w-full rounded-xl border border-[#E4E1DA] bg-[#FAF9F6] px-3 py-2 font-mono-num text-xs text-[#141413]"
                  />
                </label>
              </>
            )}

            {ai.settings.provider === 'openai' && (
              <>
                <label className="block">
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-[#8C887F]">
                    Base URL
                  </span>
                  <input
                    type="text"
                    value={ai.settings.openaiBaseUrl}
                    onChange={(e) => ai.updateSettings({ openaiBaseUrl: e.target.value })}
                    className="mt-1 w-full rounded-xl border border-[#E4E1DA] bg-[#FAF9F6] px-3 py-2 font-mono-num text-xs text-[#141413]"
                  />
                </label>
                <label className="block">
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-[#8C887F]">
                    API Key (Saved locally only)
                  </span>
                  <input
                    type="password"
                    value={ai.settings.openaiKey}
                    onChange={(e) => ai.updateSettings({ openaiKey: e.target.value })}
                    placeholder="sk-..."
                    className="mt-1 w-full rounded-xl border border-[#E4E1DA] bg-[#FAF9F6] px-3 py-2 font-mono-num text-xs text-[#141413]"
                  />
                </label>
                <label className="block sm:col-span-2">
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-[#8C887F]">
                    Model Name
                  </span>
                  <input
                    type="text"
                    value={ai.settings.openaiModel}
                    onChange={(e) => ai.updateSettings({ openaiModel: e.target.value })}
                    className="mt-1 w-full max-w-sm rounded-xl border border-[#E4E1DA] bg-[#FAF9F6] px-3 py-2 font-mono-num text-xs text-[#141413]"
                  />
                </label>
              </>
            )}
          </div>

          <div className="mt-3 flex items-center gap-1.5 text-[11px] text-[#206A4B]">
            <ShieldCheck className="h-3.5 w-3.5" />
            Privacy: BYOK keys live strictly in your browser&apos;s localStorage and photos are resized client-side before sending directly to your chosen AI provider.
          </div>
        </section>
      )}

      {/* AI Tool Sub-Tabs */}
      <div className="flex flex-wrap gap-1.5">
        {(
          [
            ['physique', 'Physique & Diet Scan', Upload],
            ['scanner', 'Gym Photo → My Gym', Warehouse],
            ['mutator', 'Fix My Plan', Wand2],
            ['voice', 'Voice Copilot', Mic],
            ['pose', 'Webcam Form Checker', Camera],
          ] as const
        ).map(([id, label, Icon]) => (
          <button
            key={id}
            type="button"
            onClick={() => {
              setToolTab(id);
              setError('');
              if (id === 'mutator') setPlansSnapshot(loadCustomPlans());
            }}
            className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-semibold transition ${
              toolTab === id
                ? 'border-[#141413] bg-[#141413] text-white'
                : 'border-[#E4E1DA] bg-white text-[#5B5852] hover:border-[#141413] hover:text-[#141413]'
            }`}
          >
            <Icon className="h-3.5 w-3.5" />
            {label}
          </button>
        ))}
      </div>

      {/* Global error alert */}
      {error && (
        <div className="flex items-start gap-2 rounded-2xl border border-[#F0C8C3] bg-[#FCECE9] p-3.5 text-xs text-[#9E2216]">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* ==================== 1. PHYSIQUE & DIET ANALYZER ==================== */}
      {toolTab === 'physique' && (
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Input Panel */}
          <div className="space-y-4 rounded-2xl border border-[#E4E1DA] bg-white p-5 lg:col-span-5">
            <div>
              <h2 className="font-display text-xl font-bold text-[#141413]">
                Physique, Fat % & Meal Analyzer
              </h2>
              <p className="mt-1 text-xs text-[#5B5852]">
                Upload a photo + height & weight for a realistic body-fat range, priority muscles to
                build, honest fat-loss strategy, and cuisine-matched meals (including{' '}
                <strong>student ≤ ₹100 / meal</strong> or <strong>exclusive</strong> menus).
              </p>
            </div>

            {/* Photo Dropzone */}
            <label className="group flex cursor-pointer flex-col items-center justify-center overflow-hidden rounded-2xl border-2 border-dashed border-[#D6D1C6] bg-[#FAF9F6] p-4 text-center transition hover:border-[#C83223]">
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => handlePhysiqueUpload(e.target.files?.[0])}
              />
              {physiquePhoto ? (
                <img
                  src={physiquePhoto}
                  alt="Uploaded physique preview"
                  className="max-h-60 w-auto rounded-xl object-contain"
                />
              ) : (
                <div className="py-8">
                  <Upload className="mx-auto h-7 w-7 text-[#8C887F] group-hover:text-[#C83223]" />
                  <div className="mt-2 text-xs font-semibold text-[#141413]">
                    Upload full-body / torso photo
                  </div>
                  <div className="mt-0.5 text-[11px] text-[#8C887F]">
                    Processed client-side · Never stored on HelpMeRip
                  </div>
                </div>
              )}
            </label>

            {/* Stats Grid */}
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              <label className="block">
                <span className="text-[10px] font-semibold uppercase text-[#8C887F]">Height cm</span>
                <input
                  type="number"
                  value={heightCm}
                  onChange={(e) => setHeightCm(Number(e.target.value))}
                  className="mt-1 w-full rounded-xl border border-[#E4E1DA] bg-[#FAF9F6] px-2.5 py-2 font-mono-num text-xs font-semibold text-[#141413]"
                />
              </label>
              <label className="block">
                <span className="text-[10px] font-semibold uppercase text-[#8C887F]">Weight kg</span>
                <input
                  type="number"
                  value={weightKg}
                  onChange={(e) => setWeightKg(Number(e.target.value))}
                  className="mt-1 w-full rounded-xl border border-[#E4E1DA] bg-[#FAF9F6] px-2.5 py-2 font-mono-num text-xs font-semibold text-[#141413]"
                />
              </label>
              <label className="block">
                <span className="text-[10px] font-semibold uppercase text-[#8C887F]">Age</span>
                <input
                  type="number"
                  value={age}
                  onChange={(e) => setAge(Number(e.target.value))}
                  className="mt-1 w-full rounded-xl border border-[#E4E1DA] bg-[#FAF9F6] px-2.5 py-2 font-mono-num text-xs font-semibold text-[#141413]"
                />
              </label>
              <label className="block">
                <span className="text-[10px] font-semibold uppercase text-[#8C887F]">Sex</span>
                <select
                  value={sex}
                  onChange={(e) => setSex(e.target.value as 'male' | 'female')}
                  className="mt-1 w-full rounded-xl border border-[#E4E1DA] bg-[#FAF9F6] px-2 py-2 text-xs font-semibold text-[#141413]"
                >
                  <option value="male">Male</option>
                  <option value="female">Female</option>
                </select>
              </label>
            </div>

            <div className="flex items-center justify-between rounded-xl bg-[#FAF9F6] px-3 py-2 text-xs">
              <span className="text-[#6B6760]">Calculated BMI</span>
              <span className="font-mono-num font-bold text-[#141413]">{bmi}</span>
            </div>

            {/* Diet + Cuisine */}
            <div className="grid gap-2.5 sm:grid-cols-2">
              <label className="block">
                <span className="text-[10px] font-semibold uppercase text-[#8C887F]">Diet</span>
                <select
                  value={diet}
                  onChange={(e) => setDiet(e.target.value as DietPreference)}
                  className="mt-1 w-full rounded-xl border border-[#E4E1DA] bg-[#FAF9F6] px-2.5 py-2 text-xs font-semibold text-[#141413]"
                >
                  <option value="veg">Vegetarian</option>
                  <option value="eggitarian">Eggitarian</option>
                  <option value="non-veg">Non-Vegetarian</option>
                  <option value="vegan">Vegan</option>
                  <option value="jain">Jain-Friendly</option>
                </select>
              </label>
              <label className="block">
                <span className="text-[10px] font-semibold uppercase text-[#8C887F]">Cuisine</span>
                <select
                  value={cuisine}
                  onChange={(e) => setCuisine(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[#E4E1DA] bg-[#FAF9F6] px-2.5 py-2 text-xs font-semibold text-[#141413]"
                >
                  {CUISINES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            {/* Budget Tier Selector */}
            <div>
              <span className="text-[10px] font-semibold uppercase text-[#8C887F]">
                Meal Budget Mode
              </span>
              <div className="mt-1.5 grid grid-cols-3 gap-1.5">
                {(
                  [
                    ['budget-100', 'Student ≤ ₹100', 'Per meal'],
                    ['moderate', 'Moderate', 'Balanced'],
                    ['exclusive', 'Exclusive', 'No limit'],
                  ] as const
                ).map(([id, label, sub]) => {
                  const active = budget === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setBudget(id)}
                      className={`rounded-xl border px-2 py-2 text-center transition ${
                        active
                          ? 'border-[#206A4B] bg-[#E7F3ED] text-[#206A4B] ring-1 ring-[#206A4B]'
                          : 'border-[#E4E1DA] bg-[#FAF9F6] text-[#5B5852] hover:border-[#141413]'
                      }`}
                    >
                      <div className="text-[11px] font-bold">{label}</div>
                      <div className="text-[9.5px] opacity-80">{sub}</div>
                    </button>
                  );
                })}
              </div>
            </div>

            <label className="block">
              <span className="text-[10px] font-semibold uppercase text-[#8C887F]">Activity Level</span>
              <select
                value={activityLabel}
                onChange={(e) => setActivityLabel(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[#E4E1DA] bg-[#FAF9F6] px-2.5 py-2 text-xs font-medium text-[#141413]"
              >
                <option>Sedentary (desk, little exercise)</option>
                <option>Light (1–3 gym days/wk)</option>
                <option>Moderate (3–5 gym days/wk)</option>
                <option>High (6 days + active daily steps)</option>
              </select>
            </label>

            <input
              type="text"
              value={userNotes}
              onChange={(e) => setUserNotes(e.target.value)}
              placeholder="Optional note (e.g., hostel kettle only, love spicy food, belly fat concern...)"
              className="w-full rounded-xl border border-[#E4E1DA] bg-[#FAF9F6] px-3 py-2 text-xs text-[#141413] placeholder:text-[#8C887F]"
            />

            <button
              type="button"
              disabled={busy}
              onClick={runPhysiqueAnalysis}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#C83223] px-4 py-3 text-xs font-bold text-white transition hover:bg-[#9E2216] disabled:opacity-60"
            >
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
              {busy ? 'Analyzing Physique & Building Meal Plan…' : 'Analyze Photo & Build Diet + Training Plan'}
            </button>
          </div>

          {/* Result Panel */}
          <div className="space-y-4 lg:col-span-7">
            {!physiqueResult ? (
              <div className="flex h-full min-h-[380px] flex-col items-center justify-center rounded-2xl border border-dashed border-[#D6D1C6] bg-white p-10 text-center">
                <Sparkles className="h-8 w-8 text-[#C83223]/60" />
                <div className="mt-3 font-display text-lg font-bold text-[#141413]">
                  Upload a photo to get your evidence-based report
                </div>
                <p className="mt-1.5 max-w-md text-xs leading-relaxed text-[#5B5852]">
                  Uses <strong>{providerLabel[ai.settings.provider]}</strong>. You&apos;ll receive an
                  approximate body-fat % range, honest spot-reduction guidance, a live 3D map of
                  priority muscle groups, matched <strong>{gym.activeProfile.name}</strong> exercises
                  with GIF demos, and a full cuisine-specific meal plan.
                </p>
              </div>
            ) : (
              <>
                {/* Top Summary + Body Fat % */}
                <div className="rounded-2xl border border-[#E4E1DA] bg-white p-5">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                      <div className="text-[10px] font-semibold uppercase tracking-wider text-[#8C887F]">
                        Visual Body-Fat Estimate · Confidence: {physiqueResult.confidence}
                      </div>
                      <div className="mt-1 flex items-baseline gap-3">
                        <span className="font-display text-4xl font-bold tabular-nums text-[#C83223]">
                          {physiqueResult.bodyFatEstimateRange}
                        </span>
                        <span className="rounded-full bg-[#F6F5F1] px-2.5 py-0.5 text-xs font-semibold text-[#141413]">
                          {physiqueResult.physiqueCategory}
                        </span>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={sendPhysiqueToBuilder}
                      className="inline-flex items-center gap-1.5 rounded-full bg-[#141413] px-4 py-2 text-xs font-semibold text-white hover:bg-[#206A4B]"
                    >
                      Build Plan For These Areas
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <p className="mt-3 text-xs leading-relaxed text-[#4C4943]">
                    {physiqueResult.assessmentSummary}
                  </p>

                  {/* Spot-Reduction Honesty Banner */}
                  <div className="mt-3 rounded-xl border border-[#E9F1F7] bg-[#E9F1F7]/65 p-3 text-xs leading-relaxed text-[#1F496B]">
                    <strong>Science Check (Spot Reduction):</strong>{' '}
                    {physiqueResult.spotReductionReality}
                  </div>

                  {/* Daily Targets */}
                  <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-6">
                    {[
                      ['Calories', `${physiqueResult.dailyTargets.calories}`, 'kcal'],
                      ['Protein', `${physiqueResult.dailyTargets.proteinG}g`, 'daily'],
                      ['Carbs', `${physiqueResult.dailyTargets.carbsG}g`, 'daily'],
                      ['Fats', `${physiqueResult.dailyTargets.fatG}g`, 'daily'],
                      ['Fiber', `${physiqueResult.dailyTargets.fiberG}g`, 'daily'],
                      ['Steps', physiqueResult.dailyTargets.stepsPerDay, '/ day'],
                    ].map(([k, v, sub]) => (
                      <div key={k} className="rounded-xl bg-[#FAF9F6] p-2.5 text-center">
                        <div className="text-[9.5px] font-semibold uppercase text-[#8C887F]">{k}</div>
                        <div className="mt-0.5 font-mono-num text-sm font-bold text-[#141413]">{v}</div>
                        <div className="text-[9px] text-[#8C887F]">{sub}</div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* 3D Body Focus Map + Priority Areas */}
                <div className="grid gap-4 md:grid-cols-12">
                  <div className="md:col-span-5">
                    <BodyMap3D
                      primaryMuscles={physiqueResult.focusAreas
                        .map((f) => f.muscleId)
                        .filter((m): m is MuscleId => Boolean(MUSCLE_MAP[m]))}
                      compact
                    />
                  </div>
                  <div className="space-y-2.5 md:col-span-7">
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-[#8C887F]">
                      Priority Areas to Shape & Strengthen
                    </div>
                    {physiqueResult.focusAreas.map((area, i) => (
                      <div key={i} className="rounded-xl border border-[#E4E1DA] bg-white p-3.5">
                        <div className="flex items-center gap-2">
                          <span className="h-2 w-2 rounded-full bg-[#C83223]" />
                          <span className="font-display text-sm font-bold text-[#141413]">
                            {area.label}
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-[#5B5852]">{area.why}</p>
                        <p className="mt-1 text-[11px] font-medium text-[#141413]">
                          Action: {area.howToAddress}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Matched HelpMeRip Exercises */}
                <div className="rounded-2xl border border-[#E4E1DA] bg-white p-4">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-[#8C887F]">
                    Recommended Exercises (Matched to {gym.activeProfile.name})
                  </div>
                  <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
                    {physiqueResult.recommendedExerciseIds
                      .map((id) => EXERCISE_MAP[id])
                      .filter((ex): ex is Exercise => Boolean(ex))
                      .map((ex) => (
                        <button
                          key={ex.id}
                          type="button"
                          onClick={() => onOpenExercise(ex)}
                          className="group flex items-center gap-3 rounded-xl border border-[#E4E1DA] bg-[#FAF9F6] p-2 text-left transition hover:border-[#C83223] hover:bg-white"
                        >
                          <img
                            src={ex.gifPath}
                            alt={ex.name}
                            className="h-12 w-16 shrink-0 rounded-lg border border-[#E4E1DA] object-cover"
                          />
                          <div className="min-w-0">
                            <div className="truncate font-display text-xs font-bold text-[#141413] group-hover:text-[#C83223]">
                              {ex.name}
                            </div>
                            <div className="text-[10px] capitalize text-[#6B6760]">
                              {ex.equipment} · {ex.recommendedReps}
                            </div>
                          </div>
                        </button>
                      ))}
                  </div>
                </div>

                {/* Cuisine-Matched Meal Plan (₹100 Student vs Exclusive) */}
                <div className="rounded-2xl border border-[#E4E1DA] bg-white p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Utensils className="h-4 w-4 text-[#206A4B]" />
                      <h3 className="font-display text-lg font-bold text-[#141413]">
                        {cuisine} Meal Plan ·{' '}
                        {budget === 'budget-100'
                          ? 'Student Budget (≤ ₹100/meal)'
                          : budget === 'exclusive'
                            ? 'Exclusive Performance Menu'
                            : 'Everyday Balanced'}
                      </h3>
                    </div>
                  </div>
                  <div className="mt-3 grid gap-3 sm:grid-cols-2">
                    {physiqueResult.mealPlan.map((meal, idx) => (
                      <div key={idx} className="rounded-xl border border-[#E4E1DA] bg-[#FAF9F6] p-3.5">
                        <div className="flex items-start justify-between gap-2">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-[#206A4B]">
                            {meal.slot}
                          </span>
                          <span className="rounded-full bg-white px-2 py-0.5 font-mono-num text-[10px] font-bold text-[#141413] ring-1 ring-[#E4E1DA]">
                            {meal.approxCostInr}
                          </span>
                        </div>
                        <div className="mt-1 font-display text-sm font-bold text-[#141413]">
                          {meal.name}
                        </div>
                        <div className="mt-1.5 flex flex-wrap gap-1.5 font-mono-num text-[10px]">
                          <span className="rounded bg-[#FCECE9] px-1.5 py-0.5 font-semibold text-[#9E2216]">
                            {meal.proteinG}g P
                          </span>
                          <span className="rounded bg-[#E9F1F7] px-1.5 py-0.5 text-[#2C5F8A]">
                            {meal.carbsG}g C
                          </span>
                          <span className="rounded bg-[#FBF2E6] px-1.5 py-0.5 text-[#8C500E]">
                            {meal.fatG}g F
                          </span>
                          <span className="rounded bg-[#E7F3ED] px-1.5 py-0.5 text-[#206A4B]">
                            {meal.fiberG}g Fiber
                          </span>
                          <span className="px-1 py-0.5 text-[#6B6760]">{meal.calories} kcal</span>
                        </div>
                        <ul className="mt-2 space-y-0.5 text-[11px] text-[#4C4943]">
                          {meal.ingredients.map((ing, j) => (
                            <li key={j}>· {ing}</li>
                          ))}
                        </ul>
                        <p className="mt-2 border-t border-[#E8E5DD] pt-1.5 text-[10.5px] text-[#6B6760]">
                          {meal.prepTip}
                        </p>
                      </div>
                    ))}
                  </div>
                  <p className="mt-4 text-[10.5px] text-[#8C887F]">{physiqueResult.disclaimer}</p>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* ==================== 2. GYM PHOTO SCANNER ==================== */}
      {toolTab === 'scanner' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="space-y-4 rounded-2xl border border-[#E4E1DA] bg-white p-5 lg:col-span-5">
            <h2 className="font-display text-xl font-bold text-[#141413]">
              Snap-a-Photo → My Gym Profile
            </h2>
            <p className="text-xs text-[#5B5852]">
              Upload 1–3 photos of any hotel, campus, apartment, or home gym. AI detects visible
              racks, benches, dumbbells, cables, and machines and saves a ready-to-use Gym Profile.
            </p>
            <label className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-[#D6D1C6] bg-[#FAF9F6] p-6 text-center hover:border-[#206A4B]">
              <input
                type="file"
                accept="image/*"
                multiple
                className="hidden"
                onChange={(e) => handleGymPhotosUpload(e.target.files)}
              />
              <Warehouse className="h-7 w-7 text-[#8C887F]" />
              <div className="mt-2 text-xs font-semibold text-[#141413]">
                Upload 1–3 Gym Photos
              </div>
              <div className="mt-0.5 text-[11px] text-[#8C887F]">
                {gymPhotos.length > 0 ? `${gymPhotos.length} photo(s) ready` : 'Racks, cable towers, DBs, machines'}
              </div>
            </label>
            {gymPhotos.length > 0 && (
              <div className="grid grid-cols-3 gap-2">
                {gymPhotos.map((src, i) => (
                  <img key={i} src={src} alt={`Gym ${i + 1}`} className="h-20 w-full rounded-lg object-cover" />
                ))}
              </div>
            )}
            <button
              type="button"
              disabled={busy}
              onClick={runGymScan}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#141413] px-4 py-3 text-xs font-bold text-white hover:bg-[#206A4B] disabled:opacity-60"
            >
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
              {busy ? 'Scanning Equipment…' : 'Detect Equipment From Photo(s)'}
            </button>
          </div>

          <div className="rounded-2xl border border-[#E4E1DA] bg-white p-5 lg:col-span-7">
            {!scanResult ? (
              <div className="flex h-full min-h-[260px] flex-col items-center justify-center text-center text-xs text-[#6B6760]">
                Detected gear will appear here for review before saving as a new Gym Profile.
              </div>
            ) : (
              <div className="space-y-4">
                <div>
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-[#206A4B]">
                    Equipment Detected
                  </div>
                  <p className="mt-1 text-xs text-[#4C4943]">{scanResult.summary}</p>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {scanResult.detectedGearIds.map((gid) => {
                    const checked = selectedScannedGear.includes(gid);
                    return (
                      <button
                        key={gid}
                        type="button"
                        onClick={() =>
                          setSelectedScannedGear((prev) =>
                            checked ? prev.filter((x) => x !== gid) : [...prev, gid],
                          )
                        }
                        className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium ${
                          checked
                            ? 'border-[#141413] bg-[#141413] text-white'
                            : 'border-[#E4E1DA] bg-[#FAF9F6] text-[#6B6760]'
                        }`}
                      >
                        {checked && <Check className="h-3 w-3" />}
                        {GEAR_LABEL_MAP[gid]}
                      </button>
                    );
                  })}
                </div>

                {scanResult.customGearDetected.length > 0 && (
                  <div className="rounded-xl bg-[#FAF9F6] p-3">
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-[#8C887F]">
                      Extra Custom Gear Detected
                    </div>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {scanResult.customGearDetected.map((c, idx) => (
                        <span
                          key={idx}
                          className="rounded-full bg-[#FCECE9] px-2.5 py-1 text-[11px] font-semibold text-[#9E2216]"
                        >
                          + {c.label} ({c.mapsTo})
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                <div className="flex flex-wrap gap-2 pt-2">
                  <input
                    type="text"
                    value={scannedGymName}
                    onChange={(e) => setScannedGymName(e.target.value)}
                    className="flex-1 rounded-xl border border-[#E4E1DA] bg-[#FAF9F6] px-3 py-2 text-xs font-semibold text-[#141413]"
                  />
                  <button
                    type="button"
                    onClick={saveScannedGymProfile}
                    className="rounded-xl bg-[#206A4B] px-4 py-2 text-xs font-bold text-white hover:bg-[#174e37]"
                  >
                    {scanSaved ? '✓ Saved to My Gym!' : 'Save as New Gym Profile'}
                  </button>
                  <button
                    type="button"
                    onClick={onOpenGymModal}
                    className="rounded-xl border border-[#E4E1DA] px-3 py-2 text-xs font-semibold text-[#141413]"
                  >
                    Open My Gym
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ==================== 3. FIX MY PLAN MUTATOR ==================== */}
      {toolTab === 'mutator' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="space-y-4 rounded-2xl border border-[#E4E1DA] bg-white p-5 lg:col-span-5">
            <h2 className="font-display text-xl font-bold text-[#141413]">
              Live Plan Mutator (No Chatbot)
            </h2>
            <p className="text-xs text-[#5B5852]">
              Pick a saved custom plan and state any real-world constraint — AI outputs exact JSON
              swaps using your <strong>{gym.activeProfile.name}</strong> gear.
            </p>
            <label className="block">
              <span className="text-[10px] font-semibold uppercase text-[#8C887F]">Target Plan</span>
              <select
                value={targetPlanId}
                onChange={(e) => setTargetPlanId(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[#E4E1DA] bg-[#FAF9F6] px-3 py-2 text-xs font-semibold text-[#141413]"
              >
                {plansSnapshot.length === 0 ? (
                  <option value="">No custom plans yet</option>
                ) : (
                  plansSnapshot.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))
                )}
              </select>
            </label>
            <textarea
              rows={4}
              value={constraint}
              onChange={(e) => setConstraint(e.target.value)}
              placeholder='e.g., "My left shoulder pinches on overhead press and barbell bench, and leg press is always taken. Trim workouts to 35 min."'
              className="w-full rounded-xl border border-[#E4E1DA] bg-[#FAF9F6] p-3 text-xs text-[#141413] placeholder:text-[#8C887F]"
            />
            <button
              type="button"
              disabled={busy || plansSnapshot.length === 0}
              onClick={runPlanMutator}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#C83223] px-4 py-3 text-xs font-bold text-white hover:bg-[#9E2216] disabled:opacity-50"
            >
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Wand2 className="h-4 w-4" />}
              {busy ? 'Computing Plan Patch…' : 'Generate Structured Plan Patch'}
            </button>
          </div>

          <div className="space-y-4 rounded-2xl border border-[#E4E1DA] bg-white p-5 lg:col-span-7">
            {!patchResult ? (
              <div className="flex h-full min-h-[260px] items-center justify-center text-center text-xs text-[#6B6760]">
                Proposed before/after swaps and edits will preview here before modifying your plan.
              </div>
            ) : (
              <>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-[#2C5F8A]">
                      Proposed Patch ({patchResult.operations.length} edits)
                    </div>
                    <p className="mt-1 text-xs text-[#4C4943]">{patchResult.summary}</p>
                  </div>
                  <button
                    type="button"
                    onClick={applyPlanPatch}
                    disabled={patchApplied}
                    className="rounded-full bg-[#206A4B] px-4 py-2 text-xs font-bold text-white disabled:opacity-70"
                  >
                    {patchApplied ? '✓ Applied — Check Plan Builder' : 'Apply Changes to Plan'}
                  </button>
                </div>

                <div className="divide-y divide-[#F0EEE8] rounded-xl border border-[#E4E1DA]">
                  {patchResult.operations.map((op, i) => (
                    <div key={i} className="p-3 text-xs">
                      <div className="flex items-center gap-2">
                        <span className="rounded bg-[#FCECE9] px-2 py-0.5 font-mono-num text-[10px] font-bold uppercase text-[#9E2216]">
                          {op.action}
                        </span>
                        <span className="font-semibold text-[#141413]">
                          Day {op.dayIndex + 1}
                          {op.newExerciseId && EXERCISE_MAP[op.newExerciseId]
                            ? ` → ${EXERCISE_MAP[op.newExerciseId].name}`
                            : ''}
                        </span>
                        {(op.sets || op.reps) && (
                          <span className="font-mono-num text-[11px] text-[#5B5852]">
                            {op.sets ?? ''} × {op.reps ?? ''}
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-[11px] text-[#6B6760]">{op.reason}</p>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* ==================== 4. VOICE COPILOT ==================== */}
      {toolTab === 'voice' && (
        <div className="mx-auto max-w-3xl space-y-4 rounded-2xl border border-[#E4E1DA] bg-white p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-xl font-bold text-[#141413]">
                Hands-Free Voice Gym Copilot
              </h2>
              <p className="text-xs text-[#5B5852]">
                Ask mid-workout with chalk on your hands — answers are grounded in{' '}
                <strong>{gym.activeProfile.name}</strong>.
              </p>
            </div>
            <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-[#5B5852]">
              <input
                type="checkbox"
                checked={speakOut}
                onChange={(e) => setSpeakOut(e.target.checked)}
                className="accent-[#C83223]"
              />
              <Volume2 className="h-3.5 w-3.5" />
              Speak reply
            </label>
          </div>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={toggleMic}
              className={`inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl transition ${
                listening
                  ? 'animate-pulse bg-[#C83223] text-white'
                  : 'bg-[#141413] text-white hover:bg-[#C83223]'
              }`}
              aria-label="Toggle voice input"
            >
              {listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
            </button>
            <input
              type="text"
              value={voiceQuery}
              onChange={(e) => setVoiceQuery(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && runVoiceCopilot()}
              placeholder='Try: "Leg press is occupied, give me a fast quad alternative"'
              className="flex-1 rounded-xl border border-[#E4E1DA] bg-[#FAF9F6] px-4 text-xs text-[#141413] focus:border-[#141413] focus:bg-white focus:outline-none"
            />
            <button
              type="button"
              disabled={busy}
              onClick={() => runVoiceCopilot()}
              className="rounded-xl bg-[#C83223] px-4 text-xs font-bold text-white hover:bg-[#9E2216] disabled:opacity-60"
            >
              {busy ? '…' : 'Ask'}
            </button>
          </div>

          {voiceResult && (
            <div className="space-y-3 rounded-2xl border border-[#E4E1DA] bg-[#FAF9F6] p-4">
              <p className="text-sm font-semibold text-[#141413]">{voiceResult.spokenAnswer}</p>
              <div className="text-xs text-[#C83223]">
                <strong>Cue:</strong> {voiceResult.quickCue}
              </div>
              <div className="grid gap-2 sm:grid-cols-3">
                {voiceResult.recommendedExerciseIds
                  .map((id) => EXERCISE_MAP[id])
                  .filter((ex): ex is Exercise => Boolean(ex))
                  .map((ex) => (
                    <button
                      key={ex.id}
                      type="button"
                      onClick={() => onOpenExercise(ex)}
                      className="flex items-center gap-2 rounded-xl border border-[#E4E1DA] bg-white p-2 text-left hover:border-[#C83223]"
                    >
                      <img src={ex.gifPath} alt={ex.name} className="h-10 w-14 rounded object-cover" />
                      <div className="min-w-0">
                        <div className="truncate text-[11px] font-bold text-[#141413]">{ex.name}</div>
                        <div className="inline-flex items-center gap-1 text-[10px] text-[#C83223]">
                          <Play className="h-2.5 w-2.5" /> GIF
                        </div>
                      </div>
                    </button>
                  ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ==================== 5. ON-DEVICE WEBCAM FORM CHECKER ==================== */}
      {toolTab === 'pose' && <FormCheckerPanel />}
    </div>
  );
}
