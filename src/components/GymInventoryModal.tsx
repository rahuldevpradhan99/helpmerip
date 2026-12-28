import { useEffect, useState } from 'react';
import { X, Plus, Trash2, Check, Dumbbell, Warehouse } from 'lucide-react';
import type { Equipment } from '../types';
import {
  ALL_GEAR_IDS,
  countAvailableExercises,
  GEAR_CATALOG,
  GEAR_CATEGORIES,
} from '../data/equipment';
import { EXERCISES } from '../data/exercises';
import type { GymEquipmentStore } from '../hooks/useGymEquipment';

interface GymInventoryModalProps {
  open: boolean;
  onClose: () => void;
  gym: GymEquipmentStore;
}

const CUSTOM_SUGGESTIONS: { label: string; mapsTo: Equipment }[] = [
  { label: 'Smith Machine', mapsTo: 'machine' },
  { label: 'Kettlebells', mapsTo: 'dumbbells' },
  { label: 'Resistance Bands', mapsTo: 'cables' },
  { label: 'TRX / Suspension Straps', mapsTo: 'bodyweight' },
  { label: 'Trap / Hex Bar', mapsTo: 'barbell' },
  { label: 'Weighted Vest', mapsTo: 'bodyweight' },
  { label: 'Hack Squat Machine', mapsTo: 'machine' },
  { label: 'EZ-Curl Bar', mapsTo: 'barbell' },
];

