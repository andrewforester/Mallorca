import { ATTACK_S, EMOTIONS, NEGATIVE, POSITIVE, massOf, noEmotions } from './emotions.ts';
import type { Emotion, Emotions } from './emotions.ts';
import { RELEASE_S } from './tension.ts';

type Masses = Readonly<Record<Emotion, number>>;

export interface Borne {
  good: number;
  bad: number;
}

export interface Account {
  landed: Masses;
  pending: Masses;
  releasing: Masses;
  borne: Borne;
}

export interface Closed {
  landed: Masses;
  pending: Masses;
  account: Account;
}

const none: Masses = noEmotions();
const feltOf = (mass: number): number => 1 - Math.exp(-mass);
const each = (f: (e: Emotion) => number): Masses =>
  Object.fromEntries(EMOTIONS.map((e) => [e, f(e)])) as Record<Emotion, number>;
const shareOf = (now: number, before: number): number =>
  before <= 0 ? 1 : Math.min(1, Math.max(0, now / before));

export const DASHED_S = 0.5;

export const NO_ACCOUNT: Account = {
  landed: none,
  pending: none,
  releasing: none,
  borne: { good: 0, bad: 0 },
};

export const union = (a: number, b: number): number => 1 - (1 - a) * (1 - b);

export const remainder = (value: number, borne: number): number =>
  borne >= value ? 0 : 1 - (1 - value) / (1 - borne);

export function book(a: Account, emotion: Emotion, amount: number): Account {
  return { ...a, pending: { ...a.pending, [emotion]: a.pending[emotion] + massOf(amount) } };
}

export function bear(a: Account, value: number): Account {
  const { good, bad } = a.borne;
  const borne = value < 0 ? { good, bad: union(bad, -value) } : { good: union(good, value), bad };
  return { ...a, borne };
}

function keep(a: Account, share: (e: Emotion) => number): Account {
  return {
    ...a,
    landed: each((e) => a.landed[e] * share(e)),
    pending: each((e) => a.pending[e] * share(e)),
    releasing: each((e) => a.releasing[e] + a.landed[e] * (1 - share(e))),
  };
}

export function turn(a: Account, before: number, after: number): Account {
  const good = shareOf(after, before);
  const bad = shareOf(1 - after, 1 - before);
  const kept = keep(a, (e) => (POSITIVE.has(e) ? good : NEGATIVE.has(e) ? bad : 1));
  return { ...kept, borne: { good: a.borne.good * good, bad: a.borne.bad * bad } };
}

export function stepAccount(a: Account, dt: number, halfLife: (e: Emotion) => number): Account {
  const rest = 0.5 ** (dt / ATTACK_S);
  const fade = (e: Emotion): number => 0.5 ** (dt / (POSITIVE.has(e) ? DASHED_S : RELEASE_S));
  const faded = (value: number, share: number): number =>
    Math.max(0, -Math.log(1 - feltOf(value) * share));
  return {
    ...a,
    landed: each((e) => faded(a.landed[e] + a.pending[e] * (1 - rest), 0.5 ** (dt / halfLife(e)))),
    pending: each((e) => a.pending[e] * rest),
    releasing: each((e) => faded(a.releasing[e], fade(e))),
  };
}

export function closeAccount(a: Account, won: boolean, realized: number): Closed {
  const share = (e: Emotion): number => {
    if (POSITIVE.has(e)) return won && e !== 'hope' ? 1 : 0;
    if (won) return 0;
    return e === 'anger' ? realized : 1;
  };
  const kept = keep(a, share);
  return {
    landed: kept.landed,
    pending: kept.pending,
    account: { ...NO_ACCOUNT, releasing: kept.releasing },
  };
}

export function withAccount(emotions: Emotions, a: Account): Emotions {
  return each((e) => union(emotions[e], feltOf(a.landed[e] + a.releasing[e])));
}

export const heldAnger = (a: Account): number => feltOf(a.landed.anger + a.releasing.anger);
