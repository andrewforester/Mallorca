import { saturate, smoothstep } from './emotions.ts';
import type { Emotions } from './emotions.ts';
import { impulsesOf } from './feelings.ts';
import type { Appraisal, Impulse } from './feelings.ts';
import type { Traits } from './personality.ts';
import { STAKE_BB, atStakeOf, leaningOf } from './tension.ts';
import type { Money, Prospect } from './tension.ts';

export { STAKE_BB } from './tension.ts';
export type { Money, Prospect } from './tension.ts';
export type { Appraisal, Impulse } from './feelings.ts';

export type ChatSignal =
  'tease' | 'compliment' | 'claimStrength' | 'claimWeakness' | 'mockBluff' | 'friendly';

export type TableEvent =
  | ({ kind: 'deal'; equity: number } & Money)
  | ({ kind: 'street'; equity: number; previousEquity?: number; cause?: Cause } & Money)
  | { kind: 'opponentBet'; sizeBb: number; equity: number; raise?: boolean; pressure?: number }
  | { kind: 'opponentCall' }
  | {
      kind: 'result';
      netBb: number;
      decided: Decided;
      lastEquity?: number;
      aggressor?: Aggressor;
      story?: readonly Portion[];
      pressedBb?: number;
    }
  | { kind: 'ownMove'; move: 'bet'; amountBb: number; potBb: number; equity: number }
  | { kind: 'chat'; signal: ChatSignal };

export type Cause = 'cards' | 'opponent' | 'reveal';

export interface Portion {
  chips: number;
  actual: number;
  known?: number;
}

export type Aggressor = 'her' | 'him';

export type Decided = 'showdown' | 'heFolded' | 'sheFolded';

export interface AppraisalContext {
  prospect: Prospect | null;
  pressure: number;
  traits: Traits;
}

export const PRESSURE_SCALE = 3;

export const scaled = (bb: number): number => saturate(Math.abs(bb) / STAKE_BB);

export const settled = (bb: number): number => Math.abs(bb) / (Math.abs(bb) + STAKE_BB);

const pct = (x: number): string => `${Math.round(x * 100)}%`;

const BLANK = {
  realized: true,
  resolved: 0,
  self: 0,
  opponent: 0,
  luck: 0,
  expected: 0,
  unexpected: 0,
};

type Judged = 'control' | 'robbed' | 'escaped' | 'borne';
type Axes = Omit<Appraisal, Judged> & Partial<Pick<Appraisal, Judged>>;

function deal(e: Extract<TableEvent, { kind: 'deal' }>): Axes {
  const value = 0.6 * smoothstep(0.6, 0.85, e.equity);
  return { ...BLANK, value, luck: 1, reason: `a starting hand, equity ${pct(e.equity)}` };
}

function street(e: Extract<TableEvent, { kind: 'street' }>): Axes | null {
  const before = e.previousEquity;
  if (before === undefined || e.cause === 'reveal') {
    return null;
  }
  const delta = e.equity - before;
  const his = e.cause === 'opponent';
  return {
    ...BLANK,
    value: delta * (0.3 + 0.7 * scaled(atStakeOf(e))),
    realized: !his,
    ...(his ? { opponent: 1 } : { luck: 1 }),
    resolved: Math.abs(delta),
    expected: before,
    reason: `equity ${pct(before)} to ${pct(e.equity)}${his ? ' after his move' : ''}`,
  };
}

export const USUAL_BET_BB = 2;

export const betWeight = (bb: number): number =>
  scaled(bb) * (bb ** 2 / (bb ** 2 + USUAL_BET_BB ** 2));

function surpriseOf(sizeBb: number, potBb: number, pressure: number): number {
  const over = potBb > 0 ? smoothstep(2, 6, sizeBb / potBb) : 0;
  return over * scaled(sizeBb) * Math.exp(-pressure / PRESSURE_SCALE);
}

function opponentBet(e: Extract<TableEvent, { kind: 'opponentBet' }>, c: AppraisalContext): Axes {
  const raised = e.pressure ?? c.pressure;
  const challenge = e.raise === true ? 0.5 * (1 + saturate(raised / PRESSURE_SCALE)) : 0;
  const welcome = smoothstep(0.85, 0.95, e.equity);
  const threat = 4 * e.equity * (1 - e.equity) * (1 - welcome) * (1 + challenge);
  return {
    ...BLANK,
    realized: false,
    opponent: 1,
    value: 0.6 * betWeight(e.sizeBb) * (welcome - threat),
    unexpected: surpriseOf(e.sizeBb, c.prospect?.potBb ?? 0, raised),
    control: leaningOf(c.traits.coping, e.equity),
    reason: `the opponent ${e.raise === true ? 'raises' : 'bets'} ${e.sizeBb} bb, her equity ${pct(e.equity)}`,
  };
}

const DRIVE = Math.log(3);
const logit = (p: number): number => Math.log(p / (1 - p));
const sigmoid = (x: number): number => 1 / (1 + Math.exp(-x));

