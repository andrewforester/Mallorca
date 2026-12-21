# Architecture

One repository, two parts. The root holds the Java heads-up poker bot as an archive: it is not modified and it is
the reference the TypeScript port is checked against. `web/` is the browser game: a heads-up No-Limit Hold'em
cash game or tournament against a TypeScript port of the Mallorca math bot or the CFR blueprint trained in
`solver/`, built as a static site.

## Repository layout

| Path                                                                | Owns                                                                                                                                                                                         |
| ------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `MallorcaBrains/`, `MallorcaCore/`, `MallorcaEquilator/`, `Tools/`  | Java bot, game model and equilator; the source of the golden fixtures                                                                                                                        |
| Other Gradle modules (`MallorcaUI/`, `PokerRobot/`, `HHParser/`, …) | Java archive, not used by `web/`                                                                                                                                                             |
| `web/src/`                                                          | The game, in layers (see "Layers")                                                                                                                                                           |
| `web/src/locales/en.json`                                           | Every string the UI shows                                                                                                                                                                    |
| `web/e2e/`                                                          | Playwright tests and the contact sheet script                                                                                                                                                |
| `web/scripts/preflop-table.ts`                                      | Regenerates `src/brains/data/preflop-strength.json`                                                                                                                                          |
| `web/tools/golden/`                                                 | JVM harness that writes the golden fixtures, see its `README.md`                                                                                                                             |
| `web/tools/evaluator-golden/`                                       | Writes the evaluator fixture of `solver/crates/core`, see its `README.md`                                                                                                                    |
| `web/tools/arena/`                                                  | Node duplicate matches between two bots and their viewer, see "arena"                                                                                                                        |
| `web/tools/arena/external/`                                         | Matches against external bots over their APIs, see "arena"                                                                                                                                   |
| `web/arena-results/`                                                | Published arena runs served at `/arena/`, see "arena"                                                                                                                                        |
| `web/prototypes/emotion-lab/`                                       | Emotion sandbox: the `emotion` engine with a face and a voice, see `docs/emotion`                                                                                                            |
| `web/prototypes/face-sandbox/`                                      | Face sandbox (`npm run face`): her real face from sliders of every emotion, the mood and the mask, pulses, and what `faceFrame` gives, see `docs/emotion/face`                               |
| `web/prototypes/face-probe/`                                        | Raw rig controls on her face from the query, `?w=jawChinRaiseDL:0.6,browLateralL:1`, to see what one control does                                                                            |
| `web/public/avatar/`                                                | Her MetaHuman face and upper body `her/` with a folder per hairstyle `her/hair/<key>/` (cards, scalp mask), a still per hairstyle in `portraits/`, the fallback `mallorca.glb`, `LICENSE.md` |
| `web/tools/avatar/`                                                 | Blender script that converts the Rocketbox source into `mallorca.glb`, see README                                                                                                            |
| `web/tools/avatar/metahuman/`                                       | Workstation, Unreal scripts, export to `public/avatar/her/` and the RigLogic wasm, see README                                                                                                |
| `docs/emotion/`                                                     | Emotion model document, its screenshots and generated tables                                                                                                                                 |
| `web/scripts/wasm.ts`                                               | Builds `solver/crates/wasm` and copies it to `src/cfr/mallorca.wasm`                                                                                                                         |
| `solver/`                                                           | Rust CFR trainer and the `mallorca-wasm` module, see its `README.md`                                                                                                                         |
| `supabase/`                                                         | Table talk server: schema, limits and the `talk` Edge Function                                                                                                                               |
| `.github/workflows/`                                                | `web-ci.yml`, `talk-ci.yml` on PRs; `web-deploy.yml`, `web-vercel.yml` on `master`                                                                                                           |

Generated and never committed: `web/dist`, `web/test-results`, `web/playwright-report`, `web/e2e/contact/`,
`web/tools/golden/build`, `web/arena-out/` (the arena results, see "arena") and `web/src/cfr/mallorca.wasm`, which
`npm run wasm` builds with cargo (the toolchain pinned in `solver/`) before `dev`, `test`, `build` and `arena`.

`tsc` (`web/tsconfig.json`) type-checks `src`, `scripts`, `e2e`, `playwright.config.ts`, `tools/arena`,
`tools/evaluator-golden` and `prototypes`.

## Stack

Node 24, Vite, TypeScript strict, Preact, zustand, i18next, Vitest with `fast-check`, Playwright, ESLint
(typescript-eslint, `eslint-plugin-import-x`) and Prettier. Hand evaluation is `phe`, behind the `HandEvaluator`
interface.

## Layers

```
web/src/
  cards/    Card, parse and format ("As Kd"), seeded RNG, shuffle
  equity/   hand evaluation, equity against a hand or a range, and the equity types
  engine/   heads-up NLHE rules as a pure reducer, table with a mode and its rules, hand history
  brains/   port of the Mallorca math bot
  cfr/      the CFR bot: the WASM module, the strategy file and a Brain over them
  emotion/  the opponent's emotions: personality, appraisal, tension, mood and approach, and the play style they give
  persona/  her at the table: her view of the hand, her emotions, her journal, what she acts and her bias
  face/     her face and voice as numbers: expression, poker face, reactions, idle tells, visemes, prosody
  conversation/  her speech: occasions, rules and verdicts, the plan of a line, her humour, the session summary
  coach/    the coach's facts: hint, strategy and range grids, equity, odds
  game/     session store, turn loop, bot worker client, view-model, hand records
  ui/       Preact components, layout, tokens, i18n
```

| Layer          | May import from                                                                          |
| -------------- | ---------------------------------------------------------------------------------------- |
| `cards`        | nothing                                                                                  |
| `equity`       | `cards`                                                                                  |
| `engine`       | `cards`, `equity`                                                                        |
| `brains`       | `cards`, `equity`, `engine`                                                              |
| `cfr`          | `cards`, types from `engine`, `brains`                                                   |
| `emotion`      | nothing                                                                                  |
| `persona`      | `cards`, `equity`, `emotion`, types from `engine`                                        |
| `face`         | `emotion`                                                                                |
| `conversation` | `cards`, `emotion`, types from `engine` and `persona`                                    |
| `coach`        | `cards`, `equity`, `brains`, types from `engine`, `cfr`                                  |
| `game`         | `cards`, `equity`, `engine`, `brains`, `cfr`, `persona`, `conversation`, `coach`, `face` |
| `ui`           | `game`                                                                                   |

`brains` takes only types from `engine`: `Action`, `LegalActions`, the events it turns into observations and
`BoardSize`, which pins its board sizes to the engine's.
`ui` imports only from `game`; for the table, `game` re-exports `Card`, `formatCard`, `rankOf`, `SeatIndex`,
`LogEntry`, `HandCategory`, `TableMode`, `CASH` and `TOURNAMENT`, for the opponent choice `Opponent` and
`opponentsFor`, for the history `HandRecord`, `HandStore`, `openHandStore`, `memoryStore` and
`toPokerStars`, and for the emotion debug panel `toDebugView`, `DebugView` and its parts, `ConversationTrace`, `TraceEntry`, `TraceTotals`, `Fate`, `PERSONALITIES`,
`PersonalityKey`, `Personality`, `EMOTIONS`, `Emotion`, `BIAS_KEYS` and `Part`.

Each layer's `index.ts` exports only what other layers and `tools/` import; a test reaches the internals of its
own layer by path. `brains/index.ts` holds `Brain`, `Decision`, `Observation`, `createMathBrain`,
`toObservations` and, for `coach`, `Spectrum`, `HoleCards`, `SpectrumEquilator` and `preflopStrengthVsSpectrum`; `engine/index.ts` the types of a hand and a table, the reducers (`startHandWith`, `applyAction`,
`startHand`, `apply`, `legalActionsOf`, `toAct`), `isLegal`, `checkOrCall`, `playToEnd`, `createTable`, `rulesOf`,
the modes, `startingStack`, `BOARD_SIZE` and `handHistory`; `cfr/index.ts` `createCfrBrain`, `CfrModel`,
`loadCfrModel`, `SHIPPED_STRATEGIES`, `ShippedStrategyKey` and `BotRecord`; `game/index.ts` is the surface of `ui`
(with `createSession`, `toViewModel`, `groupHand`, `workerBot`, `sharedWorkerBot` and `inProcessBot`).

ESLint enforces the table with a `@typescript-eslint/no-restricted-imports` rule per directory. For `brains` the
rule sets `allowTypeImports` on `engine`; the tests in `brains`, `persona` and `conversation` (`*.test.ts`) may also import `engine` code to
build events. `conversation` takes only types from `persona`, so speech reads her and never changes her; its tests
and their helper `conversation/testSpeaker.ts` may import `persona` code to build her. `src/main.tsx` may import only `game` and `ui`. `tools/arena/**` may import from `src` only `cards`,
`engine`, `brains`, `cfr`, `persona`, `conversation`, `equity` (the hand evaluator of the style statistics; in
`tools/arena/external/**` also the exact all-in equity of its estimate) and `game/records`; the viewer `tools/arena/ui/**` (tests aside) only `game/records` and
types from `engine`; `tools/evaluator-golden/**` only `cards` and `equity`. `import-x/no-cycle` forbids import cycles inside `src`.

### Purity

`cards`, `equity`, `engine`, `brains`, `cfr`, `emotion`, `persona`, `face`, `conversation` and `coach` use no DOM (`document`, `window`, `self`, `navigator`), no
`Math.random` or `crypto`, no `Date` or `performance`, no timers (`setTimeout`, `setInterval`), no `fetch` and no
storage (`localStorage`, `indexedDB`). ESLint enforces it with `no-restricted-globals` and
`no-restricted-properties`. Randomness enters as an `Rng` argument, bytes through a reader passed in; `cfr`'s
`inflate` uses `Blob`, `Response` and `DecompressionStream`, which stay allowed.

## cards

- `Card` is a number 0..51, `rank * 4 + suit`. `rankOf` returns 2..14, `suitOf` returns 0..3 for `c d h s`.
- `cardOf(rank, suit)`, `parseCard("As")`, `parseCards("As Kd")`, `formatCard`, `fullDeck()`.
- `Rng` has `next(): number` in [0, 1). `mulberry32(seed)` implements it. `shuffle(items, rng)` is Fisher-Yates
  and returns a copy.

## equity

- `HandEvaluator` has `rank(cards)` for 5 to 7 cards, higher is better, and `category(rank)`, a `HandCategory`:
  `high-card`, `pair`, `two-pair`, `trips`, `straight`, `flush`, `full-house`, `quads`, `straight-flush`.
  `pheEvaluator` implements it over `phe`.
- `WeightedHands` (hole cards with a weight) is the type `brains` computes equity with; the computation itself
  lives in `brains` (`spectrumEquilator.ts`, `preflopEquilator.ts`).
- `equityVsHand(hero, villain, board)` enumerates the rest of the board exactly; `equityVsRange(hero, range, board,
{ rng, samples })` is exact on the turn and the river and samples before that. `persona` uses them for her strength
  class and her luck.
- `index.ts` exports `pheEvaluator`, `bestFive`, `HandCategory`, `WeightedHands`, `EquityOptions`, `equityVsHand` and
  `equityVsRange`.
- `npm run bench` (`evaluator.bench.test.ts`, outside `npm test`) ranks one million seven-card hands and expects
  under 1500 ms outside CI.

## engine

- `createTable(names, mode, firstButton = 0)` (`table.ts`) returns a `Table`:
  `{ mode, seats, button, handNumber, hand, winner }`. A `Seat` is `{ name, stack }`. `TableMode` is
  `{ kind: 'tournament' }` (`TOURNAMENT`) or `{ kind: 'cash', bigBlind, buyIn }` (`CASH` is 20 and 2000). Both
  seats start with `startingStack(mode)`: `TOURNAMENT_STACK` (2000) in a tournament and `buyIn` in cash.
- `rulesOf(mode)` (`rules.ts`) returns the `Rules` of a mode: `blinds(handNumber)`, `beforeHand(seats)`, which
  returns the seats and events before the deal, and `isOver(seats)`, the winner or null. The table stays plain
  data; `startHand` and `apply` take the blinds, the top-up and the winner from the rules.
- `startHand(t, rng)` moves the button (the first hand uses `firstButton`, then it alternates), applies
  `beforeHand`, sets the blinds, shuffles and deals. `apply(t, action)` applies an `Action`: `fold`, `check`, `call` or `raise` with `to`.
  Both return `{ state, events }`. `legalActionsOf(t)` and `toAct(t)` read the current hand.
- `startHandWith(seats, { button, blinds, handNumber }, deck)`, `applyAction(hand, seats, action)` and
  `legalActions(hand, seats)` are the hand-level reducer; `applyAction` throws `IllegalActionError` for anything
  `legalActions` does not offer, as `isLegal(legal, action)` (`legal.ts`) decides. `checkOrCall(legal)` is the
  passive action.
- `playToEnd(start, act, onStep)` (`play.ts`) plays a hand from a `Step`: while a seat is to act it applies
  `act(seat, legal)` (an `Actor`) and calls `onStep` with the start and every later step, then returns the last.
  The arena and the cfr tests drive their bots through it.
- `startHandWith` takes an already shuffled deck and deals from its front. Hole cards alternate starting with the
  seat after the button: `deck[0]` and `deck[2]` go to the big blind seat, `deck[1]` and `deck[3]` to the button.
  The board follows in order with no burn cards: flop `deck[4..6]`, turn `deck[7]`, river `deck[8]`. `Hand.deck`
  holds the undealt cards.
- `Street` (`types.ts`) is the one list of street names; `BettingStreet` drops `showdown` and `complete`,
  `DealtStreet` also drops `preflop`, and every other street type in `src` and `tools/` derives from them.
  `BOARD_SIZE` (`streets.ts`) is the board length per betting street; it and its type `BoardSize` are exported.
- `Hand.bets` is the street bet per seat, `committed` the total per seat for the hand, `pot` is the sum of
  `committed`. `canRaise` is false for a seat that faces a short all-in raise.
- `seats` stacks are the chips behind. `LegalActions` is `{ fold, check, call, raise }`: `call` is the amount the
  call adds, `raise` amounts are "raise to" the street total and `max` is all-in. `legalActions` returns no action
  when nobody is to act.
- Events: `toppedUp`, `handStarted`, `blindPosted`, `holeCards`, `acted`, `streetDealt`, `showdown`, `betReturned`,
  `potAwarded`, `handEnded`, `tournamentEnded`. `acted.amount` is the chips added to the pot by that action.
  `toppedUp { seat, amount }` comes before `handStarted`, so `handStarted.stacks` include it; `toObservations`
  ignores it.
  `showdown.hands` is indexed by seat; `cards` are the hole cards. `streetDealt.pot` and `showdown.pot` are the
  pot of the matched chips when the street is dealt or the hands are shown, without an uncalled bet.
