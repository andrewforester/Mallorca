import { describe, expect, it } from 'vitest';
import {
  NO_ACCOUNT,
  bear,
  book,
  closeAccount,
  heldAnger,
  remainder,
  stepAccount,
  turn,
  withAccount,
} from './account.ts';
import type { Account } from './account.ts';
import { noEmotions } from './emotions.ts';
import type { Emotion } from './emotions.ts';

const half = () => 30;
const holding = (emotion: Emotion, amount: number): Account =>
  stepAccount(book(NO_ACCOUNT, emotion, amount), 5, () => 1e9);
const felt = (a: Account) => withAccount(noEmotions(), a);

describe('the account of a hand', () => {
  it('lands what is booked and fades it by the half-life', () => {
    const a = holding('distress', 0.6);
    expect(felt(a).distress).toBeCloseTo(0.6, 2);
    expect(felt(stepAccount(a, 30, half)).distress).toBeCloseTo(0.3, 2);
  });

  it('releases the other sign when her equity turns, without a jump', () => {
    const a = holding('distress', 0.6);
    const turned = turn(a, 0.2, 0.9);
    expect(felt(turned).distress).toBeCloseTo(felt(a).distress, 12);
    expect(felt(stepAccount(turned, 8, half)).distress).toBeLessThan(0.15);
    expect(turn(a, 0.5, 0.3)).toEqual(a);
  });

  it('lets a won hand release the bad and keep the joy', () => {
    const a = book(holding('distress', 0.6), 'joy', 0.4);
    const { landed, pending, account } = closeAccount(a, true, 0.5);
    expect(landed.distress).toBe(0);
    expect(pending.joy).toBeGreaterThan(0);
    expect(felt(account).distress).toBeCloseTo(felt(a).distress, 12);
    expect(felt(stepAccount(account, 10, half)).distress).toBeLessThan(0.01);
  });

  it('wipes a smile off faster than it lets a scare go', () => {
    const fading = (e: Emotion, won: boolean) =>
      felt(stepAccount(closeAccount(holding(e, 0.6), won, 1).account, 1, half))[e];
    expect(fading('joy', false)).toBeLessThan(0.2);
    expect(fading('distress', true)).toBeGreaterThan(0.3);
  });

  it('keeps the blows of a lost hand and the share of the anger that came true', () => {
    const blow = closeAccount(holding('distress', 0.6), false, 0.1);
    expect(1 - Math.exp(-blow.landed.distress)).toBeCloseTo(0.6, 2);
    const small = closeAccount(holding('anger', 0.5), false, 0.1).landed.anger;
    const big = closeAccount(holding('anger', 0.5), false, 0.8).landed.anger;
    expect(big).toBeCloseTo(8 * small, 9);
    expect(heldAnger(holding('anger', 0.5))).toBeCloseTo(0.5, 2);
  });

  it('leaves for the result only what the cards have not made her feel', () => {
    expect(remainder(0.8, 0)).toBeCloseTo(0.8, 12);
    expect(remainder(0.8, 0.9)).toBe(0);
    expect(remainder(1, 1)).toBe(0);
    const { borne } = bear(bear(NO_ACCOUNT, -0.5), 0.2);
    expect(borne.bad).toBeCloseTo(0.5, 12);
    expect(borne.good).toBeCloseTo(0.2, 12);
    expect(turn(bear(NO_ACCOUNT, -0.5), 0, 1).borne.bad).toBe(0);
  });
});
