import { useEffect, useMemo, useState } from 'react';
import type { Equipment, GearItemId, GymProfile } from '../types';
import {
  canDoExerciseWithGear,
  DEFAULT_GYM_PROFILES,
  deriveEquipmentTypes,
  getMissingGear,
} from '../data/equipment';

const STORAGE_KEY = 'helpmerip_gym_profiles_v1';

interface StoredState {
  profiles: GymProfile[];
  activeId: string;
  filterSiteToGym: boolean;
}

function loadState(): StoredState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as StoredState;
      if (Array.isArray(parsed.profiles) && parsed.profiles.length > 0) {
        return {
          profiles: parsed.profiles,
          activeId: parsed.activeId || parsed.profiles[0].id,
          filterSiteToGym: Boolean(parsed.filterSiteToGym),
        };
      }
    }
  } catch {
    // Ignore storage issues
  }
  return {
    profiles: DEFAULT_GYM_PROFILES,
    activeId: DEFAULT_GYM_PROFILES[0].id,
    filterSiteToGym: false,
  };
}

export function useGymEquipment() {
  const [state, setState] = useState<StoredState>(loadState);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore quota errors
    }
  }, [state]);

  const activeProfile = useMemo(
    () => state.profiles.find((p) => p.id === state.activeId) ?? state.profiles[0],
    [state.profiles, state.activeId],
  );

  const ownedItemSet = useMemo(
    () => new Set<GearItemId>(activeProfile.items),
    [activeProfile.items],
  );

  const equipmentTypes = useMemo(
    () => deriveEquipmentTypes(activeProfile),
    [activeProfile],
  );

  const selectProfile = (id: string) => {
    setState((prev) => ({ ...prev, activeId: id }));
  };

  const setFilterSiteToGym = (val: boolean) => {
    setState((prev) => ({ ...prev, filterSiteToGym: val }));
  };

  const toggleGearItem = (itemId: GearItemId) => {
    setState((prev) => ({
      ...prev,
      profiles: prev.profiles.map((p) => {
        if (p.id !== prev.activeId) return p;
        const has = p.items.includes(itemId);
        return {
          ...p,
          items: has ? p.items.filter((x) => x !== itemId) : [...p.items, itemId],
        };
      }),
    }));
  };

  const setProfileItems = (items: GearItemId[]) => {
    setState((prev) => ({
      ...prev,
      profiles: prev.profiles.map((p) => (p.id === prev.activeId ? { ...p, items } : p)),
    }));
  };

  const addCustomGear = (label: string, mapsTo: Equipment, notes?: string) => {
    const clean = label.trim();
    if (!clean) return;
    setState((prev) => ({
      ...prev,
      profiles: prev.profiles.map((p) => {
        if (p.id !== prev.activeId) return p;
        return {
          ...p,
          customItems: [
            ...p.customItems,
            {
              id: `custom_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
              label: clean,
              mapsTo,
              notes: notes?.trim() || undefined,
            },
          ],
        };
      }),
    }));
  };

  const removeCustomGear = (customId: string) => {
    setState((prev) => ({
      ...prev,
      profiles: prev.profiles.map((p) => {
        if (p.id !== prev.activeId) return p;
        return {
          ...p,
          customItems: p.customItems.filter((c) => c.id !== customId),
        };
      }),
    }));
  };

  const createProfile = (name: string, copyFromActive = true) => {
    const clean = name.trim();
    if (!clean) return;
    const newId = `gym_${Date.now().toString(36)}`;
    const base = copyFromActive ? activeProfile : DEFAULT_GYM_PROFILES[4];
    const nextProfile: GymProfile = {
      id: newId,
      name: clean,
      items: [...base.items],
      customItems: [...base.customItems],
    };
    setState((prev) => ({
      ...prev,
      profiles: [...prev.profiles, nextProfile],
      activeId: newId,
    }));
  };

  const renameActiveProfile = (name: string) => {
    setState((prev) => ({
      ...prev,
      profiles: prev.profiles.map((p) => (p.id === prev.activeId ? { ...p, name } : p)),
    }));
  };

  const deleteProfile = (id: string) => {
    setState((prev) => {
      if (prev.profiles.length <= 1) return prev;
      const next = prev.profiles.filter((p) => p.id !== id);
      return {
        ...prev,
        profiles: next,
        activeId: prev.activeId === id ? next[0].id : prev.activeId,
      };
    });
  };

  const createProfileWithItems = (
    name: string,
    items: GearItemId[],
    customItems: { label: string; mapsTo: Equipment; notes?: string }[],
  ) => {
    const clean = name.trim();
    if (!clean) return;
    const newId = `gym_${Date.now().toString(36)}`;
    const nextProfile: GymProfile = {
      id: newId,
      name: clean,
      items: [...items],
      customItems: customItems.map((c, idx) => ({
        id: `custom_${Date.now().toString(36)}_${idx}`,
        label: c.label,
        mapsTo: c.mapsTo,
        notes: c.notes,
      })),
    };
    setState((prev) => ({
      ...prev,
      profiles: [...prev.profiles, nextProfile],
      activeId: newId,
    }));
  };

  return {
    profiles: state.profiles,
    activeProfile,
    ownedItemSet,
    equipmentTypes,
    filterSiteToGym: state.filterSiteToGym,
    selectProfile,
    setFilterSiteToGym,
    toggleGearItem,
    setProfileItems,
    addCustomGear,
    removeCustomGear,
    createProfile,
    createProfileWithItems,
    renameActiveProfile,
    deleteProfile,
    canDoExercise: (exerciseId: string) => canDoExerciseWithGear(exerciseId, ownedItemSet),
    missingGearFor: (exerciseId: string) => getMissingGear(exerciseId, ownedItemSet),
  };
}

export type GymEquipmentStore = ReturnType<typeof useGymEquipment>;
