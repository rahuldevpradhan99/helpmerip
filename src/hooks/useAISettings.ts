import { useEffect, useState } from 'react';
import type { AIProvider, AISettings } from '../types';

const STORAGE_KEY = 'helpmerip_ai_settings_v1';

export const DEFAULT_AI_SETTINGS: AISettings = {
  provider: 'puter',
  puterModel: 'gpt-4o-mini',
  geminiKey: '',
  geminiModel: 'gemini-2.5-flash',
  openaiBaseUrl: 'https://api.openai.com/v1',
  openaiKey: '',
  openaiModel: 'gpt-4o-mini',
};

function loadAISettings(): AISettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<AISettings>;
      return { ...DEFAULT_AI_SETTINGS, ...parsed };
    }
  } catch {
    // Ignore storage issues
  }
  return DEFAULT_AI_SETTINGS;
}

export function useAISettings() {
  const [settings, setSettings] = useState<AISettings>(loadAISettings);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
    } catch {
      // Ignore quota issues
    }
  }, [settings]);

  const updateSettings = (patch: Partial<AISettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  };

  const setProvider = (provider: AIProvider) => updateSettings({ provider });

  const isConfigured =
    settings.provider === 'puter' ||
    (settings.provider === 'gemini' && settings.geminiKey.trim().length > 8) ||
    (settings.provider === 'openai' &&
      settings.openaiKey.trim().length > 8 &&
      settings.openaiBaseUrl.trim().length > 8);

  return {
    settings,
    updateSettings,
    setProvider,
    isConfigured,
  };
}

export type AISettingsStore = ReturnType<typeof useAISettings>;