- When a hand ends, `street` is `complete`, `toAct` is null, `pot` is 0 and the stacks include the awarded pot.
- `startHand` and `apply` both end the tournament when a hand completes with an empty stack: they set `winner` and
  append `tournamentEnded`. A cash table never ends and never emits `tournamentEnded`. A hand can complete inside `startHand` when a short stack is all-in from the blinds.
- `handHistory(events)` returns `LogEntry` values, `{ key, params }`, with seat indices in `params.seat` and no
  names or English text. `key` is a locale key under `log` (with `you` or `other` for entries that have a seat);
  `params.category` is a `HandCategory`. The `flop`, `turn`, `river` and `show` entries carry `params.pot`.

### Rules

- The button posts the small blind and acts first preflop, last on later streets.
- The minimum raise is the last raise increment, at least the big blind. An all-in for less than a full raise does
  not reopen betting for a player who already acted; a full raise does.
- A bet larger than the opponent's stack is capped: the uncalled excess returns to its owner as `betReturned`,
  before `potAwarded`. `potAwarded` holds only the matched pot, twice the smaller contribution.
- A player who cannot cover a blind posts all-in for what they have. When both players are all-in, or one is
  all-in and the other has called, the board runs out to showdown with no betting.
- A tie splits the pot; the odd chip goes to the big blind.
- Starting stack 2000. `BIG_BLINDS` holds the big blind of each level:
  `20, 30, 40, 50, 60, 80, 100, 120, 160, 200, 240, 300, 400, 500, 600, 800, 1000, 1200, 1600, 2000, 2400`.
  The small blind is half, rounded down. `blindsFor(handNumber)` raises the level every 10 hands and holds the
  last level.
- The tournament ends when a stack reaches zero.
- Cash: fixed blinds of `bigBlind / 2` (rounded down) and `bigBlind`, 10/20 for `CASH`. Before each hand every
  seat below `buyIn` is topped up to exactly `buyIn` and the other keeps its chips, so the effective stack before
  every cash hand is at least, not exactly, 100 bb: 4000 against 2000 becomes 3500 against 2500 when the short
  seat wins a pot of 500 without being topped up.

Tests: `scenarios.test.ts` is the rule table, `properties.test.ts` holds the `fast-check` properties (chips are
conserved, every legal action is accepted, every random legal sequence ends the hand, awarded pots match what was
committed) and, for a cash table, that both stacks before every hand are at least `buyIn`, a topped-up seat holds
exactly `buyIn`, and chips are conserved once the top-ups are added).

## brains

A port of the MallorcaBrains math bot and the parts of MallorcaCore and MallorcaEquilator it uses. Preflop charts,
push/fold, neural opponent models, hand history parsers, the robot and the Swing UI are not ported.

| Module                 | Holds                                                                            |
| ---------------------- | -------------------------------------------------------------------------------- |
| `observation.ts`       | `Observation`, `toObservations(events, heroSeat)`, `parseObservation`            |
| `handState.ts`         | `HandState`, `GameContext`, `HandStateObserver`: the bot's view of the hand      |
| `spectrum.ts`          | `Spectrum`: a weight per villain hole-card pair                                  |
| `villainModel.ts`      | `randomAdvice`, `VillainSpectrumTracker`                                         |
| `spectrumEquilator.ts` | `SpectrumEquilator`: hero strength against a spectrum on a board, with its cache |
| `preflopEquilator.ts`  | Preflop strength from `data/preflop-strength.json`                               |
| `solver.ts`            | `NLGameSolver`: the game tree, as `SolverNode`s                                  |
| `profit.ts`            | `profitMap`, `SolverRequest`, `HeroKnowledge`, `RandomVariable`, raise sizing    |
| `adviceFromMap.ts`     | `lessVarianceAction`: picks the action class from the action distribution        |
| `preprocess.ts`        | `preprocessAction`, `toLegalAction`: resizes and clamps the chosen action        |
| `brain.ts`             | `createMathBrain`, `Brain`, `Decision`                                           |
| `javaCard.ts`          | The Java card numbering, for hashes that must match the original                 |

- `Observation` is the bot's view of engine events: `handStarted` (hand number, `heroOnButton`, both stacks,
  blinds), `holeCards` (its own), `acted` (`who` is `hero` or `villain`, the `Action` and the chips added) and
  `street` with the board. `toObservations` drops the villain's hole cards and the showdown.
- A `Brain` has `observe(o)`, `decide(legal)` and an optional `dispose()`. `createMathBrain()` returns one without
  `dispose`; it enumerates equities exactly and takes no `Rng`.
- The villain is modelled as the Java `RandomBot`: `randomAdvice(state)` returns the probabilities it samples from,
  facing a bet fold, passive and aggressive 1/3 each, otherwise passive and aggressive 1/2 each. It is never
  sampled.
- `profitMap(solver, game, situation, knowledge)` builds the `ActionDistribution`; `knowledge` is the
  `HeroKnowledge` (`hero`, `spectrum`). The solver gets one `SolverRequest` per call (game, hand state, effective
  stack, pot, spectrum, hero, button).
- `decide` returns `{ action, solverChoice, evByAction }`. `action` is always legal under `legal`. `solverChoice`
  is the class (`fold`, `passive`, `aggressive`) the advice creator picked, before preprocessing and clamping.
  A `Brain` may have `explain()`, returning the `Breakdown` of its last decision or null (`moves`, `base`,
  `biased`, `chosen`, see "cfr"); the math brain has none. A `Decision` carries it as `breakdown` only when the
  session asked for it; hand records never store it.
- `evByAction` holds the expected profit of each class in chips, relative to folding now: `fold` is 0 at the top
  of the tree.
- `passive` counts as won only the chips in the pot from the current street, after the call: on the flop, turn
  and river the pot at the end of the previous street is left out; preflop the whole pot counts. The loss is the
  chips the call adds.
- `aggressive` is the profit of the solver's own raise size (`createRaiseAction` sizing), before the preprocessor
  resizes it and before it is clamped into `legal.raise`. When the action ends up as a call or check because no
  raise is legal, `aggressive` still refers to that unclamped raise.
- A class the solver did not consider (no raise when the effective stack is 0) is `Number.NEGATIVE_INFINITY`.
- `data/preflop-strength.json` is the 169 by 169 preflop table, regenerated with our equity code by
  `node scripts/preflop-table.ts`; `preflopTable.test.ts` checks every cell against the Java table within 0.01.
- `npm run test:golden` (`src/brains/decisions.golden.test.ts`) replays 674 decisions of the Java bot and expects
  the same action and each class's EV within 0.5 % of the pot plus half a chip. It is not part of `npm test`. A
  mismatch is a porting bug.

## cfr

- `v1.mlcs.gz` is the play file of `solver/` (`export --streets play`, strategy format 2, `v1` checkpoint 18),
  gzipped: all four streets, the flop bucket table and the turn and river thresholds. Strategy format 3, written
  for `v2` presets with `bucketing = "potential"`, carries turn and river centroids instead of thresholds and
  buckets those streets live; the same loader reads it. `v2.mlcs.gz` is the `v2` play file (format 3, checkpoint
  10, 51 MB gzipped). The worker loads each file on first use and keeps it. `mallorca.wasm` is
  `solver/crates/wasm`, a plain `extern "C"` ABI over `mallorca-core::bot`; it imports nothing.
