import { describe, expect, it } from 'vitest';
import { queryOf } from './query.ts';

describe('queryOf', () => {
  it('reads nothing from an empty query', () => {
    expect(queryOf('')).toEqual({});
  });

  it('reads the character, the emotions, the mood and a fixed mask', () => {
    expect(
      queryOf('?character=lola&emotions=distress:0.6,relief:0.3&mood=-0.2,0.1,-0.3&mask=0.25'),
    ).toEqual({
      character: 'lola',
      emotions: { distress: 0.6, relief: 0.3 },
      mood: [-0.2, 0.1, -0.3],
      mask: 0.25,
    });
  });

  it('reads the character own mask', () => {
    expect(queryOf('?mask=own')).toEqual({ mask: 'own' });
  });

  it('clamps levels and drops unknown names', () => {
    expect(queryOf('?character=nobody&emotions=joy:1.4,glee:0.5,fear:-1&mood=2,0,-3')).toEqual({
      emotions: { joy: 1, fear: 0 },
      mood: [1, 0, -1],
    });
  });

  it('ignores a mood without three numbers', () => {
    expect(queryOf('?mood=0.1,0.2')).toEqual({});
  });
});
