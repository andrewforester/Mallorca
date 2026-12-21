# One account of the hand: where her feelings come from

Issue #182, stage 1 of the first stream. Approved by the owner on 2026-12-21 (approach B, Lola's temperament).

## Intent

On a stream the viewer sees both hands, so a reaction that does not fit the hand is obvious. Today she stays annoyed
after winning, feels nothing when pushed off a hand, and blames herself for a suckout.

## Goals

- A threat is a threat until the hand is decided. A win dissolves it, a loss turns it into a lasting feeling.
- One blow is felt once, at the moment it is visible.
- Every impulse keeps a readable reason, which `/stream-view` will show.
- One mechanism, continuous, no rules for particular hands.

## Non-goals

- A new set of emotions. The eleven stay, so the face and the talk contract do not change.
- New play axes, calibration of the play bias, `/stream-view`, the voice.
- The full research #182 asks for on relief, surprise and disappointment. #182 stays open for it.

## Anti-goals

- A flat character: fewer false feelings must not mean weaker true ones.
- Annoyance that builds up from ordinary opens and small folds.

## Approaches

- A. Patch each case in the current appraisal. Fastest; each fix stays local.
- **B. One account per hand (chosen).** Feelings of a running hand are provisional and the result settles them once.
- C. A new life model with a new emotion set. Fullest answer to #182, but it reopens the face, the talk and the play.

## Design

**The account** (`web/src/emotion/account.ts`) is a layer of provisional feelings next to her lasting ones. What she
feels is the saturated union of the two and of what is being released.

| Moment                      | Rule                                                                                                     |
| --------------------------- | -------------------------------------------------------------------------------------------------------- |
| A card                      | Felt at once, provisional. When her equity turns, feelings of the other sign are released in proportion. |
| His bet, his narrowed range | Prospective: fear, held anger or, with equity from about 90%, hope. Never a loss.                        |
| An ordinary bet             | Weight `s^2 / (s^2 + 2^2)` on the size in bb: an open weighs half as much, a 12 bb bet keeps 97%.        |
| Cards shown                 | No feeling of its own: the result carries it.                                                            |
| Result                      | Only what the cards have not made her feel yet: `1 - (1 - m) / (1 - borne)`.                             |
| Win                         | Bad provisional feelings are released (half-life 1.5 s); relief grows with the fear and held anger.      |
| Loss                        | Good ones are released; bad ones stay, held anger in the share the loss made real.                       |

**Blame by money.** Each portion of her chips counts with her equity against his real hand when it went in. That gives
luck and injustice. Her own fault also needs a poor decision by what she knew then, so a bet made in good faith is not
shameful.

**A fold under pressure** weighs the money she leaves by the size of the bet that pushed her out. A
fold brings no relief.

**Surprise** comes only from a bet far larger than the pot, less so when he raises all the time.

## Checks

- Each case of the table in #182 is a test on the engine, for Lola and Mallorca.
- Real hands dealt through the persona, read with `feeling-check`.
- The arena: her play with the new feelings against the old.

## My calls

- "Unusual" is measured by bet size, not by the blueprint's frequency of his action.
- Rare boards (quads, a straight flush) do not surprise her yet.
- The default character of the site stays as it is; Lola is the one the model is tuned on.

## Found by the reviews

A blind `feeling-check` of 45 hands on the old and the new model chose the new one. It also led to four fixes: the joy
of her cards no longer swallows the joy of the pot, a fold brings no relief, "on tilt" needs a decided loss and not
just tension, and the mood words of the history are read once the impulse has landed.
