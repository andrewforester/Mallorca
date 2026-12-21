# Hand Account Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Her feelings during a hand are provisional and the result settles them once.

**Architecture:** A pure `account.ts` holds the provisional layer. `appraisal.ts` values events, `engine.ts` routes impulses into the account and closes it at the result, `perception.ts` supplies the story of her money.

**Tech Stack:** TypeScript, vitest.

**Spec:** `docs/superpowers/specs/2026-12-21-emotion-hand-account-design.md`

## Global Constraints

- `emotion` uses no DOM, no `Math.random`, no `Date`. No comments in code. Eleven emotions keep their names.
- Tests change only where the spec changes the behaviour, never to loosen a tolerance.

## Review Focus

- A win after a bad card: no distress left some seconds later.
- A returned uncalled bet must not count as money she lost.
- A result with no deal before it (a session joined midway) still works.
- `ahead()` must not move the account.
- Folding small blinds all night must not build up anger.

### Task 1: The account

**Files:** Create `web/src/emotion/account.ts`, `web/src/emotion/account.test.ts`

**Produces:** `NO_ACCOUNT`, `book(a, emotion, amount)`, `bear(a, value)`, `turn(a, before, after)`, `stepAccount(a, dt, factor)`, `close(a, netBb)` returning `{ kept, pending, account }`, `withAccount(emotions, a)`, `threatOf(a)`, `remainder(m, borne)`.

- [ ] Tests: turning keeps the felt total continuous; a win releases distress; a loss keeps it; `remainder(0.8, 0.9)` is 0 and `remainder(0.8, 0)` is 0.8
- [ ] Implement, run, commit

### Task 2: Appraisal and engine

**Files:** Modify `web/src/emotion/appraisal.ts`, `feelings.ts`, `engine.ts`, `tension.ts`; Test `web/src/emotion/hand.test.ts` and the existing tests

**Produces:** `Cause` gains `'reveal'`; the result event gains `story?: Portion[]` with `Portion { chips, actual, known }` and `pressedBb?`.

- [ ] Failing tests for the five cases of the spec, for Lola and Mallorca
- [ ] Implement, update the assertions the spec changes, run, commit

### Task 3: The story of her money

**Files:** Modify `web/src/persona/perception.ts`; Test `web/src/persona/perception.test.ts`

- [ ] Failing tests: the river suckout of #182 (Ks Qh against Qc 8c, board 2d 5c Qd 9s 8d) is more injustice than shame; a returned bet is not counted
- [ ] Implement, run, record the session payloads again, commit

### Task 4: Checks and documents

- [ ] Whole suite, golden, build, e2e; `feeling-check` on dealt hands; arena old against new
- [ ] Update `docs/emotion/README.md`, commit
