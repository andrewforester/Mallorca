import { describe, expect, it } from 'vitest';
import type { TableEvent } from './appraisal.ts';
import { createEngine } from './engine.ts';
import type { Emotions } from './emotions.ts';
import { PERSONALITIES } from './profiles.ts';

const money = (potBb: number, investedBb: number, streetsLeft: number) => ({
  potBb,
  investedBb,
  stackBb: 100 - investedBb,
  streetsLeft,
});

const deal = (equity: number): TableEvent => ({ kind: 'deal', equity, ...money(1.5, 1, 3) });
const PAUSE_S = 3;

function after(key: 'lola' | 'mallorca', events: readonly TableEvent[], rest = 0): Emotions {
  const engine = createEngine(PERSONALITIES[key]);
  for (const event of events) {
    engine.event(event);
    engine.step(PAUSE_S);
  }
  engine.step(rest);
  return engine.snapshot().emotions;
}

const threatened: TableEvent[] = [
  deal(0.6),
  { kind: 'street', equity: 0.84, ...money(12, 6, 0) },
  { kind: 'opponentBet', sizeBb: 10, equity: 0.84, raise: true },
  { kind: 'street', equity: 0.48, cause: 'opponent', ...money(22, 6, 0) },
];

const pushedOff: TableEvent[] = [
  deal(0.5),
  { kind: 'ownMove', move: 'bet', amountBb: 12, potBb: 7, equity: 0.5 },
  { kind: 'opponentBet', sizeBb: 94, equity: 0.4, raise: true },
  { kind: 'street', equity: 0.28, cause: 'opponent', ...money(113, 12.9, 3) },
];

