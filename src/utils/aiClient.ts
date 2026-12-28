import type { AISettings } from '../types';

declare global {
  interface Window {
    puter?: {
      ai?: {
        chat: (
          prompt: string | Array<Record<string, unknown>>,
          optionsOrImage?: Record<string, unknown> | string | boolean,
          testMode?: boolean,
          options?: Record<string, unknown>,
        ) => Promise<unknown>;
      };
    };
  }
}

/** Compress user-uploaded image strictly in browser via Canvas (never touches a server) */
export async function compressImageToDataUrl(
  file: File,
  maxSide = 1024,
  quality = 0.82,
): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read image file.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image file.'));
      img.onload = () => {
        const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(String(reader.result));
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

function extractPuterText(res: unknown): string {
  if (typeof res === 'string') return res;
  if (res && typeof res === 'object') {
    const obj = res as {
      message?: { content?: string | Array<{ type?: string; text?: string }> };
      text?: string;
      toString?: () => string;
    };
    const content = obj.message?.content;
    if (typeof content === 'string') return content;
    if (Array.isArray(content)) {
      const joined = content
        .map((part) => (typeof part === 'object' && part?.text ? part.text : ''))
        .join('\n')
        .trim();
      if (joined) return joined;
    }
    if (typeof obj.text === 'string') return obj.text;
  }
  return String(res ?? '');
}

/** Robustly parse JSON even if the model wraps it in markdown fences or prose */
export function parseJsonResponse<T>(raw: string): T {
  const cleaned = raw
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  try {
    return JSON.parse(cleaned) as T;
  } catch {
    const firstBrace = cleaned.indexOf('{');
    const lastBrace = cleaned.lastIndexOf('}');
    if (firstBrace !== -1 && lastBrace > firstBrace) {
      return JSON.parse(cleaned.slice(firstBrace, lastBrace + 1)) as T;
    }
    throw new Error('The AI did not return valid structured JSON. Please retry or switch models.');
  }
}

export interface AICallParams {
  settings: AISettings;
  systemPrompt: string;
  userPrompt: string;
  images?: string[]; // data URLs (data:image/jpeg;base64,...)
  jsonMode?: boolean;
}

export async function callUnifiedAI({
  settings,
  systemPrompt,
  userPrompt,
  images = [],
  jsonMode = false,
}: AICallParams): Promise<string> {
  if (settings.provider === 'puter') {
    if (!window.puter?.ai?.chat) {
      throw new Error(
        'Puter.js is still loading or blocked by an ad-blocker. Wait 2 seconds and retry, or switch to BYOK (Gemini / OpenAI) in AI Settings.',
      );
    }

    const content: Array<Record<string, unknown>> = [
      { type: 'text', text: userPrompt },
      ...images.map((url) => ({
        type: 'image_url',
        image_url: { url },
      })),
    ];

    const messages = [
      { role: 'system', content: systemPrompt },
      { role: 'user', content },
    ];

    try {
      const res = await window.puter.ai.chat(messages, {
        model: settings.puterModel || 'gpt-4o-mini',
        temperature: 0.3,
      });
      return extractPuterText(res);
    } catch (err) {
      // One graceful retry letting Puter pick its current default model
      try {
        const res = await window.puter.ai.chat(messages, { temperature: 0.3 });
        return extractPuterText(res);
      } catch {
        const msg = err instanceof Error ? err.message : 'Puter.js request failed.';
        throw new Error(`Puter.js error: ${msg}`);
      }
    }
  }

  if (settings.provider === 'gemini') {
    const key = settings.geminiKey.trim();
    if (!key) throw new Error('Enter your Gemini API key in AI Settings (stored locally in your browser).');
    const model = settings.geminiModel.trim() || 'gemini-2.5-flash';

    const parts: Array<Record<string, unknown>> = [{ text: `${systemPrompt}\n\n${userPrompt}` }];
    for (const dataUrl of images) {
      const match = dataUrl.match(/^data:([^;]+);base64,(.+)$/);
      if (match) {
        parts.push({
          inlineData: {
            mimeType: match[1],
            data: match[2],
          },
        });
      }
    }

    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      model,
    )}:generateContent?key=${encodeURIComponent(key)}`;

    const body: Record<string, unknown> = {
      contents: [{ role: 'user', parts }],
      generationConfig: {
        temperature: 0.3,
        ...(jsonMode ? { responseMimeType: 'application/json' } : {}),
      },
    };

    const resp = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });

    if (!resp.ok) {
      const errText = await resp.text().catch(() => '');
      throw new Error(`Gemini API ${resp.status}: ${errText.slice(0, 220) || 'Request failed'}`);
    }

    const data = (await resp.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const text = data.candidates?.[0]?.content?.parts?.map((p) => p.text ?? '').join('\n') ?? '';
    if (!text) throw new Error('Gemini returned an empty response.');
    return text;
  }

  // OpenAI-compatible (OpenAI, OpenRouter, Groq, Ollama, LM Studio)
  const key = settings.openaiKey.trim();
  const baseUrl = settings.openaiBaseUrl.trim().replace(/\/+$/, '');
  if (!key || !baseUrl) {
    throw new Error('Configure your OpenAI-compatible Base URL and API Key in AI Settings.');
  }

  const userContent: Array<Record<string, unknown>> = [
    { type: 'text', text: userPrompt },
    ...images.map((url) => ({
      type: 'image_url',
      image_url: { url },
    })),
  ];

  const resp = await fetch(`${baseUrl}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${key}`,
    },
    body: JSON.stringify({
      model: settings.openaiModel.trim() || 'gpt-4o-mini',
      temperature: 0.3,
      ...(jsonMode ? { response_format: { type: 'json_object' } } : {}),
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: images.length > 0 ? userContent : userPrompt },
      ],
    }),
  });

  if (!resp.ok) {
    const errText = await resp.text().catch(() => '');
    throw new Error(`API ${resp.status}: ${errText.slice(0, 220) || 'Request failed'}`);
  }

  const data = (await resp.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const text = data.choices?.[0]?.message?.content ?? '';
  if (!text) throw new Error('Model returned an empty response.');
  return text;
}