export function GymInventoryModal({ open, onClose, gym }: GymInventoryModalProps) {
  const [newProfileName, setNewProfileName] = useState('');
  const [customLabel, setCustomLabel] = useState('');
  const [customCategory, setCustomCategory] = useState<Equipment>('dumbbells');
  const [customNotes, setCustomNotes] = useState('');

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const availableCount = countAvailableExercises(EXERCISES, gym.ownedItemSet);

  const handleAddCustom = () => {
    if (!customLabel.trim()) return;
    gym.addCustomGear(customLabel, customCategory, customNotes);
    setCustomLabel('');
    setCustomNotes('');
  };

  const handleCreateProfile = () => {
    if (!newProfileName.trim()) return;
    gym.createProfile(newProfileName, true);
    setNewProfileName('');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-[#141413]/50 p-4 backdrop-blur-[2px] md:p-8"
      onClick={onClose}
    >
      <div
        className="relative my-auto w-full max-w-4xl overflow-hidden rounded-3xl border border-[#DFDBD2] bg-[#FAF9F6] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-[#E4E1DA] bg-white px-6 py-5">
          <div>
            <div className="flex items-center gap-2 font-mono-num text-[10px] font-semibold uppercase tracking-wider text-[#206A4B]">
              <Warehouse className="h-3.5 w-3.5" />
              Saved Gym Profiles · Equipment Varies Gym to Gym
            </div>
            <h2 className="mt-1 font-display text-2xl font-bold tracking-tight text-[#141413]">
              My Equipment Inventory
            </h2>
            <p className="mt-1 text-xs text-[#5B5852]">
              Check exactly what your gym or home has — plus add any custom equipment like kettlebells,
              Smith machine, TRX, or bands. Saves automatically on your device.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#E4E1DA] bg-white text-[#5B5852] hover:border-[#141413] hover:text-[#141413]"
            aria-label="Close equipment inventory"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-5 p-6">
          {/* Gym Profile Switcher + Create Custom Gym */}
          <div className="rounded-2xl border border-[#E4E1DA] bg-white p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[#8C887F]">
                Gym Profiles ({gym.profiles.length})
              </span>
              <span className="rounded-full bg-[#E7F3ED] px-2.5 py-0.5 font-mono-num text-[11px] font-semibold text-[#206A4B]">
                Matches {availableCount} / {EXERCISES.length} exercises
              </span>
            </div>

            <div className="mt-3 flex flex-wrap gap-1.5">
              {gym.profiles.map((p) => {
                const active = p.id === gym.activeProfile.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => gym.selectProfile(p.id)}
                    className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                      active
                        ? 'border-[#141413] bg-[#141413] text-white'
                        : 'border-[#E4E1DA] bg-[#FAF9F6] text-[#5B5852] hover:border-[#141413] hover:text-[#141413]'
                    }`}
                  >
                    {p.name}
                    <span className={`ml-1.5 font-mono-num text-[10px] ${active ? 'text-[#CFCBC1]' : 'text-[#8C887F]'}`}>
                      {p.items.length + p.customItems.length}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Active profile edit + create new */}
            <div className="mt-3 grid gap-2 border-t border-[#F0EEE8] pt-3 sm:grid-cols-12">
              <div className="flex items-center gap-2 sm:col-span-6">
                <input
                  type="text"
                  value={gym.activeProfile.name}
                  onChange={(e) => gym.renameActiveProfile(e.target.value)}
                  className="flex-1 rounded-xl border border-[#E4E1DA] bg-[#FAF9F6] px-3 py-1.5 text-xs font-semibold text-[#141413] focus:border-[#141413] focus:bg-white focus:outline-none"
                  aria-label="Rename active gym profile"
                />
                {!gym.activeProfile.isBuiltIn && gym.profiles.length > 1 && (
                  <button
                    type="button"
                    onClick={() => gym.deleteProfile(gym.activeProfile.id)}
                    className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-[#E4E1DA] text-[#8C887F] hover:border-[#C83223] hover:text-[#C83223]"
                    title="Delete custom gym profile"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>

              <div className="flex gap-2 sm:col-span-6">
                <input
                  type="text"
                  value={newProfileName}
                  onChange={(e) => setNewProfileName(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleCreateProfile()}
                  placeholder="Save new gym (e.g., Campus Gym)"
                  className="flex-1 rounded-xl border border-[#E4E1DA] bg-[#FAF9F6] px-3 py-1.5 text-xs text-[#141413] placeholder:text-[#8C887F] focus:border-[#141413] focus:bg-white focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleCreateProfile}
                  className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-[#141413] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#206A4B]"
                >
                  <Plus className="h-3.5 w-3.5" />
                  New
                </button>
              </div>
            </div>

            {/* Global Site Filter Toggle */}
            <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-[#F0EEE8] pt-3">
              <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-[#141413]">
                <input
                  type="checkbox"
                  checked={gym.filterSiteToGym}
                  onChange={(e) => gym.setFilterSiteToGym(e.target.checked)}
                  className="h-4 w-4 rounded accent-[#206A4B]"
                />
                Filter Body Map & Encyclopedia to my active gym gear only
              </label>

              <div className="flex items-center gap-2 text-[11px]">
                <button
                  type="button"
                  onClick={() => gym.setProfileItems([...ALL_GEAR_IDS])}
                  className="font-semibold text-[#206A4B] hover:underline"
                >
                  Select All
                </button>
                <span className="text-[#D4D0C6]">·</span>
                <button
                  type="button"
                  onClick={() => gym.setProfileItems([])}
                  className="font-semibold text-[#C83223] hover:underline"
                >
                  Clear All
                </button>
              </div>
            </div>
          </div>

          {/* 22 Specific Equipment Checklists */}
          <div className="grid gap-4 md:grid-cols-2">
            {GEAR_CATEGORIES.map((category) => {
              const items = GEAR_CATALOG.filter((g) => g.category === category);
              const selectedInCat = items.filter((g) => gym.ownedItemSet.has(g.id)).length;
              return (
                <div
                  key={category}
                  className="rounded-2xl border border-[#E4E1DA] bg-white p-4"
                >
                  <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-[#8C887F]">
                    <span>{category}</span>
                    <span className="font-mono-num text-[#141413]">
                      {selectedInCat}/{items.length}
                    </span>
                  </div>
                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    {items.map((item) => {
                      const on = gym.ownedItemSet.has(item.id);
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => gym.toggleGearItem(item.id)}
                          className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${
                            on
                              ? 'border-[#141413] bg-[#141413] text-white'
                              : 'border-[#E4E1DA] bg-[#FAF9F6] text-[#5B5852] hover:border-[#141413] hover:text-[#141413]'
                          }`}
                        >
                          {on && <Check className="h-3 w-3 shrink-0" />}
                          {item.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Add Your Own Custom Equipment */}
          <div className="rounded-2xl border border-[#E4E1DA] bg-white p-4">
            <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-[#8C887F]">
              <Dumbbell className="h-3.5 w-3.5 text-[#C83223]" />
              Add Custom Equipment (Anything Unique to Your Gym or Home)
            </div>

            <div className="mt-3 grid gap-2 sm:grid-cols-12">
              <input
                type="text"
                value={customLabel}
                onChange={(e) => setCustomLabel(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleAddCustom()}
                placeholder="e.g., Kettlebell 16kg, Smith Machine, TRX Straps..."
                className="rounded-xl border border-[#E4E1DA] bg-[#FAF9F6] px-3 py-2 text-xs text-[#141413] placeholder:text-[#8C887F] focus:border-[#141413] focus:bg-white focus:outline-none sm:col-span-5"
              />
              <select
                value={customCategory}
                onChange={(e) => setCustomCategory(e.target.value as Equipment)}
                className="rounded-xl border border-[#E4E1DA] bg-[#FAF9F6] px-2.5 py-2 text-xs font-medium text-[#141413] sm:col-span-3"
                aria-label="Closest equipment type"
              >
                <option value="dumbbells">Like Dumbbells / Free Weight</option>
                <option value="barbell">Like Barbell</option>
                <option value="cables">Like Cables / Bands</option>
                <option value="machine">Like Machine</option>
                <option value="bodyweight">Like Bodyweight</option>
              </select>
              <input
                type="text"
                value={customNotes}
                onChange={(e) => setCustomNotes(e.target.value)}
                placeholder="Weight/note (optional)"
                className="rounded-xl border border-[#E4E1DA] bg-[#FAF9F6] px-3 py-2 text-xs text-[#141413] placeholder:text-[#8C887F] focus:border-[#141413] focus:bg-white focus:outline-none sm:col-span-2"
              />
              <button
                type="button"
                onClick={handleAddCustom}
                className="inline-flex items-center justify-center gap-1 rounded-xl bg-[#C83223] px-3 py-2 text-xs font-semibold text-white hover:bg-[#9E2216] sm:col-span-2"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Item
              </button>
            </div>

            {/* Quick-add pills */}
            <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
              <span className="text-[10px] font-medium text-[#8C887F]">Quick add:</span>
              {CUSTOM_SUGGESTIONS.map((s) => (
                <button
                  key={s.label}
                  type="button"
                  onClick={() => gym.addCustomGear(s.label, s.mapsTo)}
                  className="rounded-full border border-dashed border-[#CFCBC1] bg-[#FAF9F6] px-2.5 py-0.5 text-[10px] font-medium text-[#5B5852] transition hover:border-[#C83223] hover:text-[#C83223]"
                >
                  + {s.label}
                </button>
              ))}
            </div>

            {/* Saved custom equipment chips */}
            {gym.activeProfile.customItems.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-2 border-t border-[#F0EEE8] pt-3">
                {gym.activeProfile.customItems.map((c) => (
                  <span
                    key={c.id}
                    className="inline-flex items-center gap-1.5 rounded-full bg-[#FCECE9] px-3 py-1 text-xs font-semibold text-[#9E2216]"
                  >
                    {c.label}
                    {c.notes && <span className="font-normal opacity-80">({c.notes})</span>}
                    <span className="rounded bg-white/70 px-1 text-[9px] uppercase text-[#5B5852]">
                      {c.mapsTo}
                    </span>
                    <button
                      type="button"
                      onClick={() => gym.removeCustomGear(c.id)}
                      className="ml-0.5 hover:text-[#141413]"
                      aria-label={`Remove ${c.label}`}
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>

          <div className="flex items-center justify-between pt-1">
            <span className="text-xs text-[#6B6760]">
              Plan Builder automatically avoids unchecked machines, benches, and racks.
            </span>
            <button
              type="button"
              onClick={onClose}
              className="rounded-full bg-[#141413] px-5 py-2 text-xs font-semibold text-white hover:bg-[#206A4B]"
            >
              Done — Save Equipment
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