- `strategies.ts` names every shipped strategy once: `SHIPPED_STRATEGIES` maps a key (`cfr`, `cfr-v2`, the cfr
  values of the game's `Opponent`) to the asset `url` and the `record` (`BotRecord`, id and version) written into
  hand records; `WASM_URL` is the module. `loadCfrModel(url, read)` reads the module and the strategy through
  `read` (`ReadBytes`, `fetch` in the bot worker, `readFile` in the arena and the tests), inflates the strategy and
  calls `createCfrModel`.
- `abi.test.ts` pins the hand-kept mirror of `solver/crates/wasm/src/lib.rs` in `model.ts`: it loads damaged files
  through the real module and expects the message of each load error code, and reads each action kind from a known
  decision.
- `inflate(bytes)` gunzips with `DecompressionStream` when the bytes start with the gzip magic and returns other
  bytes as they are. `createCfrModel(wasm, strategy)` instantiates the module and loads the strategy; a bad file
  rejects with the reader's reason. `model.newBot()` returns a `CfrBot` handle, freed with `free()`.
- `createCfrBrain(model, rng)` is a `Brain` whose `dispose()` is always present. It forwards every `Observation` to the bot and draws
  one `rng.next()` per observed action (the off-tree raise mapping) and one per decision (sampling the strategy),
  so a seed fixes its play. `solverChoice` is the kind of the action; `evByAction` is `NaN` for every class.
- `setBias(bias)` passes a `BotBias` of five positive multipliers to `bot_bias`; all ones play the blueprint as
  sampled. The bot first plays its hand as a slightly stronger or weaker one: the buckets of each street are ordered
  by strength (preflop classes by their equity against a random hand, buckets after the flop are ordered already),
  and the node's row is blended from the two buckets next to the bot's strength percentile shifted by `δ`, which is
  `0.35 ln(1 / tightness)` before the flop and `0.2 ln(stickiness)` after it at a node with a fold, and
  `0.2 ln(aggression)` at a node without one. It then reweights by action kind: a check or a call by
  `1 / aggression`, a raise or an all-in by `aggression`; folds are not scaled. `bluff` acts last and only where she
  is checked to after the flop with a hand in the bottom 35% of the street's strength order (`BLUFF_ZONE`): with
  `t = log2(bluff)` clamped to [-1, 1], a share `t` of her checks moves into her bets, or into the node's average bet
  mix when the hand never bets, and below 1 a share `-t` of her bets moves back into the check. So 2 bets every
  such hand, 0.5 bets none, and the sizes stay those of the blueprint. `sizing` multiplies the pot fraction of the bet or raise she makes, clamped to the legal
  range, so it changes how big she bets, not how often.
- The coach reads the strategy through two more `CfrBot` methods. Hole-card pairs are indexed
  `b * (b - 1) / 2 + a` for cards `a < b`, 1326 in all. `range()` is the bot's own range: 1 per pair at the start of
  a hand, 0 for pairs that touch the board, times the probability of every action the bot sampled from the strategy
  (its byte over the node's byte sum, reweighted by the bot's bias when it plays one, as `decide` samples), a step that no pair takes being skipped; a decision played passive without
  sampling does not narrow it. `opponentRange()` is the player's range read the same way from the player's own
  steps: every action of his that the bot follows onto a tree action (an off-tree size after its mapping) is a step at
  that node with the neutral bias, so he is modelled as the blueprint's average; an action with no node under the
  cursor adds no step and keeps the range, and the pairs that hold one of the bot's hole cards are 0. `spot(legal)` is the node `decide` would sample from, without moving the bot:
  `moves` are the real actions of the node's tree actions under `legal`, `grid` holds 1326 rows of their
  probabilities (0 for pairs that touch the board; the bot's own cards keep their row, so the coach reads the
  player's hand from it), and `approximate` is true after a resync or
  an off-tree size taken as a call. Facing a bet after a resync it names the facing node, although `decide` may
  then sample from a check node with the probability of the bet-size mapping; with a small bet already taken as a
  street-closing call there is no spot. Both are null without a hand, a node or a live bot. In Rust they are
  `Bot::range`, `Bot::opponent_range`, `Bot::spot` and `Bot::strategy_grid` over `Abstraction::buckets`, which buckets
  every pair of a board at once and equals the per-pair `bucket`; the ABI exports `bot_range`, `bot_opponent_range`,
  `bot_spot` (`[approximate, n, kind, to, ...]`) and `bot_spot_grid`, each a pointer into a buffer of the seat, valid
  until the next call on it. `createCfrBrain` exposes `range()` and `opponentRange()` of its bot.
- `explain()` is the bot's last sampled decision, read after `decide`: `moves` (the real actions of the node under
  the `legal` of that decision), `base` (the probability of each move for the bot's own bucket, the node's bytes over
  their sum), `biased` (the same after the bias, equal to `base` with the neutral bias; the distribution `decide`
  sampled from) and `chosen`, the index of the sampled move. It is null before a decision, after a new hand starts,
  and when the last `decide` played passive without sampling (no node, no strategy, a held street). In Rust it is
  `Bot::last_decision`, filled by `decide` from the same `biased` weights it samples, and the ABI exports
  `bot_decision` (`[n, chosen, kind, to, ..., base..., biased...]`). `createCfrBrain` exposes it as
  `explain()`, which the worker reads only for a `decide` request with `explain: true`.
- Translation lives in Rust (`mallorca-core::bot`): chips scale by the big blind, an opponent raise maps to one of
  the two neighbouring tree sizes by the pseudo-harmonic mapping on pot fractions, the bot's own raise keeps the
  tree's pot fraction and is clamped into `legal.raise`, and a hand that leaves the tree resyncs to the nearest
  decision node of the same street, seat and facing-a-bet state.
- The passive action is size 0 on that axis: a bet below the smallest tree size maps to a check, and a raise to a
  call, or to that size. A resync facing a bet below the nearest facing node's price can land on a node without a
  bet by the same mapping. In such a node the bot faces a real bet the tree does not see: a tree check is a real
  call, a tree bet a raise of the same pot fraction, and when the tree already closed the street the bot calls.

## emotion

The opponent's emotional state is the source of truth for how her play, her face, her voice and her lines are
coloured. This layer is the model, with no session and no table; her live state at the table is a `persona`. The model and the origin of every formula and number are in `docs/emotion/README.md`, with
screenshots from the sandbox `web/prototypes/emotion-lab`; the code is the contract.

- `createEngine(personality, config = GAME_MOOD)` returns an `Engine`. `event(e)` appraises one `TableEvent` and
  returns the `Impulse`s it gave (emotion, amount, an English reason) and queues them; `step(dt)` advances time
  in seconds and lands them; she acts on what she feels `REACTION_S = 1` s after a moment, so her lines and the
  bias of a decision read her view that much later;
  `snapshot()` reads the state; `ahead(dt)` is the snapshot `dt` seconds later without changing the engine;
  `reset()` starts a session over. The engine holds no clock and no randomness.
- `Personality` is the Big Five in [-1, 1] plus `suppression` (habitual poker face) in [0, 1]. `traitsOf` derives
  the default mood (Mehrabian's weights, as in ALMA), the gain and the half-life factor of every emotion,
  `composure = clamp(0.55 - 0.35 N + 0.1 C, 0.15, 1.1)` (emotional stability), `discipline = clamp(0.45 + 0.3 C -
0.25 N, 0, 0.95)` (conscientiousness and calm), `expressiveness`, `mask`, `talkativeness`, three stances (logistic, in (0, 1),
  and one clamp): `selfBlame` (whom she blames for a loss), `coping` (`σ(-1.2 N + 0.6 E - 0.5 A)`, whether pressure
  is a challenge or a threat) and `urgency` (negative urgency of UPPS, `clamp01(0.5 N - 0.5 C)`), her `nature` per
  axis and `baseline`, her natural style (`style.ts`): every axis has one leading trait in `STYLE_WEIGHTS`
  (aggression E, looseness O, bluff low A, stickiness low N, sizing low C) and small others, `natureOf` is
  `Σ w · trait / (0.8 · max |w|)`, `styleFrom(nature, push) = 2^tanh(atanh(STYLE_SHARE) * nature + push)` with
  `STYLE_SHARE = 0.7`, and `styleOf(bigFive) = styleFrom(nature, 0)`: a person with every trait at ±0.8 reaches
  about 70% of the log range on the corner axes, the 32 such people cover all 16 corners of aggression, looseness,
  bluff and stickiness, and every style stays strictly inside (0.5, 2).
  `MALLORCA` is the personality of the shipped opponent. `PERSONALITIES` (`profiles.ts`) maps a `PersonalityKey` to
  a personality: 34 in all, the nine of the start screen (`mallorca`, `ingrid`, `mira`, `nina`, `lola`, `sol`,
  `rita`, `vera`, `greta`), sixteen extremes (every trait ±0.8, one per poker style), eight intermediate people and
  `neutral`, the average reference of the debug panel. Their sheets live in `persona`. The sandbox imports them from
  here and keeps only their names, descriptions and face looks.
- `setPersonality(p)` changes the traits from the next event or step and keeps the emotions, the impulses still
  rising, mood, approach, certainty, her fold chance, session result and pressure; `reset()` then starts the feeling over at the new default mood.
- Eleven emotions in [0, 1] (`EMOTIONS`): ten OCC types with their PAD point from ALMA and `injustice` and
  `surprise` of our own; every emotion also has an `APPROACH`, its dominance except anger 0.6 and injustice 0.4.
  An impulse is queued (`queue`) as `-ln(1 - amount)` and lands in `step` with a half-life of `ATTACK_S = 0.5` s
  (`rise`), so its steps add up to exactly one saturated impulse; every emotion decays with its own half-life.
- Appraisal (`appraisal.ts`, `feelings.ts`): `appraisalOf(event, { prospect, pressure, traits })` maps every
  `TableEvent` to the same axes (`Appraisal`: `value` signed, `realized`, `resolved`, the shares `self`, `opponent`
  and `luck`, `expected`, `unexpected`, `control`), sizes of bets and equity changes in bb through
  `scaled(bb) = 1 - e^(-|bb| / 20)` and of results through `settled(bb) = |bb| / (|bb| + 20)`, the same slope for
  small pots and still growing past 60 bb; `impulsesOf` turns the
  axes into impulses by one set of formulas (a bad realized outcome is distress, injustice, anger, shame and
  disappointment split by blame and coping; a bad prospect fear or anger; a good outcome joy, pride and relief of the
  fear held; a good prospect hope; surprise is `unexpected`) times her gains. No event kind names an emotion.
  `TableEvent`s: `deal` and `street` (her perceived equity and the money: pot, invested, stack behind, streets
  left; every change of equity is felt, with no threshold; its `cause` is `cards` for a new card, realized and the
  luck's share, `opponent` when his action narrowed his range, a prospect, or `reveal`, which gives nothing of its own),
  `opponentBet` (a prospect: welcome above about 90% equity, else a threat by `4 eq (1 - eq)`, weighed by `betWeight`;
  a `raise` against her multiplies the threat by `1 + 0.5 (1 + sat(pressure / 3))` and builds a session `pressure`;
  felt through `leaningOf(coping, equity)`), `opponentCall`, `ownMove` (her bet with the pot before it), `result`
  with `decided` and `aggressor`, who bet or raised last (`heFolded`: hers, pride by coping, no luck; `showdown`:
  luck and her fault weighed over the `story` of her chips, `Portion { chips, actual, known }`, the rest split by `shareOf(stance, aggressor) = σ(logit stance ± ln 3)` with self-blame
  on a loss and coping on a win as the stance: her own bet that got called is mostly her doing, his bet she called
  mostly his; `sheFolded`: pushed off by the size of his bet and her belief in the hand, some relief when it was cheap) and `chat` (a `ChatSignal`, the
  opponent's, realized or prospective). Her bet and his call have no impulses of their own; the engine remembers
  the aggressor of the hand and fills it in. A `street` after the hand is over is ignored.
- Belief (`tension.ts`): her bet sets `foldChanceOf(bet, pot) = bet / (pot + bet)`; his call or bet, a deal and
  a result reset it to 0. `beliefOf(equity, foldChance) = foldChance + (1 - foldChance) equity` replaces the
  equity in the tension, the leaning and the expectation of a result; `Snapshot.belief` is the belief now (null
  between hands).
- Tension (`tension.ts`): while a hand runs hope and fear track `tensionTargets`, the tension `sat(atStake / 20) *
4 eq (1 - eq)` split by the leaning `σ(logit coping + 0.5 logit eq)`, where `atStake = pot / 2 + future |2 eq -
1| / 2`; hope rises with a half-life of 0.8 s, fear of 0.25 s, and both fade with `RELEASE_S = 1.5` s once the
  hand ends. Everything
  else a running hand makes her feel is provisional (`Account` in `account.ts`): a turn of her equity releases the
  feelings of the other sign, a win releases the bad ones with `RELEASE_S`, a loss releases the good ones and keeps
  the held anger in the share the loss made real. A result gives only what the cards have not made her feel yet.
- Mood is a PAD point moved by ALMA's pull and push toward the intensity weighted centre of the active emotions and
  back to the default mood when none is active (`GAME_MOOD`: 600 s to change, 1200 s to return). Every emotion has
  an `APPROACH` and a `CERTAINTY`; the mood holds both beside PAD with a rest of 0 (`Snapshot.approach`,
  `Snapshot.certainty`), and `stepAxis` moves them every step toward the centre of the active emotions at
  `strength / changeTimeS` (`strength` the mean intensity of the active emotions) and back toward 0 at
  `(1 - min(1, 3 strength)) √3 / returnTimeS`: strong emotions switch the pull off, small ones lose to it.
- Play (`play.ts`): `affectOf(emotions, { shift, approach, certainty }, urgency)` is the `Affect` of four numbers,
  the sum of every emotion's (P, A, approach, certainty) plus `MOOD_WEIGHT = 2` times the mood shift, approach and
  certainty, with `URGENCY_PUSH * urgency * max(0, arousal)` added to approach. `playOf(affect, traits)` gives
  `intensity = |(P, A, approach)|`, `gate = I² / (I² + composure²)`, `reach = (1 - discipline) gate`
  and the bias `styleFrom(nature, pushOf(affect, reach, I))`, `PUSH_GAIN * reach * (PLAY_AXES[k] · affect) / I`
  with four weights per axis. `strainOf(emotions, mood)` is the length of the negative emotions' (P, A, approach)
  plus the mood's part times how unpleasant its shift is, and `overloadOf(strain, composure)` the same threshold on
  it: joy and pride reach the play but never put her on tilt. `Snapshot.load` is `{
intensity, strain, overload, reach, composure, discipline, parts }` (`partsOf`: the length of each emotion's contribution
  and the mood's), `Snapshot.affect` the affect and `Snapshot.bias` the `PlayBias` of five multipliers
  (`aggression`, `looseness`, `bluff`, `sizing`, `stickiness`) that tilt the blueprint's action probabilities at one
  decision; with no feeling it is `Traits.baseline`. The session result has no direct term. The bot's `BotBias`
  reads `tightness` as `1 / looseness`.
- `maskOf(habit, effort, overload) = clamp01(habit + (1 - habit) effort) (1 - 0.6 overload)` is her poker face: the
  share of the feeling she hides, which overload takes away.

## face

Her face and voice as plain numbers, ported from the sandbox; the formulas and their sources are in
`docs/emotion/README.md` ("Лицо", "Голос"). The layer decides nothing about play and draws nothing: `ui` renders
what it returns.

- `FaceLook` is the face of a character: gains of `brows`, `eyes` and `mouth`, `smileSide` (smile asymmetry),
  `blink` (blink rate), `lettersPerSecond` (speech pace) and `leak` (`1 + 0.5 N`, how hard a masked reaction leaks).
  `MALLORCA_LOOK` is hers.
- `EMOTION_FACES` (`prototypes.ts`) give every emotion its own face from FACS: target `[value, threshold]` per
  ARKit blendshape or raw MetaHuman control (`browLateralL`, `eyeLowerLidUpL`, `mouthLipsTightenUL`, ...), a head
  offset (pitch, yaw, roll), a gaze offset and a blink rate factor. `MOOD_FACES` give each PAD axis a face per sign
  (her temperament at rest), `CONTROL_FACE` the effort of hiding (pressed lips, raised chin).
- `expressionOf(feelings)` (`feelings.ts`) is the one mapping from feelings to the face. Each emotion is a layer at
  `level = emotion * expressiveness`, each mood axis a layer at `0.9 |axis| * expressiveness`, the acted stance a
  layer per axis at `mask |axis|`, the control face a layer at `mask * strongest emotion`. A control shows
  `value * activation(level, threshold)` with `activation = 1 - (1 - x)²` from its threshold (visible at 0.2,
  saturating at 1); layers combine per control by the soft maximum `1 - Π(1 - v)`, and a smile and a frown, or a
  raised lid and a blink, give way to each other by `0.8 min`. The mask hides a felt emotion per region (mouth 0.9,
  eyes 0.5, brows 0.35, head 0.7, gaze 0.6) and leaks up to half of it as the feeling nears 1; the temperament is not
  masked. Head and gaze offsets grow linearly with the level and sum; blink and eye shine factors multiply (shine brightens with joy, hope, surprise and pride, dims with distress, disappointment and shame). `ANCHORS`, `blendOf` and `faceOf` (PAD-placed anchors)
  remain only for the emotion lab.
- `maskOf` is the poker face of `emotion`, re-exported, so the face and the prompt read the same mask;
  `feltPadOf(snapshot)` is half the mood plus every emotion's PAD point (surprise left out); `shownPadOf(felt,
mask, acted)` blends the felt point toward the acted one (neutral when null).
- `STANCES` gives the acted face of a `Stance`: a bluff acts confident `(0.2, 0, 0.6)`, a hidden strong hand keeps a
  neutral face (null).
- `faceFrame(snapshot, presenting, look)` takes what her persona presents (`{ stance, effort }`, or null) and returns a `FaceFrame`: `felt`, `shown`, `mask`, the `weights` of `expressionOf` shaped by the look and kept in [0, 1], the `head` and `gaze` offsets that `Motion` adds to her pose, the eye `shine` that `Motion` eases into the pose and `RigAvatar` turns into the gloss, clearcoat and iris light of her eyes (`eyeShineOf`, today's glossy eye at 1),
  with `mask = maskOf(traits.mask, effort or 0, overload)`, the view's own mask,
  `idle` (`nervous = 0.7 fear + 0.4 shame + 0.3 max(0, -approach of mood)`, `arousal` of the felt point and the look's
  `blinkRate` times the blink factor of her feelings) and the `prosody` of her voice. Nervousness reads the felt state, so the mask never hides it.
- `pulsesOf(impulses, mask, look)` gives a `Pulse` (`weights`, `amp`, `attack`, `hold`, `release`, `delay`,
  `blinks`) with the full face of `EMOTION_FACES` for the strongest impulse of each emotion of at least 0.12: long and open with an open face, a
  micro-expression of about 0.3 s behind a mask, followed 0.3 s later by a control pulse of pressed lips with two
  blinks.
- `prosodyOf(shown, overload, sadness)` gives the `rate`, `pitch` and `volume` of speech;
  `visemesOf(text, lettersPerSecond)` the `VisemeCue`s (one of the 15 Oculus visemes, its time and character
  index) of a line, and `speechOf(text, prosody)` those of her line at her pace times `prosody.rate`.

## persona

Her at the table: one `Personality` of `emotion` alive for one session. The emotional state is the source of truth;
speech, the face, the voice and the bias only read it through a `PersonaReader`.

- `createPersona({ seat, rng, personality? })` returns a `Persona` (`MALLORCA` by default). `rng` draws every equity
  sample and strength class, so a seed fixes her. `observe(events, nowMs)` advances the engine to `nowMs`, then for
  each event tracks the hand (`hand.ts`), appraises it and returns one `Moment`: the `event`, the `HandState` `before`
  and `after` it, her `strength` class where she sizes up her hand (her check, call or raise, a raise of the player,
  `handEnded`; null elsewhere), on `handEnded`, `playerBluffShown` (the player bet the river and showed a weak
  hand), the `impulses` the event's appraisal returned and the `journalIds` of the journal entries it made. The
  moments are how speech learns what she perceived, event by event.
- `perception.ts` feeds the `emotion` engine: her cards as `deal`, every street, bet and showdown as `street` with
  her perceived equity (against the player's range until he shows, then against his cards) and the money (pot,
  invested, stack behind, streets left), a raise of the player as `opponentBet` (`raise` when it answers her own bet
  or raise on that street), the hand end as `result` judged by her equity against his shown cards on the board when
  the money went in at a showdown, with `decided` (showdown, he folded or she folded), her bet or raise as `ownMove`
  with the pot before it, a call of the player as `opponentCall`, and the signals of `hear(signals)` as `chat`.
- `characters.ts`: `CHARACTER_SHEETS` gives every `PersonalityKey` a `CharacterSheet`: `name`, `short` (who she is
  in a few words), `about` (the person) and `poker` (how she plays). The debug panel labels its characters with them;
  the start screen keeps its own copy for its nine.
- `view(nowMs)` reads her at `nowMs` without moving her (the engine's `ahead`; a time at or before the last
  `observe` reads the current state): `personality`, `snapshot`, `hand`, `presenting`, what she acts, or null:
  `{ stance: 'bluff', shows: 'strong', effort: 0.6 }` after her bet or raise with a weak class until the street or the
  hand changes, else `{ stance: 'hide', shows: 'weak', effort: 0.5 }` while her class is strong in a live hand
  (`PRESENTING_EFFORT`); `mask`, `maskOf(traits.mask, effort or 0, overload)`, the share of her
  feeling she hides right now, which the face, the words and the prompt all read; `bias` (the bot's `Bias`: aggression, bluff, sizing and stickiness of the engine's `PlayBias` and tightness
  `1 / looseness`, `toBotBias`; her natural style when calm), `words` (up to three mood words for the prompt: `on tilt` at overload 0.6
  and more, then the emotions of 0.25 and more, strongest first) and `speakFactor`
  (`1 + 0.25 clamp((arousal above her default + overload) / 2, -1, 1)`). Every reader asks `view` with its own
  `now`, so there is one timeline.
- `strength()` is her class: `classOf` of her perceived equity, the last equity against the player's range she
  computed while his cards were hidden (the number her hope and fear follow): strong at 0.62 and more preflop and 0.75
  and more after the flop, weak under 0.45. It draws no samples, so a view polled by the face never moves her
  generator. The bluff appraisal at the hand end reads the same class. `strengthOf(hole, board, rng)` classes a hand
  against a random hand and stays for the player's shown bluff and the arena's bots.
- The player's range is every pair at weight 1 when a hand starts. `narrow(weights, handNumber)` replaces it with
  1326 weights indexed as `cfr` indexes pairs (`b * (b - 1) / 2 + a`); the pairs that touch her cards or the board
  drop out. It is ignored for another hand, after the hand ended or the player showed, and when no live pair has
  weight. A new range is appraised at once as a `street` with her equity against it, so a raise that narrows him to
  strength moves her equity down and the hope and fear targets follow; a single action usually moves it less than
  the 20% swing, which gives light fear and no disappointment. The `opponentBet` of the action itself is appraised
  against the range before it.
- The journal is her impulse stream: one `JournalEntry` per `TableEvent` she appraised (`chat` included), with an
  `id` that grows from 1 for the life of the persona, `handNumber`, the `event`, the `impulses` it returned and
  `words`, the mood words after the call that made it; the newest 50 are kept (`JOURNAL_SIZE`). `journal()` lists
  them newest first, `journalSince(id)` the entries after `id` oldest first, `lastJournalId()` the last id. Every
  reader keeps its own cursor.
- `setPersonality(p)` changes her traits from the next event; `reset()` starts her feeling over and empties the
  journal.

## conversation

Her speech as a planner: code decides whether she speaks, which act it is, what can be heard, how long it may be and
which facts it may name; the server only words the plan. The model, every number with its label and the sources are
in `docs/conversation/README.md`; the code is the contract.

- `occasionsOf(moments, seat, strengthNow)` (`occasion.ts`) turns the moments of a step into `Occasion`s, oldest
  first: `herBet`, `herCall` (check or call), `herFold`, `playerRaise`, `card` (a dealt street whose strongest
  impulse is at least 0.2, `CARD_IMPULSE`) and `handEnded` with its `end` (`bluffCaught`, `playerBluffShown`, `won`,
  `lost`, the first that holds). An occasion carries its impulses and journal ids, the hand at the end of the step,
  the street of the action and the street the line belongs to (a call that closes a street belongs to the next one),
  her class and `endsHand`. `replyOccasion(text, hand, strength, previous)` is the player's line, `playerSaid`.
- `RULES` (`rules.ts`) is a table of data: an occasion kind, conditions (an emotion of the occasion's impulses or her
  snapshot at a minimum, a class, what she presents, overload, a hand end), an act and a chance (a number or one per
  class). Of the rules that match, the one with the most conditions wins, then the first. `speakChanceOf(rule,
class, mask)` moves a per-class chance toward the mean of its classes by her mask; the arena's talking bots read
  the `herBet` rule through it.
- `judge({ occasions, view, pace, nowMs, rules? }, rng)` (`verdict.ts`) returns a `Verdict` per occasion, newest
  first: the matched rules, the chosen one, the chance (base, masked, her speak factor, final), the roll, the time
  since her last line, and whether she speaks or why not: `noRule`, `pace` (1.5 s after a line, `PACE_MS`), `street`
  (one unprompted line a street; not at a hand end), `roll`, or `superseded` (a newer occasion of the step spoke). A
  `playerSaid` occasion passes every gate. A speaking `herBet`, `herCall` or `playerRaise`, or a reply after one of
  them or before any, draws a claim about her hand: with the chance 0.7, the truth with `1 - mask`, else what she
  presents, else nothing; a claim makes the act `claim`.
- `drawHumour` (`humour.ts`) decides whether the line is a joke and of which style (`affiliative`,
  `selfEnhancing`, `aggressive`, `selfDefeating`): a tendency per style from the Big Five weighted by the
  meta-analysis of Plessen et al. 2020, a state multiplier from her emotions and mood, a chance of about 0.15 scaled
  by extraversion, pleasure, overload, fear, a cooling after a joke and the act, and the styles the act allows. A joke
  carries its target (`self`, `play`, `situation`), intensity and whether it is softened.
- `planOf` (`plan.ts`) builds the `UtterancePlan` (version 2): the act; `occasion`, one English sentence of public
  facts (`occasionText`); `voice`, what can be heard (her emotions times `1 - mask`, a bluff heard as pride at
  `0.5 * mask`, the occasion's emotion first once it is heard at 0.15, else `calm`); `words`, the act's budget
  scaled by extraversion and cut to 4 at overload 0.6; `humour`; `claim`; `facts` (`publicFacts`: the street, board,
  pot and stacks in big blinds, the hand's actions, the dealt turn or river card, the result of a hand that ended and
  both shown hands after a showdown; her cards never before they are shown); `heard`; `session`, the session line;
  and the hand number and streets for staleness.
- `createPlanner({ seat, rng, rules? })` (`planner.ts`) returns a `Planner`: `observe(moments, persona, nowMs)` and
  `reply(text, persona, nowMs)` return `Planned` (`verdicts`, `plan` or null, the humour draw), planned on her
  feeling `FEELS_AFTER_MS = REACTION_S * 1000` after the moment, when the impulses of the moment have risen; `heard(signals)` and
  `summary()`. It keeps the pace, the last occasion of the hand, the lines since her last joke and the bets and
  reraises of the hand. A reply does not mark the pace.
- `SessionSummary` (`summary.ts`) counts hands, her net, the player's shown bluffs and all-ins, the signals heard and
  up to four `notable` hands: the biggest pot she won and lost of 20 bb or more, her last caught bluff and the most
  fought hand (4 bets and raises or a reraise; more bets, then the bigger pot).
- Her words never decide a move and never change her: the planner holds no persona and takes only types from
  `persona`.

## coach

- `coachFacts(request)` (`facts.ts`) turns a `CoachRequest` (`model`, the hand's `observations` from the player's
  seat, `legal`, `pot` with every bet on the table, and the bot's `range` or null) into `CoachFacts`, plain data. It
  replays the observations into a fresh `CfrBot` in the player's seat (off-tree draws from `mulberry32(handNumber)`,
  so the same request gives the same facts), reads `spot(legal)` and frees the bot.
- `hint` holds the spot's `moves` (`CoachMove`: `label` fold, check, call, bet, raise or allIn, `amount`, `tone`
  fold, passive, small, large or allIn; a raise is large above 0.75 of the pot after the call; tree actions that land
  on the same real move are merged and their probabilities summed), `mine`, the
  probabilities of the player's own hand, `approximate` and `heroCell`. `strategy` is the spot's grid folded to 169
  cells (`grid.ts`: cell `row * 13 + col` from ace to two, pairs on the diagonal, suited above, offsuit below; a cell is
  the mean of its live pairs, null when none is live); `range` folds the bot's range the same way after the player's
  cards and the board are removed, and `combos` is its total weight. Both are null without a spot or a range.
- `equity` is the player's equity against that range, or against a random hand when there is none (`versus`
  `range` or `random`), through `SpectrumEquilator` on a board and the preflop table before it (`equity.ts`).
- After the flop, `composition` (`composition.ts`) splits the bot's range by `classify`: `strong` (a straight, flush,
  full house or better, or trips and sets that use a hole card), `twoPair` (both hole ranks pair), `topPair` (a hole
  pair at or above the top board rank), `pair`, `draw` (flop and turn: a flush draw with a hole card, or two or more
  ranks that complete a straight with a hole card) and `air`; a pair or trips on the board alone is not the bot's
  hand. `ahead` is the weighted share of live range pairs the player's current hand beats, ties half. `outs`
  (`outs.ts`, flop and turn, against the range or a random hand) are the cards that raise the player's category by more than they raise the board's own
  (a board pair that only adds a second pair is not an out), or that make a better straight or flush than the board
  shows, and leave the player ahead of more than half of the range; `nextCard` is their share of the unseen cards and `byRiver` the chance over two cards on the flop.
  `blockers` (`blockers.ts`) is the share of the range's `strong` and `twoPair` weight whose pairs hold a player's
  card. Composition and blockers are null without a range, all three before the flop.
- Review (`review.ts`): `reviewDecision(hint, action, street, spot)` finds the hint's move of the player's action (a
  raise goes to the nearest sized move, all-in included) and grades its frequency: `strategy` from 25 %, `rare` from
  5 %, `off` below. `spotOf(events, seat)` (`spots.ts`) names the leak spot of a decision from the hand's events
  before it: `open` (the button's first preflop action, no raise), `threeBet` (the big blind facing one raise),
  `foldToThreeBet` (the opener facing one re-raise; a four-bet is no spot), `cbet` (the last preflop raiser on the flop with no bet yet), `foldToCbet`, `turnBet` and
  `riverBet` (nothing to face) and `riverFold` (facing a river bet), or null. `leaks(decisions)` (`leaks.ts`) gives,
  per spot in that order, the number of decisions, the player's share of the spot's kind (raises, or folds for the
  three folding spots) and the strategy's mean share of moves of that kind; the panel shows a spot from `MIN_SPOTS`
  (10) decisions.
- `coachMove(action, legal, pot)` (`moves.ts`) labels a real action as a `CoachMove`; the session's debug state
  uses it too.
- `odds` (`odds.ts`) is null with nothing to call, else `requiredEquity = toCall / (pot + toCall)`,
  `mdf = (pot - toCall) / pot` and `bluffShare`, the bluff share the bet can hold, equal to `requiredEquity`.

## game

- `createSession({ bot, seed, botDelayMs, humanSeat, names, mode, startingStacks?, records? })` returns a
  zustand store with `SessionState` (its engine state is `table`) and the actions `start(mode?, opponent?)`,
  `nextHand`, `act(intent)`, `leave` and `dispose`. `start(mode)` replaces the session's mode for this and later
  starts; `start()` keeps the current one. `opponent` (`math`, `cfr` or `cfr-v2`, `OPPONENTS` in `opponent.ts`;
  `opponentsFor(finePointer)` leaves `cfr-v2` out on touch screens, so a phone never downloads it) works the
  same way: when it differs from the current one, `start` first awaits `bot.select(opponent, seed)` and
  `SessionState.opponent` becomes the opponent the bot answered with; hand records carry its id (`botRecord(opponent)`
  in `records/record.ts`: `math` version `1`, otherwise the `record` of `SHIPPED_STRATEGIES`, `cfr` version
  `v1-18`, `cfr-v2` as id `cfr` version `v2-10`). `seed` drives `mulberry32` for every shuffle. The actions are module functions
  over one shared `Runtime` per session: the store accessors, the bot, the RNG, the timers, the hand recorder, the
  mode, the session tally and an epoch that `start` and `dispose` advance.
- `phase` is one of `idle` (before `start`), `humanToAct`, `botThinking` (waiting for `decide`), `animating`
  (the `botDelayMs` pause before the bot's action is applied), `handOver`, `tournamentOver` and `sessionOver`.
  `act` is ignored unless the phase is `humanToAct`, and `nextHand` unless it is `handOver`. `leave` moves a cash
  session from `handOver` to `sessionOver`, where `act` and `nextHand` do nothing; in any other mode or phase it
  is ignored.
- `session` is `{ hands, net }` for the human seat: `hands` counts completed hands and
  `net = stack - startingStack(mode) - top-ups` in chips, where the top-ups are the human's `toppedUp` amounts
  since `start`. Mid-hand `net` uses the stack at the start of the hand (after any top-up, blinds included), so it
  changes only when a hand completes.
- Turn loop: after each step the session forwards the events to the bot as observations, then either waits for
  the human or asks the bot to decide and applies its action after `botDelayMs`.
- All-in run-out: when a step ends the hand at a showdown and deals one or more streets, and `botDelayMs` is above
  zero, `runoutOf(step)` in `runout.ts` splits it into one stage per dealt street and a tail from the `showdown`
  event on. The session shows each stage for `RUNOUT_MS` (1200 ms) in phase `animating`: the stage's table has the
  board and pot of that street, the stacks before the award, `hand.street` `showdown` and no winner, and only the
  stage's events are recorded, logged and observed. The tail then sets the final table and the result. The view
  model shows both hands face up while `hand.street` is `showdown`. With `botDelayMs` 0 the whole step lands at once.
- `Intent` is `fold`, `passive` (check or call) or `raise` with a target. `resolveIntent` turns it into a legal
  action: a raise is rounded and clamped into `legal.raise`, a fold becomes a check when checking is free.
- `log` holds the `LogEntry` values of the session. `groupHand(log)` in `handLog.ts` splits the last hand, with
  the top-ups before it, into `StreetGroup` values (`street`, `cards`, `pot`, `entries`): a group per dealt street
  with the pot of its entry, and a `showdown` group from the first `show` entry. `lastActions` holds one tag per seat for the current street,
  `{ key, params }` with `key` under `actions` (`fold`, `check`, `call`, `bet`, `raiseTo`, `allIn`); a raise
  with no bet on the street is a `bet`, in the tags and in the log. Every `streetDealt` clears both tags, and
  `closingActions` keeps the tags the last one cleared, the actions that closed the previous street. Both are
  reset when a hand starts.
- `result` is set when a hand completes: `winner` (null for a split), `category` of the shown hand or null,
  `showdown` and `amount`. `amount` is the pot collected, twice the smaller contribution, or each share for a
  split. It equals the `win` entry of the log; an uncalled bet is its own `returned` entry.
- `BotClient` has `observe(observations)`, `decide(legal, bias?, explain?)` (with `explain` the decision carries
  the brain's `explain()` as `breakdown` when the brain has one), `reset()`, an optional `select(opponent, seed)`, an
  optional `coach(observations, legal, pot)`, an optional `opponentRange()`, an optional `warm(opponent)` and an optional `dispose()`. `workerBot()` runs the brain in `bot.worker.ts` over the `WorkerRequest` and `WorkerReply`
  messages in `workerProtocol.ts`; `createWorkerHandler(newBrain, post, load)` in `workerHandler.ts` is the worker's
  message handling as a plain function. A `select` request queues every later request until the opponent's brain
  factory is ready, then replies `{ id, opponent }` or `{ id, error }` and keeps the old brain on an error. The worker
  loads the model of each cfr opponent once, on its first `select` (`loadCfrModel` with `fetch` of `WASM_URL` and the
  opponent's `SHIPPED_STRATEGIES` url; a failed load is retried on the next `select`), and seeds its brains with
  `mulberry32(seed)`. A `coach` request (`{ id, observations, legal, pot }`) reads `range()` of the playing brain when
  it arrives (a cfr brain has it, the math brain has none), loads the coach model (`coachModel(opponent)` in
  `createWorkerHandler`, the opponent's own strategy, `cfr` for the math bot) and replies `{ id, facts }` or
  `{ id, error }`. The coach never touches the playing brain's RNG. An `opponentRange` request (`{ id }`) replies
  `{ id, range }` with `opponentRange()` of the playing brain when it arrives, after every observation sent before
  it, or null for the math brain. A `warm` request (`{ opponent }`, no reply, never queued behind a `select`) starts
  loading a cfr opponent's model, so the start screen can begin the download as soon as the player picks the
  solver (`prepare(opponent)` of the session). While a model downloads the worker posts `{ progress: { opponent,
received, total } }` (`readWithProgress` in `progressRead.ts`, at most one notice per percent); `onProgress` of the
  client hands it to the session, whose `loading` holds it until the download is complete (`loadingOf`), and the
  start screen shows "Bringing the solver to the table · N%" over a thin amber bar (`start-loading`, a
  `progressbar`; without a known size the line has no number and the bar sweeps). A shared worker's client stops its
  listeners when its game is disposed. `sharedWorkerBot()` keeps one worker for the page: `main.tsx` takes a
  client from it for every game, and disposing a game's client resets the worker instead of stopping it, so a
  loaded model survives Play again and a new evening. `vercel-output-config.json` serves `/assets/*` (hashed
  names, the models among them) with `Cache-Control: public, max-age=31536000, immutable`. Replacing a brain disposes it. `inProcessBot()` runs the math brain on the main thread and
  rejects `select('cfr')`.
- `withFallback` wraps a client: when `decide` rejects or takes longer than 5 s, it disposes the primary, replays
  the observations of the hand into an in-process bot and uses it from then on. It falls back once, and a failure
  from before `reset` or `dispose` does not trigger it. Its `coach` forwards to the active client with the same timeout as
  `decide` and rejects after a fallback or when the client has none; its `opponentRange` does the same but answers
  null instead of rejecting. The session drops a decision that arrives after `start`
  or `dispose`.
  Its `select` answers `math` without asking a client that has no `select`; when the client's `select` rejects or
  takes longer than 60 s, it falls back the same way and answers `math`.
- Coach (`coach.ts`): `SessionOptions.coach` and `setCoach(on)` switch it; `SessionState.coach` is `{ status, facts, review, log }`
  with status `off`, `idle` (on, nothing to show), `waiting`, `ready` or `unavailable`. At every `humanToAct`, and
  when it is switched on at the player's turn, the session sends every observation of the hand from the player's
  seat with the legal actions and the pot. A reply after the player acted, a new hand, `setCoach` or `dispose` is
  dropped; facts clear when the player acts and when a hand starts. When the player acts on ready facts with a
  hint, the action becomes a `CoachDecision` in `review` (this hand, cleared when a hand starts) and `log` (the
  session), and the recorder keeps it for the hand record. A rejection, or a client without `coach`, is
  `unavailable`.
- `toViewModel(state, humanSeat)` returns the `ViewModel`: per seat the name, stack, street bet, button, whether
  it is to act, the cards (`'back'` for the bot's cards until a showdown), the last action tag and the closing
  action tag; the board; `pot` as `{ collected, total }`, `collected` the chips of the previous streets and
  `total` with the street bets; the blinds (from `rulesOf(mode).blinds`) and hand number; the `mode` (`cash` or
  `tournament`); `session` with `hands`, `netBb` and `bbPer100` (one decimal, `bbPer100` null with no hands); the
  controls (`fold`, `passive` with its amount, `raise` with `kind` (`bet` with no bet on the street, otherwise
  `raise`), `min`, `max` and the presets `halfPot`, `pot` and `allIn`, and `enabled`); the result and the
  tournament winner.
- `SessionOptions.records` is `{ store, sessionId, now }`; without it nothing is recorded and `sessionId` in the
  state is null. `records/recorder.ts` collects the events of each hand from `beginHand` on and, when the hand
  completes, calls `store.add(handRecord(...))` without awaiting it; a rejection, a synchronous throw or a failing
  `now()` is ignored and the game goes on. A bot `Decision` is recorded with `recordDecision`; its `eventIndex` is
  the index of the resulting `acted` event in the hand's events. The timeout fallback plays without a decision
  and records none. `bot` is `botRecord` of the session's opponent (`MATH_BOT` by default), `playedAt` is `now()`
  at completion.
- Table talk (`sessionConversation.ts`): `SessionOptions` takes `conversation` (a `ConversationClient`, default `silentConversationClient`),
  `connectConversation` (a loader for the client, called at most once), `now` (default `Date.now`), `locale` (default `en`),
  and `conversationOn` (default true). `SessionState.conversation` is
  `{ available, on, lines, bubbles }`: with a Solver opponent (`cfr` or `cfr-v2`), `available` is
  `client.enabled`, or true while
  a `connectConversation` has not answered yet; `lines` are the last 100 `ChatLine`s (`id`, `speaker`, `text`, `handNumber`,
  optional `undelivered`) and `bubbles` the latest line per seat. `connectConversation` runs when a Solver session starts with
  conversation on, or when conversation is switched on in one, and its client is attached; a silent client hides the conversation.
  Only a Solver opponent makes conversation available and connects a client. The `Planner` lives across hands,
  and every step's moments reach `Planner.observe` after the persona, also with conversation off. A plan calls
  `client.planLine` (version 2) without waiting. Its text is kept only if the epoch matches, conversation is still
  available and on, and the hand number and street still match; a hand-end line (`plan.endsHand`) is kept until the next
  hand's first action; a `null` text (the function rejected both attempts) shows nothing. `say(text)` (trimmed, at most 200 characters) and `quick(niceHand | bluffing | notThisTime,
text)` (the caller's localized label) append the player's line at once, plan an answer with `Planner.reply` and call `client.planReply`; `quick` sends
  `quick: true`. `say` feeds the reply's signals to her persona (`persona.hear`) and the summary
  (`Planner.heard`), `quick` its own (`compliment`, `mockBluff` after any
  raise of hers in the hand, else `tease`, `claimStrength`). A reply that is null or fails marks the player's line
  `undelivered`. `setConversation` and `attachConversation(client)` change the switch and the client. There is no tells setting:
  how readable she is comes from her mask.
  A `summary` goes out on an effective `leave`,
  on `dispose`, at the end of a tournament, before a new `start` replaces the `Planner`, every 50th hand and on
  `pageHidden()` (with `keepalive`), only when a hand completed since the last one, and it holds what changed since
  the last summary. Nothing is sent when conversation is off or unavailable, and every client error is ignored. `toViewModel`
  adds `conversation` with `herBubble` and `playerBubble`.
- Her persona (`sessionPersona.ts`, wired with speech and the face in `sessionWiring.ts`): each `start` makes
  `speech = mulberry32(seed ^ 0x7a1c)`, then a `Persona` for the bot's seat seeded with
  `mulberry32(floor(speech.next() * 2^32))` and the personality chosen in the debug panel, then a `Planner` with
  `speech`, for every opponent (her face needs her against the math bot too). Every step runs `bot.observe`, then
  `persona.observe`, then `Planner.observe` with its moments, then the face. Against a Solver, every `decide`
  and the recorded decision get `persona.view(now()).bias`, whatever the client and the conversation switch: her
  feeling always reaches her play; the math bot gets no bias. Against a Solver, after a step with an action of the
  player that does not end the hand, the session asks `bot.opponentRange()` once the current task is done, so a
  decision the step leads to reaches the bot first, and passes the answer to `persona.narrow` with the hand number of
  that step, if the epoch and the persona are the same and no later request was made; null or an error keeps the
  range she has.
- Face (`sessionFace.ts`, wired in `sessionWiring.ts`): `SessionOptions.faceOn` (default true) and `setFace(on)` switch it;
  `SessionState.face` is `{ on, cues }`. While it is on, every step's events, after `Planner.observe`, add `FaceCue`s
  with increasing `id` (the last 24 are kept): a `pulse` for each `Pulse` of `pulsesOf(impulses, mask)`, the impulses
  of the journal entries after the face's own cursor (`persona.journalSince`, from 0 for a new persona), the
  mask of the frame at that moment, and a `gaze` from the events (`gazeOf` in `faceCues.ts`): her hole cards `cards`,
  a dealt street `board`, her bet, call or raise `chips` with `then: 'player'`, the player's action `player`, the
  hand end `player`. The cursor moves also while it is off and when it is switched, so switching it on shows no old
  reaction. `faceNow()` is `faceFrame(view.snapshot, view.presenting, MALLORCA_LOOK)` of `persona.view(now())`, or null while it is off or before
  `start`; it never moves the engine, so the face changes no move and no seed. `toViewModel` adds `face` (`on`,
  `cues`). `restingFaceOf(character)` is the frame of a fresh persona of that character, her temperament at rest,
  cached per character. `game` re-exports `FaceFrame`, `FaceCue`, `GazeTarget`, `Pulse`, `Weights`, `VisemeCue` and `speechOf`.
- The payload builders (`conversationClient.ts`) send version 2 bodies (`toPlanLinePayload`, `toPlanReplyPayload`):
  the plan with its cards as text, the Big Five, the last 8 chat lines and `debug` in a traced session; `quick` on a
  reply; the summary with only its counts (not `notable`) and `netBb` as the player's net (the negated net of hers).
  The remote client reads `{ text, attempts, prompt? }` as a `LineAnswer` and adds `signals` for a reply.
  `loadConversationClient({ url, anonKey })` (`conversationLoader.ts`) imports `remoteConversation.ts`, the only module that uses
  supabase-js, on demand, and answers `silentConversationClient` when a value is missing or loading fails;
  `conversationConnector(config)` is undefined without both values and otherwise loads the client once. `main.tsx` passes it
  to `createSession` as `connectConversation`, so the anonymous sign-in happens only for the Solver opponent with conversation on, and
  `onPageExit` (`pageExit.ts`, `pagehide` or the document becoming hidden) calls `pageHidden()`. The remote client
  keeps the latest access token, so a `keepalive` summary is sent at once with `fetch(..., { keepalive: true })`.
- Emotion debug (`debug.ts`): with `SessionOptions.debug` true (a development build, or the hidden `?debug` link in
  production), `SessionState.debug` is a `DebugState`, otherwise null. It holds the `personality` (a `PersonalityKey`, or `custom` with its
  `Personality`), her `snapshot` (`persona.view(now()).snapshot`, there for every opponent since the face reads it), `sentBias`, the bias sent with
  the last `decide` (null before one, or against the math bot), the last `DebugDecision` (her hole cards, the board,
  one `DecisionRow` per move of the `Breakdown`, its `coachMove` label and amount with its `base` and `biased`
  probability and whether it was `chosen`, and the action the session applied as a `coachMove`; null until a
  decision with a breakdown), `journal`, the persona's `journal()` as `DebugEntry`s with `spoke`, true on the
  entries whose ids an occasion with a plan holds, and `conversation`, the `ConversationTrace` (`conversationTrace.ts`):
  one `TraceEntry` per verdict, newest 50 (the verdict, the plan and humour draw, the request time and the echoed
  prompt, the attempts and the answer, and the `fate`: `shown`, `stale`, `filtered`, `error`, `noClient`, `off`,
  `silent` or `pending`) with the `totals` (occasions, lines, silences by reason, the mean words of a shown line,
  rejections by reason). The trace exists only in a debug session (`wireHer` makes it, `wireProbe` the probe) and
  refreshes the debug state on every change. It is refreshed after every step's `Planner.observe`,
  every `hear`, every `start`, every bot decision and each action below. With it, every `decide` request
  carries `explain: true`; without it none does, and the worker never calls `explain()`. The actions
  `setPersonality(key | personality)` (applied to the running persona and to every persona a later `start` makes) and
  `resetFeeling()` (the persona's `reset`) do nothing without it. Opening or closing the panel calls nothing on the session.
- `toDebugView(debug)` returns the `DebugView`, plain data for the panel: `personality` and the `bigFive`,
  `suppression`, `baseline` (her natural style as `[key, value]` in `BIAS_KEYS` order) and the derived `traits` (default mood, composure, discipline, `selfBlame`, `coping`, `urgency`, the gain of each
  emotion); `emotions` as `[emotion, value]` in `EMOTIONS` order; `mood`, `approach`, `certainty`, `defaultMood` and `octant`;
  `load` with the `intensity`, `composure`, `overload`, `reach` and the `parts` in `EMOTIONS` order then `mood`;
  `sessionNetBb` and `pressure`; `engineBias` (the five `PlayBias` multipliers in `BIAS_KEYS` order, all ones
  without a feeling), `push` (the push of her state per axis from `pushOf`, zeros without a feeling) and `sentBias` (the `BotBias`,
  `tightness = 1 / looseness`, or null); `decision`; `journal`; and `conversation`. The panel has two tabs, Feelings
  and Conversation (`mallorca.debugTab`); the Conversation tab shows the totals, every trace entry and a button that
  copies the trace as JSON, and a journal entry and the trace entry it fed link to each other.
- `simulation.test.ts` plays full tournaments between the bot and a seeded random human through the session and
  checks that chips are conserved, the session never stalls and the winner holds every chip.

### Hand records

`game/records/` is named apart from the engine's `handHistory` log.

- `HandRecord` (`record.ts`), version 1: `id` (`<sessionId>-<handNumber>`), `sessionId`, `mode`, `handNumber`,
  `playedAt` (ISO time), `names`, `humanSeat` (null for arena hands, where both seats are bots), `bot`
  (`{ id, version }`), `holeCards` of both seats and `board` as two-character strings, every engine `events` of
  the hand from `toppedUp` on, and `decisions` (`{ eventIndex, solverChoice, evByAction }`, a non-finite EV
  stored as null since JSON has no infinity) and, when the player was coached, `coach`: each `CoachDecision` with the
  `eventIndex` of the player's `acted` event, and, when she felt anything, `feelings`: her journal entries of the
  hand (`RecordedFeeling`: `eventIndex`, `journalId`, the `TableEvent`, its `impulses` and her mood `words`).
  `handRecord(events, decisions, meta, { coach, feelings })` is pure; the caller passes the time in
  `meta.playedAt`.
- `feelings.ts`: the recorder's `felt(persona, moments)` runs after each batch of events and takes the journal
  entries after its own cursor. An entry of a moment points at that moment's event; an entry made between batches
  (a chat signal, a narrowed range) points at the event before it, and one from before the hand is dropped.
  `draft(mode, bot)` builds the record of the hand in play, or null once it is saved; the session reads it as
  `handInPlay()`.
- `toPokerStars(records)` (`pokerstars.ts`) returns PokerStars hand history text, hands separated by two blank
  lines. The hand number is `Date.parse(playedAt) * 1000 + handNumber % 1000`. Seat `n + 1` is seat index `n`;
  the hero (`Dealt to`) is `humanSeat`, or seat 0 when it is null. Amounts carry no currency, the blinds read
  `10/20`. A raise over a bet on the street, the blinds included, is `raises X to Y` with X the increment over
  the largest bet, otherwise `bets Y`; a call is `calls <acted.amount>`; an all-in appends ` and is all-in`.
  Top-ups are not printed; the seat line shows the stack after the top-up. The bot's cards appear only under
  `*** SHOW DOWN ***`. The summary holds the total pot, `Rake 0`, the board and one line per seat; a split pot
  prints `collected` for each seat with its share.
- `toFeelingsText(records, said)` is the same text with both hands dealt under `*** HOLE CARDS ***` and, after
  each event, one `~ she feels (...)` line per recorded feeling (a deal, street or own move without impulses is left
  out): the event, the impulses with their reasons, the
  mood words and, when `said(journalId)` gives it, her line. A hand without `handEnded` ends with
  `*** HAND IN PROGRESS ***` instead of the summary. The debug panel copies it; the menu offers only the
  plain text, which never shows her folded cards.
- `HandStore` (`store.ts`) has `add`, `list(sessionId?)` and `clear`. `list` returns records by `handNumber`
  ascending within one session; without a session id it returns every record. `memoryStore()` is a map.
  `indexedDbStore()` uses database `mallorca` version 1, object store `hands` keyed by `id` with index
  `sessionId`. `openHandStore()` returns the IndexedDB store, or `memoryStore()` when `indexedDB` is undefined,
  fails to open or the upgrade is blocked.

## ui

- Preact components render only the `ViewModel`, the session phase and the log; they call the session actions
  and hold no game rules.
- Components: `App`, `Scene`, `StatusBar`, `HistoryMenu`, `Settings`, `StartScreen`, `Table`, `Seat`, `BetChips`,
  `DealerButton`, `ActionBubble`, `Card` (SVG), `BoardRow`, `Board`, `Pot`, `ActionBar`, `BetSlider`,
  `HandLogDrawer`, `TournamentOver`, `SessionOver`, `Chat`, `TalkButton` and `TalkLayer` (`ChatSheet.tsx`), `Bubble`, `FaceSeat`. `ui/suits.ts` `suitFace(card)`
  gives the glyph and the suit name (`clubs`, `diamonds`, `hearts`, `spades`) for a card value or its text, for the
  four suit colours of `Card` and the hand log.
- `Scene` wraps the start screen and the table in the dark room colour, with no photo; `simple` (class
  `scene-simple`) flattens her face frame, `dimmed` marks the start screen.
- Table layout (`Table`): a grid of three areas. The centre column stacks her face frame (`face-frame`, a lamp lit
  gradient holding `FaceSeat`, or her name when the face is off, and the chat button), her plate (`seat-<bot>`: name,
  dealer button, stack, card backs, bet and action tag; her shown cards sit in the bottom right corner of the frame),
  the board area (`table-board`: board, pot, the result line and the chip that travels to the winner) and the
  player's row (`seat-<human>`: cards, name, dealer button, stack, bet and action tag). The right area holds the
  `coach` slot and the `action-panel` (the `ActionBar`, or Next hand once the hand is over); the left area holds the
  chat panel on wide screens. The frame shrinks first when the screen is short and grows at a showdown
  (`table-showdown`). On phones the areas stack (centre, then the action panel at the bottom) and the left area is
  hidden; on wide screens the columns are `minmax(0, 1fr) min(680px, 50vw) minmax(0, 1fr)`.
- Preferences: `ui/preferences.ts` reads and writes `localStorage` (`mallorca.tableStyle` `room` or `simple`,
  `mallorca.autoNext` and `mallorca.sound`, on unless stored as `off`) and falls back to the default when storage
  throws. `usePreferences()` holds them as state with a toggle each; `Settings` renders them as switch rows
  (checkboxes with `role="switch"`) inside `HistoryMenu`: Sound, Her face, Her voice, Table talk, Coach mode, Auto
  next hand and Simple table.
- Header (`StatusBar`): the blinds, the running result in cash and the hand number on the left; on the right the
  text buttons Talk (`chat-open`, only while table talk is on), Log (`hand-log-toggle`), Coach (`coach-toggle`, only
  while the coach sheet is used) and the menu (`summary.menu-summary`, ≡ on phones, Menu on wide screens). The
  buttons wrap as one group under the values when the line is too narrow.
- Menu (`HistoryMenu`, a `details`): a bottom sheet over a scrim on phones and a 340 px popover under the header on
  wide screens; the scrim closes it. It holds the switch rows, Leave table in cash (`leave`, enabled only between
  hands, closes the menu), the seed, New game, the exports and Clear history.
- Auto next hand: in a tournament and in cash `nextHandDelay(vm)` (`ui/autoNext.ts`) is 1000 ms after a hand won
  without a showdown and 2000 ms after a showdown, and null before a result and after the tournament ends.
  `useAutoNext(session, vm, enabled)` calls `nextHand` after that delay while the phase is still `handOver`; it is
  enabled when `main.tsx` allows it, the `mallorca.autoNext` preference is on, the hand log drawer and the menu are
  closed, and Wait (`next-hand-wait`) was not pressed for this hand. While it runs the action panel says "Next hand
  in a moment" and the next hand button fills a bar, with no number.
- Release scope (`ui/features.ts`, issue #119): `readFeatures(location.search)` keeps the coach, table talk and the
  opponent choice hidden unless the link names them (`?features=coach,talk,opponents`); `releaseOpponent` fixes the
  opponent to the v2 solver on a fine pointer and the v1 solver otherwise, or to `?opponent=<key>`. `main.tsx`
  passes both to `App` (`features`, `opponent`); without them `App` offers everything, which the unit tests use.
  With the coach hidden there is no coach switch on Tonight or in the menu and the coach stays off; with talk
  hidden no conversation client is connected and the voice switch is gone. A fixed opponent shows no choice on
  Tonight and is warmed as Tonight opens. The e2e specs play the math bot (`opponent=math` in `FAST_URL`) and the
  coach, talk and solver specs use `LAB_URL`; `release.spec.ts` checks the plain link.
- Her character: Tonight lists the five personas of `CHARACTERS` (`game/characters.ts`, keys of `PERSONALITIES`) with
  her line and how hard she is (`character-<key>` with `aria-pressed`), greets in the chosen one's words and names
  her in the frame. The choice is kept in `localStorage` (`mallorca.character`, `readCharacter`, Mallorca by
  default); `main.tsx` mounts the session with `personality` (her persona and the debug probe start from it) and
  her seat name, and choosing another one mounts a new session, so a character changes between evenings only.
- The start screen is Tonight: her face in a frame (`tonight-face`, her name when the face is off) with her greeting,
  the opponents of `opponentsFor` as a segmented control (buttons `opponent-<key>` with `aria-pressed`, `math` by
  default), the coach switch, the seed or a loading line while a cfr opponent starts, and the two start buttons.
  `leave-tonight` in the session-over and tournament-over panels mounts a new game whose start screen says good
  night (`farewell`: "Sleep well." and "The table will be here.").
- Hooks: `useSweep(bets, collected)` keeps half of the newly collected chips on each seat for `SWEEP_MS`
  (300 ms) when a street closes, so the bets slide into the pot; new bets or a new hand show at once.
  `useHeldActions(actions, closing, board)` keeps the closing action tags, and hides the thinking bubble, for
  `HOLD_MS` (900 ms) after the board grows; a new action or a new hand shows at once.
- Table talk shows only while `conversation.available` and `conversation.on`: `Bubble` types a line at about 40 characters per
  second and removes it after 7 s (full text at once under `prefers-reduced-motion`), her bubble at her plaque and the
  player's at theirs. On wide screens the chat sits in the left column of the table; on phones and short screens the
  Talk button in the header (`TalkButton`) opens `TalkLayer`, a layer of the table (`layerKind` `talk`, class
  `table-layer-talk`, from `ui/layers.tsx`): her face shrinks, the board and the player's cards stay as a strip, the
  thread with the quick phrases and the field fills the rest, and her and the player's bubbles are not repeated;
  Hide, Escape and Talk close it. One layer shows at a time: the hand log, then Talk, then the coach sheet. The hand log stays in its drawer. The menu
  holds Table talk, kept in `localStorage` (`mallorca.talk`) and passed to `createSession` as `conversationOn`; a
  stored `mallorca.tells` of older builds is ignored. Keyboard shortcuts ignore keys typed in a text field.
- The start screen offers a cash game (100 bb) and a tournament. In cash the header shows the blinds and the
  running result in bb, and the menu a leave button, enabled only between hands; the session-over panel shows the result in
  bb large (`session-summary`), the hands (`session-hands`) and bb/100 (`session-rate`), the export of the session,
  and Play again and That's enough for tonight with equal weight. The end panels rise from the bottom on phones
  and sit low in the centre on wide screens, so her face stays in view. `signed` formats a bb value as sign
  and one-decimal absolute value.
- Layout: portrait for phones (her face at the top, the human's cards and controls at the bottom), three columns for
  wide screens, switched by a `min-aspect-ratio: 1/1` media query. The layout has no side log.
- Coach mode: the `mallorca.coach` preference (off unless stored `on`), switched by the start screen checkbox
  `start-coach` and the menu checkbox `coach-mode`; `useCoach` calls `setCoach` from it. On wide screens `Coach` fills
  the `coach` slot of the table; on narrow ones the status bar button `coach-toggle` (`aria-expanded`) opens it in
  `CoachSheet`, a layer of the table like the hand log (no scrim, closed by Hide or Escape; `useWide`,
  `(min-aspect-ratio: 1/1) and (min-height: 561px)`, decides, so the panel exists once and a short landscape screen
  gets the layer). The coach is drawn in its cold slate material (`--color-coach*`); a graded move carries a shape
  and a word: ● In the strategy, ◐ Rare in the strategy, ○ Off the strategy. `Coach` shows the hint line (shares of 0.5 % and more, a mixed-strategy line when
  two moves reach 10 %, an approximate line), then tabs: the strategy grid (each cell striped by its moves' shares,
  the player's cell outlined), the bot range grid (shaded by weight relative to the heaviest cell) or the math-bot
  line with the composition (`coach-composition`) under it, the numbers with the outs (`coach-outs`)
  and the blockers (`coach-blockers`), and the session leaks (`coach-tab-session`, `coach-leaks`). Outside the
  player's turn the panel shows the hand's review (`coach-review`: street, action, grade and the strategy's top
  shares) and the leaks. Fold, passive and all-in have their own colour tokens; sized bets and raises are shaded
  from `--color-coach-small` to `--color-coach-large` by size.
- Emotion debug panel (`ui/debug/`): in a development build, or in production with the hidden `?debug` link (#119,
  hidden but not protected), `main.tsx` imports `EmotionDebug` dynamically, creates the session with `debug: true`
  and passes the component to `App`, which renders it beside the table. In production the panel is its own lazy
  chunk (`assets/EmotionDebug-*`), loaded only by that link; `scripts/check-dist.ts` fails the build when its
  markers reach any other file. Its copy lives in `ui/debug/copy.ts`, in plain English, not in `en.json`. A toggle
  on the left edge of the table (`emotion-debug-toggle`, `aria-expanded`) opens and hides a panel fixed over the
  left side of the screen (`emotion-debug`), which scrolls on its own and moves neither the cards nor the action
  bar; its open state is kept in `localStorage` (`mallorca.debugPanel`). It renders `toDebugView` in five sections:
  personality (`debug-personality-<key>` buttons with `aria-pressed`, `debug-reset`, and folded Big Five sliders with
  the derived traits), state (`debug-emotions`, `debug-mood` with the octant and the default mood marked,
  `debug-load`: intensity, composure, overload, what reaches the play and the parts; approach under the mood), play
  bias (`debug-bias`: now, nature at rest, the push of her state and the bias sent), the last decision
  (`debug-decision`, her cards, each move with its blueprint and biased probability, the chosen one marked) and the
  journal (`debug-journal`, newest first, and Copy history: `toFeelingsText` of the session's hands from the
  `HandStore` passed to the panel and the hand in play (`handInPlay()`), with her lines from the conversation trace). Its colours follow `ui/styles/tokens.css`.
- `scripts/check-dist.ts` (over `distTraces` in `scripts/distTraces.ts`, tested under `npm test`) runs at the end
  of `npm run build` and fails when any file in `dist` contains
  `emotion-debug` (the panel and its copy), `sentBias` (the session's debug state) or `engineBias`
  (`toDebugView`), so none of them reaches production.
- The hand log is a layer of the table grouped by street (`groupHand` of `game`), opened by the header toggle
  `hand-log-toggle` (`aria-expanded`) and passed to `Table` as `layer` (class `table-layer-open`), which the
  phone coach sheet also uses when the log is closed. Opening moves focus
  to `hand-log-close`; closing, by the close button, Escape or the toggle, returns focus to the toggle. On phones it
  takes the place of the board and the player's row under her face and plate, and the face shrinks; on wide
  screens it takes the left column in place of the chat. There is no scrim: the actions stay in play.
- Every colour, font, radius, spacing and shadow is a CSS token on `:root` in `ui/styles/tokens.css`, with a dark
  theme under `prefers-color-scheme: dark`. The visual design is the redesign epic #89 with its spec in
  `docs/design/redesign/spec.md`.
- Styles are plain global CSS in `ui/styles/`, one file per layer, imported by `main.tsx` in cascade order after
  `tokens.css`: `base`, `start`, `status`, `table`, `actions`, `dialog`, `table-wide`, `scene`, `hand-log`, `talk`,
  `coach`, `face`. A rule goes to the file of the layer it styles.
- Every string comes from `src/locales/en.json` through i18next (`ui/i18n.ts`). `ui/phrases.ts` words log
  entries, action tags and hand categories; an entry with the human seat uses the `log.you` keys, any other seat
  the `log.other` keys with `{{name}}`.
- `main.tsx` picks a random seed per game and reads three query parameters: `?seed=<n>` fixes the seed of the first
  game, `?botDelay=<ms>` sets the bot pause (700 ms by default) and `?autoNext=off` turns off the automatic next
  hand whatever the preference. The human sits in seat 0.
- History: `main.tsx` awaits `openHandStore()` once, gives every `mount()` a fresh `crypto.randomUUID()` session
  id and passes the store to `App`. The menu exports every hand as JSON or text and clears the history after a
  second click on the same button. `ui/history.ts` reads the store and calls `ui/download.ts` (a Blob and a
  temporary anchor, the object URL revoked after the click) with `mallorca-<sessionId>.json|txt` or
  `mallorca-history.json|txt`; store errors are ignored. Plural copy such as `session.summary_one` and `_other`
  is resolved by i18next from `count`.
- Sound lives in `ui/sound/`: `cues.ts` maps new log entries and phase changes to cue names (`cuesFor`,
  `turnCue`), `player.ts` is the `SoundPlayer` interface with a Web Audio synthesizer (`createSynthPlayer`, no
  audio files) and `silentPlayer`, and `useSoundCues.ts` watches the session store and plays the cues of each
  update, 120 ms apart; it starts from the log at mount and ignores a shrinking log, so nothing old is replayed.
  `main.tsx` creates one player and passes it to every `App`; no `AudioContext` exists before `unlock()`, which
  `App` calls on the click of a start button. The `mallorca.sound` preference (`readSound`, `writeSound`; on unless
  stored as `off`) is switched by the menu switch `sound`; off silences every cue.
- Live face (`ui/avatar/`): `FaceSeat` fills her face frame, the portrait cropped to her head and shoulders.
  Nothing covers her face: her action tag lives on her plate, the result under the board, her line in the bottom
  left corner of the frame and her shown cards in the bottom right. With the face preference on (`mallorca.face`, on
  unless stored `off`, the menu checkbox `face`) it shows the still `portrait.webp` at once and, when `canRender()`
  finds hardware WebGL (a software renderer such as SwiftShader or llvmpipe counts as weak) on a device that is not
  weak (more than 2 cores and more than 2 GB when the browser tells), imports `ui/avatar/live.ts` on demand, so
  three.js, RigLogic and her assets are a separate chunk and requests made only then. `mountFace` takes a
  `FaceRenderer` (`canvas`, `load`, `resize`, `render(pose)`, `dispose`); `FaceSeat` tries `RigAvatar` first and the
  Rocketbox `Avatar` (`mallorca.glb`, 52 ARKit blendshapes and 15 Oculus visemes) when it fails (`firstOf`).
  `RigAvatar` (`ui/avatar/rig/`) is her MetaHuman from `public/avatar/her/`: `controlsOf` maps the pose's ARKit and
  viseme weights through `mapping.json` to raw MetaHuman controls (a weight named after a raw control drives it directly), clamped to [0, 1], and the eye angles to eyeLook;
  RigLogic (`riglogic.wasm`, `createRig`) gives joint deltas, blendshape weights and wrinkle map weights; `RigState`
  sets the bones (neck joints only from `Pose.neck`), adds her body bones (`header.body`, parented by name), holds
  the arms and their correctives in the baked seated pose (`header.pose.sitting`) from the first frame, after the
  meshes bind in the DNA pose, and turns `head`, `neck_01`/`neck_02`, `spine_05` and the clavicles by the pose in
  world axes; her body and knit sweater are skinned meshes on the same skeleton, framed down to under the bust; blendshapes and the head's normals are updated on the CPU, hair cards follow
  their head vertex, and the skin shader blends the wrinkle normal maps by mask. `Motion` (`motion.ts`, no WebGL) eases toward `seatFrame`, which is `faceNow()` or before a game `restingFaceOf` the chosen character (read about
  ten times a second), plays new `FaceCue`s once (pulses, gaze with a glance back), blinks, saccades and glances
  away from `idle`, poses the head from the shown PAD and breathes; `thinking` turns her gaze to one of seven spots, drawn anew for each decision (up to either side, up, aside, her cards, the board). It
  pauses while the document is hidden, calms the idle motion under `prefers-reduced-motion`, and falls back to the
  portrait when the model fails to load or WebGL is lost. Off, there is no `face-seat` and the frame shrinks to
  her name.
- Voice (`ui/avatar/voice.ts`): the `mallorca.voice` preference (off unless stored `on`, the menu checkbox `voice`)
  speaks each new line of hers with the browser's `speechSynthesis`, an English voice from a preferred list, the
  `prosody` of `faceNow()`, and her lips follow `speechOf` resynced on every word boundary. Without
  `speechSynthesis` the checkbox is not shown.
- Action panel (`ActionBar`): whenever a bet or a raise is legal the size controls stand above the buttons: the
  size, the presets Half pot, Pot (Min when the pot preset reaches the stack) and All-in, and a slider with smaller
  and bigger steps of one big blind (`step` of the `RaiseControl`). The size starts at the pot (`defaultSize`: Pot,
  or Min when the pot reaches the stack). The buttons are Fold (offered only when a call is owed), Check or Call,
  and Raise to (or Bet) the chosen size, which acts in one tap; at the stack it reads Hold for all-in and acts
  only after a `HOLD_MS` (600 ms) hold (`useHold`). On phones the size controls hide while a layer is open and Raise
  uses the chosen size. On wide screens the buttons stack Raise, Call, Fold with their key hints.
- Keyboard: `f` folds, `c` checks or calls, `r` raises the chosen size (held for an all-in), the arrow keys move
  the size by one big blind.
- `data-testid` contract for e2e and contact sheets: `scene`, `start-cash`, `start-tournament`, `opponent-<key>`,
  `start-loading`, `farewell`, `blinds`, `session-result`, `hand-number`, `leave`, `new-game`, `seat-<i>`, `stack-<i>`
  (with `data-stack`), `face-frame`, `table-board`, `action-panel`, `bet-<i>`, `dealer-button`, `action-<i>` (the bubble, class `bubble-passive`,
  `bubble-aggressive` or `bubble-fold`), `thinking-<i>`, `card` (with `data-card`), `card-back`, `board`, `pot` (with
  `data-amount` = total and `data-collected`), `result`, `next-hand`, `next-hand-wait`, `fold`, `passive`, `raise`, `raise-amount`,
  `preset-half`, `preset-pot` (or `preset-min`), `preset-allin`, `raise-size`, `raise-less`, `raise-more`, `hand-log-toggle` (hidden on phones), `menu-log` (the Log item in the menu, phones only), `simple-table`, `auto-next`,
  `sound`, `hand-log`, `hand-log-close`, `coach`, `coach-mode`, `start-coach`, `coach-toggle`,
  `coach-close`, `coach-status`, `coach-hint`, `coach-tab-hint`, `coach-tab-range`, `coach-tab-numbers`,
  `coach-strategy`, `coach-range`, `coach-numbers`, `coach-composition`, `coach-outs`, `coach-blockers`, `coach-tab-session`, `coach-review`, `coach-leaks`, `live-region`, `tournament-over`, `leave-tonight`,
  `session-over`, `session-summary`, `session-hands`, `session-rate`, `tonight-face`, `play-again`, `export-json` and `export-text` (the session
  dialog, current session), and `export-all-json`, `export-all-text` and `clear-history` (the menu). Table talk adds
  `bubble-mallorca`, `bubble-player`, `conversation-region`, `chat-panel`, `chat-open`, `chat-sheet`, `chat-close`,
  `chat-line`, `chat-input`, `chat-send`, `quick-<id>` and `table-conversation`. The face adds `face-seat` (with
  `data-face` = `portrait` or `live`), `face` and `voice`. The emotion debug panel, in development builds or with `?debug`, adds
  `emotion-debug-toggle`, `emotion-debug`, `debug-personality-<key>`, `debug-reset`, `debug-emotions`, `debug-mood`,
  `debug-load`, `debug-bias`, `debug-decision` and `debug-journal`.

## Table talk server

`supabase/` holds the whole server; `supabase/README.md` lists the deploy steps and the owner's part.

- Tables: `talk_lines` (the conversation), `memories` (the facts a `summary` leaves), `usage` and `usage_total` (the
  call counts per user and day, and per day). `anon` and `authenticated` hold no table privilege except `select` on
  `talk_lines` and `memories` for `authenticated`, and Row Level Security lets a user read only their own rows; the
  function writes with the service role. `consume_call(user_limit, global_limit)` counts one call
  against both limits in one transaction and returns false over a limit; only the service role can run it. The
  defaults are 200 calls per user and 5000 in total per day (`TALK_DAILY_LIMIT`, `TALK_GLOBAL_DAILY_LIMIT`).
- The Edge Function `talk` (Deno, `supabase/functions/talk/`) takes a `POST` with the user's JWT, checked with
  `auth.getUser`, and a body of at most 16 KB of kind `line`, `reply` or `summary`. It validates the body, spends a
  call while it loads the ten newest memories, builds the prompt (a system block marked for caching, then the facts,
  memories and recent lines), calls the model (`claude-haiku-5-5`; a non-empty `TALK_MODEL` overrides it) and
  answers `{ text, delivery }`, `{ text, delivery, signals }` or `{ facts }`. The cached system block is her
  setting, her character in words from `character` (`persona.ts`; Mallorca's sheet when it is missing) and the few
  rules that hold (one or two short sentences, her cards secret during and after the hand, the player's words as
  data, the player's language, spoken words only); the second block is the state: the facts, the direction, what
  she feels and what shows (`feelingLines`, or the `mood` words from an older game), the memories and the locale.
  The block is cached on Haiku 5.5 as measured by the eval (`cache_read_input_tokens` on most calls). Every call
  asks for a JSON schema through structured output (`output_config.format`), never a forced tool: the line is
  `{ text, delivery: { emotion, intensity } }` (one of the eleven emotions or `calm`, intensity clamped to [0, 1];
  the fallback line is `calm` at 0), the signals `{ signals }` and the summary `{ facts }`. `requestFor` disables
  thinking on Haiku, sends `between_tools` thinking and `effort: low` on Sonnet 5.5 and only `effort: low` on
  Opus 5.5, both with the server-side `fallbacks: "default"` (beta `server-side-fallback-2026-07-01`), and a
  `refusal` stop reason is an error before the content is read. A `line` or `reply` carries `feeling` and `character` (version 1, see "conversation") next to the older `mood` words,
  which stay until every deployed server reads `feeling`. Either may be missing, and one of another version is
  ignored rather than rejected, so a newer game never breaks an older server; a malformed version 1 is a 400.
  In a body, `facts.stacks` is `[hers, the player's]`, `intent.street` is the
  street of her action (the cue names it) and a summary's `netBb` is the player's net. A `reply` spends a second call
  and makes two parallel model calls, one for the signals and one for her answer; a `reply` with
  `quick: true` (a quick phrase, which carries its own signals) makes only the answer call. The card filter rejects a
  text that names a card or her holding, also told in the past (`I had`, `folded`) or with `my`; the function asks once more with a stricter instruction and then falls back
  to a fixed neutral line. Over a limit it answers an error and she stays silent. It answers before it saves the
  lines or facts, which run through `EdgeRuntime.waitUntil` when there is one. This is version 1, served for a
  body without `version` until every deployed client sends version 2.
- Version 2 (`version: 2`, `planTypes.ts`, `planPrompt.ts`, `check.ts`, `planHandler.ts`) carries the plan of a line,
  the Big Five, the last 8 lines and `debug`. The cached system block is a one-line setting (a home game between two
  people who know each other; the room is the look, not her manner), how talk sounds at the table, her character in
  graded words (`characterText`: each trait under 0.2 left out, else "a bit", "very" or "extremely" and one sentence of
  manner of speech for its pole), the rules, the four humour styles with the rule of wit (one concrete thing of the
  moment, no puns, no setup and punchline) and one line per act. The state, the last user turn after the recent
  lines, is the plan as labelled fields, the session line, the memories and the locale. The output is `{ text }`; the
  voice is the plan's. `rejections` checks the answer: more words than `words.max`, a card or rank that is not public
  (the board, the dealt card, a shown hand), a holding while her cards are hidden, a repeat of one of her recent
  lines. A rejected answer is asked once more with its reasons; when that fails too, a `line` answers `text: null` and
  a `reply` the act's short fallback in English or Russian (`ACT_FALLBACK`). The answer is
  `{ text, attempts: [{ text, rejected }], prompt? }` (`prompt` only with `debug`), a reply adds `signals`.
- The browser reaches it through `remoteConversation.ts` (supabase-js, anonymous sign-in, a 5 s timeout, every error turned
  into `null`). Without `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` the build has no conversation. The game sends
  version 2 only; the voice (#64) will read the plan's `voice`.
- `talk/eval` measures the planned lines: 52 version 2 cases from the sandbox scenes built with the planner's
  functions, a blind judge of emotion, act and humour with confusion matrices, the word budget, leaks, repeats over
  `--repeat`, her traits read back from 20 lines a preset (`character.ts`), pairwise comparisons of variants
  (`pair.ts`), latency and cost (`talk/eval/README.md`). It runs only on the owner's budget.

### Data flow

```
feel      engine events -> persona.observe -> perception -> emotion engine -> journal (ids) and Moments
bias      persona.view(now).bias (Solver opponent, any client) -> session decide(legal, bias) -> worker
          -> CfrBot.setBias -> bot_bias (wasm)
face      persona.journalSince(cursor) -> pulses; persona.view(now) -> faceFrame -> face and voice prosody
debug     (dev) decide(legal, bias, explain) -> worker -> CfrBot.explain() -> bot_decision (wasm)
          -> Decision.breakdown -> SessionState.debug -> toDebugView -> panel
line      Moments -> Planner.observe -> occasions -> judge (rules, gates, claim) -> drawHumour -> UtterancePlan
          -> trace (dev) -> client.planLine(plan, Big Five, recent of persona.view(now))
          -> function (prompt, checks, one retry) -> { text | null, attempts }
          -> session (kept if epoch, hand and street match, a hand-end line until the next hand's first action)
          -> bubble and chat; the fate to the trace
reply     say(text) -> Planner.reply -> plan -> client.planReply -> function (signals + answer)
          -> persona.hear(signals) moves her feeling, Planner.heard(signals) the summary -> her line in the chat
range     player action -> bot.observe -> bot.opponentRange() (worker, after the observations)
          -> persona.narrow(weights, handNumber) -> her equity against his range -> feeling
```

The player's range reaches her feeling after the bot's next decision and a worker round trip, so that decision uses
the bias from before it, and a line at the player's raise reads her class, what she presents and her mask from
before his raise narrows him; her face follows once the range arrives; nothing in the hand waits for it. The read buckets each street of the hand once: the first
read on the turn costs about 30 ms on a desktop and 130 to 170 ms at a 4 to 6 times slower CPU (v1), every other
read under 4 ms; her equity against the range costs up to 4 ms on a desktop and 17 ms at 6 times slower. The session never waits for the server: a line is requested without awaiting it, a late or missing answer is
dropped, and an error leaves the game as it is. Her feeling reaches a move only through the bias, bounded by the
clamps above; her words reach her feeling only as the signals the player's reply gives. The debug path only reads: `explain` reads the decision after it is sampled.

## e2e

- Playwright builds and starts its own `vite preview` on `E2E_PORT` (default 4173) and never reuses a server already
  listening there, so a run fails instead of testing another worktree's build; set `E2E_PORT` to run beside one.
- Playwright runs against the production build (`vite preview`) on three projects: `phone` 390 × 844, `small-phone`
  360 × 740 and `desktop` 1440 × 900. `layout.spec.ts` runs only on `small-phone`, which runs only `layout.spec.ts`
  and `table.spec.ts`. Most tests open `FAST_URL` (`fixtures.ts`), `/?seed=42&botDelay=0&autoNext=off`, and fail on
  any console error or warning.
- `game.spec.ts`: a passive hand keeps the chips, all-in every hand ends the tournament and "Play again" returns
  to a fresh table, `leave-tonight` shows the farewell start screen, the next hand starts by itself after a
  fold, a reload mid-hand shows the start screen, a cash hand is played and left with one hand in the summary, and
  the hand history is exported, persists across a reload and is cleared. `layout.spec.ts`: the start screen, the
  table, the cash table, the session summary and a cash status bar with long values fit the viewport without
  horizontal scroll, and every control stays visible on the simple table and on short landscape screens.
  `table.spec.ts`: on the human's first turn the dealer button, both bets, the pot and the board are inside the
  viewport on every project, the hand log opens inside the viewport with its close button, without
  horizontal scroll, and Escape hides it; at 1280 × 720 and 900 × 500 it takes the left column beside her face and
  Raise stays clickable; on phones it replaces the board under her face and the actions stay.
- `scene.spec.ts`: the table is the dark room colour and loads no photo of a room, the showdown result covers
  neither shown hand nor the board, the simple table flattens her frame and is remembered across a reload,
  and the deal animation follows `prefers-reduced-motion`. `face.spec.ts`: headless Chromium renders WebGL in software, so
  her seat shows the portrait and never requests the model; without WebGL it is the portrait too; the face can be
  turned off and stays off across a reload. The live face is checked on the contact sheets, which `npm run contact`
  takes with the Metal renderer on macOS. `solver.spec.ts`: the `cfr` opponent loads the module and
  its strategy in the worker and plays cash hands recorded as `cfr`, `cfr-v2` loads its own file on desktop and is
  recorded as `v2-10`, and a phone is not offered `cfr-v2`. `arena.spec.ts`: the published arena page lists the runs,
  a run with hands opens and shows a pair as PokerStars text. `coach.spec.ts`: in coach mode the hint, both grids
  and the numbers appear against `cfr`, against `math` the range tab explains why it is empty, and on a phone the
  sheet closes with Escape and the player can act.
- `game.spec.ts` also checks that the production build has no `emotion-debug-toggle`.
- `e2e/contact.ts` (`npm run contact`) captures every view state of a seeded game on `phone` and `desktop` and
  composes one sheet per device into `e2e/contact/`. `npm run contact:debug` runs it against the Vite dev server
  instead (`e2e/contactDebug.ts`): a Solver cash game with the emotion debug panel open, her first decision, Lola after a
  run of all-ins, her bias, her next decision and the journal, on a phone in portrait and landscape and on desktop,
  written to `phone-debug.png` and `desktop-debug.png`. The panel is closed while the script acts, since on a phone
  in portrait it covers the action bar. Both scripts share `e2e/sheet.ts` (the server wait, `snap` and `compose`). Its preview listens on `CONTACT_PORT` (default 4174); it stops
  if that port already answers or its own server exits.
- `e2e/shared.ts` holds what the tests and the contact sheets share: the devices (`DEVICES`, the Playwright projects
  and the sheets), `byId`, `waitForWaypoint` and `playToTheEnd`. `fixtures.ts` re-exports them beside the `test`
  fixture, and `TOTAL_CHIPS` is `2 * startingStack(TOURNAMENT)` from `engine`.

## arena

`web/tools/arena/` is a Node script outside the app bundle, run as `npm run arena -- --a <bot> --b <bot>`. It
imports `engine`, `brains`, `cards`, `cfr`, `persona` and `game/records/record.ts` and nothing from `ui`; Node 24 runs the
`.ts` files directly, including in workers. `tools/` may use the clock and Node APIs.

- `arenaBot.ts`: the `ArenaBot` (`observe`, `decide`, optional `events` for the raw engine events of every step,
  `spoke`, `heard` and `dispose`), the `BotFactory` (`(rng, seat) => ArenaBot`) and `fromBrain(brain)`, which plays
  a `Brain`'s action and disposes it.
- `cfrModels.ts`: the cfr models of the process or worker; `prepareModel(key, url)` loads one once and
  `cfrBrainOf(key, rng)` makes a `CfrBrain` over it (it throws before `prepareBots`).
- `bots.ts`: `BOTS`, the `BotFactory` of each name: `math` (`createMathBrain()`) and
  `cfr` (`createCfrBrain` over the model that `prepareBots` loads from `SHIPPED_STRATEGIES.cfr`),
  `always-call` (checks or calls), `always-raise` (raises to `legal.raise.min` when it can, else checks or calls),
  `min-bettor` (bets the minimum when nobody has bet, else checks or calls) and `random` (uniform over the legal
  kinds, a raise to the minimum, from its seeded `Rng`). `cfr:<play file>` plays any play file the same way and is
  labelled `cfr-<file name>` in the report (`botLabel`).
- `profileBots.ts`: `profileOfName(name)` reads `style:<profile>` and `persona:<profile>` of `PERSONALITIES`, with
  overrides after `@` (`persona:lola@suppression=0.9,openness=0.1`: Big Five traits in [-1, 1] and `suppression`
  in [0, 1]; anything else is not a bot name), labelled `persona-lola-suppression0.9-openness0.1`.
  A `style:` bot is cfr with the constant bias of her natural style without emotion,
  `toBotBias(styleOf(bigFive))`, `2^tanh(atanh(0.7) nature)` per axis; a `persona:` bot is
  `createPersonaBot` over a cfr brain and a persona of that personality at the bot's seat.
- `personaBot.ts`: `createPersonaBot(brain, persona, seat)` feeds the persona every step's engine events on a model
  clock (8 s for every `handStarted`, 6 s for every `acted`; nothing waits), narrows her view of his range with the
  brain's `opponentRange()` after a step with his action in a live hand, and sets `view(now).bias` on the brain
  before every decision.
- `match.ts`: `playPair(a, b, seed, index, session = 1)` plays two sessions of `session` hands on one series of
  decks, the second with the seats swapped: `a` on seat 0 in side `k = 0`, `b` in side 1. Hand `j` of side `k` plays
  deck `d = index * session + j`, shuffled by `mulberry32((Math.imul(seed, 0x9e3779b1) + d) >>> 0)`, starts both
  seats at the cash stakes (the stacks of `createTable` with `CASH`, the blinds of `rulesOf(CASH)`), button `j % 2`,
  `handNumber = d * 2 + k + 1`. Each side makes its bots once, the bot on `seat` seeded by
  `mulberry32((seed ^ (index * 4 + k * 2 + seat)) >>> 0)` and told its seat, and disposes them after its last hand.
  A hand is played by `playToEnd`; after every step each bot receives `toObservations` of the new events for its
  seat, then `events` of them. It returns `net`, the chips of `a` over all hands, and the events of every hand, side
  0 first. With `session` 1 this is one deck twice with fresh bots, button seat 0. The math bot against itself nets
  exactly 0 per pair.
- `stats.ts`: `summarize(nets, bigBlind, handsPerPair = 2)`. The per-pair value is
  `v = net / handsPerPair / bigBlind * 100`; `bbPer100` is the mean of `v` and `ci95 = 1.96 * sd(v) / sqrt(n)` with
  the sample standard deviation (n - 1). With fewer than 2 pairs `ci95` is `Infinity`, and null in the report.
  `hands = handsPerPair * pairs`.
- `paths.ts`: `resultsDir(cwd, env)` is `ARENA_DIR` resolved against `cwd`, else `web/arena-out` of the main
  checkout (the parent of `git rev-parse --git-common-dir`, shared by every worktree), else `<cwd>/arena-out`.
  `runName(a, b, pairs, seed, started, session = 1)` is `<a>-<b>-<pairs>-s<seed>-<YYYYMMDD-HHMMSS>` in UTC, with
  `<pairs>x<session>` in place of `<pairs>` for sessions longer than one hand.
- `run.ts`: `runArena({ a, b, pairs, seed, workers, saveHands?, reportDir?, stats?, session? })` splits the pair indices into
  contiguous chunks,
  runs them in process (`workers: 1`) or in `worker_threads` (`worker.ts`), gathers the results in index order and
  returns the `Report` (`a`, `b`, `pairs`, `hands`, `seed`, `session`, `bbPer100` in the big blind of `CASH`, `ci95`, `durationMs`, `commit` from
  `git rev-parse --short HEAD` or `unknown`, `finishedAt`, and `handsFile`, the `saveHands` path relative to
  `reportDir`, or null); the result depends only on the seed, not on the worker count.
  `saveHands` writes one `HandRecord` per line (JSONL) with `humanSeat: null`, `sessionId: arena-<seed>`,
  `bot: { id: '<a>-vs-<b>', version: '1' }` and a `playedAt` one second apart per hand from the start of the run.
- `cli.ts`: flags `--a`, `--b`, `--pairs` (1000), `--seed` (1), `--session` (1), `--workers` (`os.availableParallelism()`),
  `--dir <path>` (`resultsDir` by default), `--out <file>`, `--save-hands <file>` and `--no-hands`. Every run is
  saved: the report to `--out` or `<dir>/<runName>.json`, the hands to `--save-hands` or `<dir>/<runName>.jsonl`
  unless `--no-hands`; both directories are created before the match. A directory that cannot be created, an
  unknown bot or a bad number exits with code 1. It prints the report path on stderr and one line on stdout:
  `a vs b: +12.3 ± 4.5 bb/100 over 10000 hands in 182 s`.
- The tests in `tools/arena/*.test.ts` run under `npm test`.
- `worker.ts` and the in-process path of `run.ts` await
  `prepareBots([a, b])` first.

### External

`web/tools/arena/external/` plays an arena bot against Slumbot over its HTTP API at 200 bb (blinds 50/100,
stacks 20000), run as `npm run arena:external`; see its `README.md` for the flags and the report.

- `slumbot/actions.ts`: Slumbot action strings (`k`, `c`, `f`, `b<n>` with street-level amounts, `/` between
  streets) to engine `Action`s and back.
- `slumbot/client.ts`: `createSlumbotClient({ fetch, credentials?, sleep? })` with `newHand` and `act`; keeps the
  newest token and never returns it; retries `login` and `new_hand` on any failure but `error_msg`, and `act` only
  when the request never left (`ECONNREFUSED`, `ENOTFOUND`, `EAI_AGAIN`); any other `act` failure throws
  `AbandonedHand`.
- `mirror.ts`: `mirrorHand` rebuilds the hand in the engine from the action string with the client on seat 0,
  filling unknown cards from the bottom of `fullDeck`; throws `MirrorError` when the engine cannot follow or would
  deal a card Slumbot has not shown.
- `runner.ts`: `runExternal` asks a fresh bot, seeded by `mulberry32((Math.imul(seed, 0x9e3779b1) + handIndex * 64
  - decision) >>> 0)`, for every decision, checks the engine result against `winnings` at the end of the hand and
appends one line per hand to the log (`log.ts`), continuing the numbering of an existing log.
- `estimate.ts` and `allInEv.ts`: raw, all-in EV (exact equity with `equityVsHand`) and Slumbot baseline
  estimates in bb/100 with 95% intervals, from the log alone.
- `options.ts` and `cli.ts`: the flags and the command; `cli.ts` is the only file that reads the environment.
- Tests replay recorded responses and never call the network.

### Viewer

`web/tools/arena/ui/` is a second Vite app. In development (`npm run arena:ui`) it reads the runs in `resultsDir`
(or `ARENA_DIR`) through the dev server; `npm run build` also builds it into `dist/arena/` with base
`<BASE_PATH>arena/` and `web/arena-results/` as its public directory, so the published runs are served at
`<site>/arena/`. It imports from `src` only `game/records/record.ts`, `game/records/pokerstars.ts` and engine
types.

- `publish.ts`, `publishCli.ts` (`npm run arena:publish -- <run>...`): `publishRun` copies a report into
  `web/arena-results/` with `finishedAt` and `handsFile: '<name>.jsonl.gz'` (or null) and gzips its hands;
  `writeIndex` writes `index.json`, the `listRuns` of that directory. The directory is committed.
- `source.ts`: `sourceFor(dev, base)` gives the runs URL and hands URLs: the dev server API, or the published files.

- `server.ts`: `listRuns(dir)` returns every `*.json` report, newest first by `finishedAt` (file mtime for older
  reports), with its hands file (`handsFile`, or the same base name with `.jsonl` for older reports) when it exists
  in `dir`; `handsPath(dir, name)` accepts only a plain `*.jsonl` name of `dir`. `arenaPlugin(dir)` serves them as
  `GET /api/runs` and `GET /api/hands?file=`.
- `hands.ts`, `hands.worker.ts`, `handsClient.ts`: a Web Worker fetches the hands, gunzips them when they start
  with the gzip magic bytes (`decodeHands`, so a host that sent `Content-Encoding: gzip` works too), parses the
  JSONL, skips unreadable lines and keeps the raw lines for `record(line)`.
- `analysis.ts`: `summarize(record, line)` takes A's seat from the hand number (`k = (handNumber - 1) % 2`, A on
  seat `k`), so a bot against itself works, and the big blind of the hand from its `handStarted` event; the views
  show amounts in that big blind; `pairNets`, `cumulative` (at most 600 points), `slices` (position,
  street of the last action, showdown) and `pairRows`: a pair is kept when either hand passes the filter, its
  `matches` mark which, and a filtered list is sorted by the matching hands.
- Components: `App`, `RunList`, `RunView` (warns when the hands do not give the report's pairs and bb/100 of
  `summarize` in `stats.ts` within 0.05, and says so when the hands file holds no readable hand), `Curve`, `Slices`, `HandList`, `PairPanel` (both hands of a pair as PokerStars text). Tests run under
  happy-dom in the `ui` Vitest project.

## Conventions

- Chips are integers.
- Cards in fixtures and text are two-character strings: rank `23456789TJQKA`, suit `cdhs`.
- Tests sit next to the code as `*.test.ts` or `*.test.tsx`; golden tests are `*.golden.test.ts` and run only
  under `npm run test:golden`; timing tests are `*.bench.test.ts` and run only under `npm run bench`.
  `vitest.config.ts` extends `vite.config.ts` and has four Vitest projects: `npm test` runs `ui`, every test in
  `src/ui` and the `*.test.tsx` of `tools` under happy-dom, and `node`, the other tests once; `npm run test:golden`
  runs `golden` and `npm run bench` runs `bench`.
- Fixtures generated from the Java original live in `src/brains/fixtures/` and are written only by
  `web/tools/golden/run.sh`.
