import { useEffect, useState } from 'react';
import {
  Crosshair,
  BookOpen,
  Trophy,
  FileSpreadsheet,
  Compass,
  Search,
  SlidersHorizontal,
  Warehouse,
  Sparkles,
} from 'lucide-react';
import type { Exercise, MuscleId, NavTab } from './types';
import { useGymEquipment } from './hooks/useGymEquipment';
import { useAISettings } from './hooks/useAISettings';
import { BodyMapExplorer } from './components/BodyMapExplorer';
import { EncyclopediaView } from './components/EncyclopediaView';
import { CoachProgramsView } from './components/CoachProgramsView';
import { CustomPlanBuilderView } from './components/CustomPlanBuilderView';
import { AIStudioView } from './components/AIStudioView';
import { SheetsDatabaseView } from './components/SheetsDatabaseView';
import { FoundationsView } from './components/FoundationsView';
import { ExerciseDetailModal } from './components/ExerciseDetailModal';
import { CommandSearchModal } from './components/CommandSearchModal';
import { GymInventoryModal } from './components/GymInventoryModal';

const NAV_ITEMS: { id: NavTab; label: string; icon: typeof Crosshair }[] = [
  { id: 'bodymap', label: 'Body Map', icon: Crosshair },
  { id: 'encyclopedia', label: 'Directory', icon: BookOpen },
  { id: 'programs', label: 'Programs', icon: Trophy },
  { id: 'builder', label: 'Builder', icon: SlidersHorizontal },
  { id: 'ai', label: 'AI Studio', icon: Sparkles },
  { id: 'sheets', label: 'Sheets', icon: FileSpreadsheet },
  { id: 'foundations', label: 'Basics', icon: Compass },
];

