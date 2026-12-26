---
name: face-check
description: Render her face for given sets of emotion levels and judge, as someone who reads faces, whether it shows what she feels, in proportion and in her character. Use when someone asks how a mix of emotions looks on her face, says her face looks wrong (always sad, head down, eyes closed, a smile and a frown at once), or after a change to the face prototypes or to the emotions that reach the face.
---

# Face check

This is not a check of blendshape numbers against rules. Look at her face as someone who reads people for a living
would: a portrait painter, an actor, a friend across the table. Say what a stranger would see on that face, and
whether that is what she feels, in proportion, and the way someone of her character would show it.

## Input

One or more sets of emotion levels, each from 0 to 1, with the character and, if known, the mood (pleasure, arousal,
dominance, each from -1 to 1) and the mask. The levels are the state, not the impulses of a history: a `~ she feels`
line gives only what a moment added.

Where the levels come from:

- **Named by the caller** ("distress 0.6 and relief 0.3 on Lola").
- **The face sandbox readout** (`npm run face` from `web/`) or the debug panel.
- **A moment of a history.** Replay the events through `createEngine` from `web/src/emotion/engine.ts`, the way
  `web/src/emotion/sessions.test.ts` builds hands, and take `snapshot().emotions` and `snapshot().mood` at that
  moment. Say that the levels are a replay, with the events you assumed.

Add cases that let you tell the parts apart: each main emotion of a mix alone, and the mix without the one in
question. The script adds the character at rest by itself.

## Render

From `web/`, after `source ~/.nvm/nvm.sh && nvm use`, write the cases to a file in the scratchpad and run:

```
npm run face:check -- <cases.json> <scratchpad>/face
```

```json
[
  { "name": "after two losses", "character": "lola",
    "emotions": { "distress": 0.66, "shame": 0.22, "anger": 0.14 }, "mood": [-0.2, 0.1, 0.29] },
  { "name": "distress alone", "character": "lola", "emotions": { "distress": 0.66 } }
]
```

`mask` is optional: a number fixes it, `"own"` uses the character's mask, absent means no mask. The script opens the
face sandbox in a headless browser, lets the face settle and takes three frames of the head per case, 0.7 s apart.
It writes `sheet.png` (one row per case, the levels beside it), each frame as its own file, and `readout.txt`: the
felt and shown mood, the head angles (pitch above 0 is down), the gaze, blink rate, eye shine and the strongest
muscles. Set `FACE_PORT` when 5182 is taken.

Open `sheet.png` with the Read tool: the caller sees the image in the conversation. Open a single frame when a
detail matters. The three frames differ by idle motion (blinks, glances, breathing): a closed eye in one frame is a
blink, in all three it is the expression.

## Know the face model, but do not judge by it

Read how emotions reach the face, as background: the section «Лицо» in `docs/emotion/README.md`,
`web/src/face/prototypes.ts` (one face per emotion and per mood axis) and `web/src/face/feelings.ts` (how the
layers mix and how the mask hides them). It tells you where to look when something is off. The question is never
"did the code do what it says", it is "what does this face say to a person".

## Look

First as a stranger: cover the levels and name what the face says, in a few words. Then read the levels and compare.
Things worth noticing, as examples of the questions to ask:

- **The read.** Would a stranger name the feeling she has? Which emotion of the mix wins on the face, and is it the
  one that is strongest inside her?
- **Proportion.** Does a level of 0.2 show as a hint and 0.7 as plain, or does a small feeling take over the face?
- **Mixes.** Do two feelings blend into something a person shows (a rueful smile, a brave face over hurt), or do they
  sit side by side as two half faces, a smile under crying brows?
- **Posture.** Head and gaze carry as much as the muscles: a lowered head and downcast eyes read as shame or defeat,
  a raised chin as defiance or pride. Do they say the same as the face?
- **Eyes.** Lids, gaze and shine: half closed lids read as tired, sleepy or ashamed. Is that meant?
- **Character.** Would her friends recognise her: the touchy one showing it at once, the reserved one hardly at all?
- **Uncanny.** Anything that looks wrong even if you cannot say why: asymmetry, a mask that freezes, a frozen stare.

Notice what reads well as well as what does not.

## Report

Start with a short verdict in plain words: does her face say what she feels. Then each case: what a stranger would
see, what she feels, where they part and which part of the face does it (muscles, head, gaze, from the readout and
the picture). End with the few things that look off, ordered by how much they break the read.

When something looks off, describe it as a general tendency of the face model (for example "any sad mix closes her
lids", "the head angles of mild emotions add up to a hung head"), not as a fix for one case: this project wants
general mechanisms, not special cases. Say what you would look at to confirm it, and propose it as its own task. Do
not change the code from this skill.

If the levels themselves look wrong for the moment (too much distress left after a win, relief on top of grief),
that is the subject of the `feeling-check` skill; mention it and leave it there.
