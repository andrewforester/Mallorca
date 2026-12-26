import { EMOTIONS, PERSONALITIES } from '../../src/emotion/index.ts';
import type { Emotion, Pad, PersonalityKey } from '../../src/emotion/index.ts';

export interface SandboxQuery {
  character?: PersonalityKey;
  emotions?: Partial<Record<Emotion, number>>;
  mood?: Pad;
  mask?: number | 'own';
}

const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));

const isEmotion = (name: string): name is Emotion => (EMOTIONS as readonly string[]).includes(name);

function emotionsOf(text: string): Partial<Record<Emotion, number>> {
  const out: Partial<Record<Emotion, number>> = {};
  for (const part of text.split(',')) {
    const [name = '', value = ''] = part.split(':');
    const level = Number(value);
    if (isEmotion(name) && value !== '' && Number.isFinite(level)) out[name] = clamp(level, 0, 1);
  }
  return out;
}

function moodOf(text: string): Pad | null {
  const [p, a, d, ...rest] = text.split(',').map((v) => (v === '' ? NaN : Number(v)));
  const axes = [p, a, d].filter((v): v is number => v !== undefined && Number.isFinite(v));
  if (axes.length !== 3 || rest.length > 0) return null;
  return [clamp(axes[0]!, -1, 1), clamp(axes[1]!, -1, 1), clamp(axes[2]!, -1, 1)];
}

function maskOf(text: string): number | 'own' | null {
  if (text === 'own') return 'own';
  const level = Number(text);
  return text !== '' && Number.isFinite(level) ? clamp(level, 0, 1) : null;
}

export function queryOf(search: string): SandboxQuery {
  const params = new URLSearchParams(search);
  const query: SandboxQuery = {};
  const character = params.get('character');
  if (character !== null && character in PERSONALITIES) {
    query.character = character as PersonalityKey;
  }
  const emotions = params.get('emotions');
  if (emotions !== null) query.emotions = emotionsOf(emotions);
  const mood = moodOf(params.get('mood') ?? '');
  if (mood !== null) query.mood = mood;
  const mask = maskOf(params.get('mask') ?? '');
  if (mask !== null) query.mask = mask;
  return query;
}