export function App() {
  const [activeTab, setActiveTab] = useState<NavTab>('bodymap');
  const [selectedMuscle, setSelectedMuscle] = useState<MuscleId>('chest');
  const [encyclopediaInitialMuscle, setEncyclopediaInitialMuscle] = useState<MuscleId | 'all'>('all');
  const [activeExercise, setActiveExercise] = useState<Exercise | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [gymModalOpen, setGymModalOpen] = useState(false);
  const gym = useGymEquipment();
  const ai = useAISettings();

  // Cmd+K / Ctrl+K quick jump
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const jumpToMuscle = (id: MuscleId) => {
    setSelectedMuscle(id);
    setActiveTab('bodymap');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openEncyclopedia = (muscleId?: MuscleId) => {
    setEncyclopediaInitialMuscle(muscleId ?? 'all');
    setActiveTab('encyclopedia');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#F6F5F1] text-[#141413]">
      {/* Sticky Minimalist Header */}
      <header className="sticky top-0 z-40 border-b border-[#E4E1DA] bg-[#F6F5F1]/92 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between gap-4 px-4 sm:px-6">
          {/* Brand */}
          <button
            type="button"
            onClick={() => setActiveTab('bodymap')}
            className="flex shrink-0 items-center gap-2.5 text-left"
          >
            <svg viewBox="0 0 32 32" className="h-8 w-8" aria-hidden="true">
              <rect width="32" height="32" rx="9" fill="#141413" />
              <rect x="6" y="14.2" width="20" height="3.6" rx="1.8" fill="#F6F5F1" />
              <rect x="8.5" y="9.5" width="3.8" height="13" rx="1.2" fill="#C83223" />
              <rect x="19.7" y="9.5" width="3.8" height="13" rx="1.2" fill="#C83223" />
              <rect x="5.2" y="11.5" width="2.4" height="9" rx="1" fill="#F6F5F1" />
              <rect x="24.4" y="11.5" width="2.4" height="9" rx="1" fill="#F6F5F1" />
            </svg>
            <div className="leading-none">
              <span className="font-display text-lg font-bold tracking-tight text-[#141413]">
                HelpMeRip<span className="text-[#C83223]">.</span>
              </span>
              <span className="mt-0.5 hidden text-[10px] font-medium tracking-wide text-[#8C887F] sm:block">
                Atlas · Biomechanics · Programs
              </span>
            </div>
          </button>

          {/* Primary Nav */}
          <nav
            aria-label="Primary navigation"
            className="hidden items-center gap-1 rounded-full border border-[#E4E1DA] bg-white p-1 md:flex"
          >
            {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
              const active = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    if (id === 'encyclopedia') setEncyclopediaInitialMuscle('all');
                    setActiveTab(id);
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                    active
                      ? 'bg-[#141413] text-white'
                      : 'text-[#5B5852] hover:text-[#141413]'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {label}
                </button>
              );
            })}
          </nav>

          {/* My Gym Gear + Search */}
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => setGymModalOpen(true)}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                gym.filterSiteToGym
                  ? 'border-[#206A4B] bg-[#E7F3ED] text-[#206A4B]'
                  : 'border-[#E4E1DA] bg-white text-[#141413] hover:border-[#141413]'
              }`}
              title="Configure exact equipment available at your gym or home"
            >
              <Warehouse className="h-3.5 w-3.5" />
              <span className="hidden xl:inline">My Gym</span>
              <span className="font-mono-num text-[10px] opacity-80">
                {gym.activeProfile.items.length + gym.activeProfile.customItems.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              className="inline-flex items-center gap-2 rounded-full border border-[#E4E1DA] bg-white px-3 py-1.5 text-xs font-medium text-[#5B5852] transition hover:border-[#141413] hover:text-[#141413]"
            >
              <Search className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Search</span>
              <kbd className="hidden rounded border border-[#E4E1DA] bg-[#FAF9F6] px-1.5 py-0.5 font-mono-num text-[10px] text-[#8C887F] lg:inline">
                ⌘K
              </kbd>
            </button>
          </div>
        </div>

        {/* Mobile scrollable nav */}
        <div className="flex gap-1.5 overflow-x-auto border-t border-[#ECE9E2] px-4 py-2 md:hidden">
          {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => {
                  setActiveTab(id);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                  active
                    ? 'bg-[#141413] text-white'
                    : 'bg-white text-[#5B5852] ring-1 ring-[#E4E1DA]'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {label}
              </button>
            );
          })}
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-6 sm:px-6 md:py-8">
        {activeTab === 'bodymap' && (
          <BodyMapExplorer
            selectedMuscle={selectedMuscle}
            onSelectMuscle={setSelectedMuscle}
            onOpenExercise={setActiveExercise}
            onOpenEncyclopedia={openEncyclopedia}
            gym={gym}
            onOpenGymModal={() => setGymModalOpen(true)}
          />
        )}
        {activeTab === 'encyclopedia' && (
          <EncyclopediaView
            key={encyclopediaInitialMuscle}
            initialMuscle={encyclopediaInitialMuscle}
            onOpenExercise={setActiveExercise}
            gym={gym}
            onOpenGymModal={() => setGymModalOpen(true)}
          />
        )}
        {activeTab === 'programs' && (
          <CoachProgramsView onOpenExercise={setActiveExercise} />
        )}
        {activeTab === 'builder' && (
          <CustomPlanBuilderView
            onOpenExercise={setActiveExercise}
            gym={gym}
            onOpenGymModal={() => setGymModalOpen(true)}
          />
        )}
        {activeTab === 'ai' && (
          <AIStudioView
            gym={gym}
            ai={ai}
            onOpenExercise={setActiveExercise}
            onOpenGymModal={() => setGymModalOpen(true)}
            onJumpToBuilder={() => {
              setActiveTab('builder');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          />
        )}
        {activeTab === 'sheets' && <SheetsDatabaseView />}
        {activeTab === 'foundations' && <FoundationsView />}
      </main>

      {/* Minimal Footer */}
      <footer className="mt-12 border-t border-[#E4E1DA] bg-white">
        <div className="mx-auto flex max-w-[1440px] flex-col justify-between gap-4 px-4 py-6 text-xs text-[#6B6760] sm:flex-row sm:items-center sm:px-6">
          <div>
            <span className="font-display font-bold text-[#141413]">
              HelpMeRip<span className="text-[#C83223]">.</span>
            </span>{' '}
            — Free, ad-free biomechanics atlas, looping form demos, and evidence-based strength programming.
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <span>Programs attributed to original coaches & official hubs.</span>
            <span className="font-mono-num text-[#8C887F]">Zero trackers · Zero paywalls</span>
          </div>
        </div>
      </footer>

      {/* Exercise Detail Specimen Sheet Modal */}
      <ExerciseDetailModal
        exercise={activeExercise}
        onClose={() => setActiveExercise(null)}
        onSelectExercise={setActiveExercise}
        onJumpToMuscle={jumpToMuscle}
        gym={gym}
        onOpenGymModal={() => setGymModalOpen(true)}
      />

      {/* Global Gym Equipment Inventory Modal */}
      <GymInventoryModal
        open={gymModalOpen}
        onClose={() => setGymModalOpen(false)}
        gym={gym}
      />

      {/* Global Command Search */}
      <CommandSearchModal
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
        onPickExercise={setActiveExercise}
        onPickMuscle={jumpToMuscle}
        onNavigateTab={(tab) => {
          setActiveTab(tab);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
      />
    </div>
  );
}

export default App;