describe.each(['lola', 'mallorca'] as const)('the hand as %s lives it', (key) => {
  it('lets a threat go when she wins', () => {
    const won = after(
      key,
      [...threatened, { kind: 'result', netBb: 16, decided: 'showdown', lastEquity: 0.84 }],
      7,
    );
    expect(won.joy).toBeGreaterThan(0.3);
    expect(won.relief).toBeGreaterThan(0.1);
    for (const e of ['distress', 'disappointment', 'anger', 'fear'] as const) {
      expect(won[e]).toBeLessThan(0.02);
    }
  });

  it('turns the same threat into a lasting loss when she loses', () => {
    const during = after(key, threatened);
    expect(during.distress + during.disappointment).toBe(0);
    const lost = after(
      key,
      [...threatened, { kind: 'result', netBb: -16, decided: 'showdown', lastEquity: 0.3 }],
      7,
    );
    expect(lost.distress).toBeGreaterThan(0.2);
    expect(lost.anger).toBeGreaterThan(0.05);
  });

  it('is upset when a shove pushes her out of a pot she raised', () => {
    const fold: TableEvent = { kind: 'result', netBb: -12.9, decided: 'sheFolded' };
    const folded = after(key, [...pushedOff, fold]);
    expect(folded.anger + folded.distress).toBeGreaterThan(0.3);
    expect(folded.anger).toBeGreaterThan(0.1);
    expect(folded.relief).toBeLessThan(0.02);
  });

  it('is glad of the pot she won, however good her cards looked', () => {
    const won = after(key, [
      deal(0.85),
      { kind: 'street', equity: 0.95, ...money(6, 3, 2) },
      { kind: 'result', netBb: 12, decided: 'heFolded' },
    ]);
    const queens = after(key, [deal(0.85)], 2 * PAUSE_S);
    expect(won.joy).toBeGreaterThan(queens.joy + 0.1);
  });

  it('is nervous, not on tilt, before anything is lost', () => {
    const engine = createEngine(PERSONALITIES[key]);
    for (const event of pushedOff) {
      engine.event(event);
      engine.step(PAUSE_S);
    }
    const { load, emotions } = engine.snapshot();
    expect(emotions.fear).toBeGreaterThan(0.3);
    expect(load.overload).toBeGreaterThan(0.4);
    expect(load.tilt).toBeLessThan(0.05);
  });

  it('regrets a third of a buy-in left behind, even to a small last bet', () => {
    const left = after(key, [
      deal(0.5),
      { kind: 'opponentBet', sizeBb: 3, equity: 0.3 },
      { kind: 'result', netBb: -30, decided: 'sheFolded' },
    ]);
    expect(left.distress + left.anger).toBeGreaterThan(0.15);
    expect(left.relief).toBe(0);
  });

  it('hardly notices an ordinary open or a cheap fold', () => {
    const open: TableEvent[] = [
      deal(0.4),
      { kind: 'opponentBet', sizeBb: 2, equity: 0.4 },
      { kind: 'street', equity: 0.37, cause: 'opponent', ...money(3.5, 1, 3) },
    ];
    expect(after(key, open).anger).toBeLessThan(0.02);
    const night = Array.from({ length: 30 }, () => [
      ...open,
      { kind: 'result', netBb: -1, decided: 'sheFolded' } as const,
    ]).flat();
    const tired = after(key, night);
    expect(tired.anger + tired.distress).toBeLessThan(0.05);
  });

  it('looks forward to his shove when she is far ahead', () => {
    const shoved = after(key, [
      deal(0.55),
      { kind: 'street', equity: 0.93, ...money(12, 6, 1) },
      { kind: 'opponentBet', sizeBb: 104, equity: 0.93, raise: true },
    ]);
    expect(shoved.hope).toBeGreaterThan(0.3);
    expect(shoved.hope).toBeGreaterThan(5 * shoved.anger);
  });

  it('feels a suckout once, on the card', () => {
    const river: TableEvent[] = [
      deal(0.7),
      { kind: 'street', equity: 0.9, ...money(200, 100, 1) },
      { kind: 'street', equity: 0, ...money(200, 100, 0) },
    ];
    const onTheCard = after(key, river);
    const result: TableEvent = {
      kind: 'result',
      netBb: -100,
      decided: 'showdown',
      lastEquity: 0.9,
    };
    const settled = after(key, [...river, result]);
    expect(onTheCard.injustice).toBeGreaterThan(0.5);
    expect(onTheCard.joy).toBeLessThan(0.1);
    expect(settled.injustice).toBeLessThanOrEqual(onTheCard.injustice);
    expect(settled.injustice).toBeGreaterThan(0.45);
  });

  it('blames luck, not herself, when most of her money went in ahead', () => {
    const lost = after(key, [
      deal(0.7),
      { kind: 'street', equity: 0.9, ...money(80, 40, 1) },
      { kind: 'street', equity: 0.45, ...money(80, 40, 0) },
      { kind: 'ownMove', move: 'bet', amountBb: 60, potBb: 80, equity: 0.45 },
      {
        kind: 'result',
        netBb: -100,
        decided: 'showdown',
        story: [
          { chips: 40, actual: 0.9, known: 0.8 },
          { chips: 60, actual: 0, known: 0.45 },
        ],
      },
    ]);
    expect(lost.injustice).toBeGreaterThan(2 * lost.shame);
    expect(lost.shame).toBeGreaterThan(0.02);
  });

  it('is surprised by a shove many times the pot, not by a card or a usual bet', () => {
    const surprise = (event: TableEvent): number => {
      const engine = createEngine(PERSONALITIES[key]);
      engine.event({ kind: 'deal', equity: 0.6, ...money(6, 3, 2) });
      return engine.event(event).find((i) => i.emotion === 'surprise')?.amount ?? 0;
    };
    expect(surprise({ kind: 'opponentBet', sizeBb: 90, equity: 0.6 })).toBeGreaterThan(0.6);
    expect(surprise({ kind: 'opponentBet', sizeBb: 6, equity: 0.6 })).toBe(0);
    expect(surprise({ kind: 'street', equity: 0.05, ...money(6, 3, 1) })).toBe(0);
  });
});

describe('a lost pot she has already felt', () => {
  it('brings no relief', () => {
    const engine = createEngine(PERSONALITIES.lola);
    engine.event({ kind: 'deal', equity: 0.9, ...money(200, 100, 1) });
    engine.step(3);
    engine.event({ kind: 'street', equity: 0, ...money(200, 100, 0) });
    const result = engine.event({
      kind: 'result',
      netBb: -100,
      decided: 'showdown',
      lastEquity: 0.9,
    });
    expect(result.filter((i) => i.emotion === 'relief' || i.emotion === 'joy')).toEqual([]);
  });
});

describe('looking ahead in a hand', () => {
  it('does not move the account', () => {
    const engine = createEngine(PERSONALITIES.lola);
    threatened.forEach((e) => engine.event(e));
    const before = engine.snapshot();
    const ahead = engine.ahead(2);
    expect(engine.snapshot()).toEqual(before);
    engine.step(2);
    expect(engine.snapshot()).toEqual(ahead);
  });
});