export function shareOf(stance: number, aggressor?: Aggressor): number {
  const drive = aggressor === undefined ? 0 : aggressor === 'her' ? DRIVE : -DRIVE;
  return sigmoid(logit(Math.min(0.99, Math.max(0.01, stance))) + drive);
}

function heFolded(netBb: number, traits: Traits): Axes {
  const mine = shareOf(traits.coping, 'her');
  return {
    ...BLANK,
    value: settled(netBb),
    resolved: 1,
    self: mine,
    opponent: 1 - mine,
    reason: `he folded to her, she won ${Math.abs(netBb)} bb`,
  };
}

function sheFolded(netBb: number, belief: number, pressedBb: number): Axes {
  const pushed = 0.8 * scaled(pressedBb);
  const regret = 0.35 * smoothstep(0.35, 0.75, belief);
  const escaped = (1 - regret) * (1 - scaled(pressedBb)) ** 2;
  return {
    ...BLANK,
    opponent: 1,
    resolved: escaped,
    escaped,
    expected: belief,
    value: -settled(netBb) * (1 - (1 - regret) * (1 - pushed)),
    reason: `she folded, ${Math.abs(netBb)} bb gone, belief ${pct(belief)}`,
  };
}

interface Blame {
  expected: number;
  luck: number;
  robbed: number;
  fault: number;
}

const poorDecision = (known?: number): number =>
  known === undefined ? 1 : 1 - smoothstep(0.2, 0.6, known);

function blameOf(story: readonly Portion[], lost: boolean): Blame {
  const total = story.reduce((sum, p) => sum + p.chips, 0);
  const mean = (f: (p: Portion) => number): number =>
    story.reduce((sum, p) => sum + p.chips * f(p), 0) / total;
  const luck = (p: Portion): number =>
    lost ? smoothstep(0.5, 0.95, p.actual) : smoothstep(0.5, 0.9, 1 - p.actual);
  return {
    expected: mean((p) => p.actual),
    luck: mean(luck),
    robbed: mean((p) => luck(p) * p.actual),
    fault: mean((p) => (1 - luck(p)) * (lost ? poorDecision(p.known) : 1)),
  };
}

function storyOf(e: Extract<TableEvent, { kind: 'result' }>): readonly Portion[] {
  const told = e.story?.filter((p) => p.chips > 0) ?? [];
  return told.length > 0 ? told : [{ chips: 1, actual: e.lastEquity ?? 0.5 }];
}

function showdown(e: Extract<TableEvent, { kind: 'result' }>, traits: Traits): Axes {
  const { netBb } = e;
  const lost = netBb < 0;
  const { expected, luck, robbed, fault } = blameOf(storyOf(e), lost);
  const mine = shareOf(lost ? traits.selfBlame : traits.coping, e.aggressor);
  return {
    ...BLANK,
    value: lost ? -settled(netBb) : settled(netBb),
    resolved: 1,
    expected,
    luck,
    robbed,
    self: fault * mine,
    opponent: (1 - luck) * (1 - mine),
    reason: `${lost ? 'lost' : 'won'} ${Math.abs(netBb)} bb at showdown, equity ${pct(expected)} when the money went in`,
  };
}

function result(e: Extract<TableEvent, { kind: 'result' }>, traits: Traits): Axes {
  const expected = e.lastEquity ?? 0.5;
  if (e.decided === 'heFolded') {
    return heFolded(e.netBb, traits);
  }
  return e.decided === 'sheFolded'
    ? sheFolded(e.netBb, expected, e.pressedBb ?? 0)
    : showdown(e, traits);
}

const CHAT: Readonly<Record<ChatSignal, readonly [number, boolean]>> = {
  tease: [-0.25, true],
  mockBluff: [-0.35, true],
  compliment: [0.25, true],
  friendly: [0.1, true],
  claimStrength: [-0.12, false],
  claimWeakness: [0.1, false],
};

function chat(signal: ChatSignal): Axes {
  const [value, realized] = CHAT[signal];
  return { ...BLANK, value, realized, opponent: 1, reason: `chat: ${signal}` };
}

function axesOf(e: TableEvent, c: AppraisalContext): Axes | null {
  switch (e.kind) {
    case 'deal':
      return deal(e);
    case 'street':
      return street(e);
    case 'opponentBet':
      return opponentBet(e, c);
    case 'result':
      return result(e, c.traits);
    case 'ownMove':
    case 'opponentCall':
      return null;
    case 'chat':
      return chat(e.signal);
  }
}

export function appraisalOf(e: TableEvent, c: AppraisalContext): Appraisal | null {
  const axes = axesOf(e, c);
  return axes === null
    ? null
    : {
        ...axes,
        control: axes.control ?? c.traits.coping,
        robbed: axes.robbed ?? axes.luck * axes.expected,
        escaped: axes.escaped ?? 0,
        borne: axes.borne ?? 0,
      };
}

export function appraise(e: TableEvent, now: Emotions, c: AppraisalContext): Impulse[] {
  const a = appraisalOf(e, c);
  return a === null ? [] : impulsesOf(a, now, c.traits);
}
