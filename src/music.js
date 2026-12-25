// The music of the game as text (#102): a tune, the chords under it, and who
// plays when. Written for this game in the old modes of the Mediterranean;
// it is nobody else's tune. src/music-player.js plays it.

// Strings to pluck under a bar, from low to high.
const CHORDS = Object.freeze(Object.fromEntries(Object.entries({
  G: 'G2 G3 D4 G4 B4', F: 'F2 F3 C4 F4 A4', C: 'C3 G3 C4 E4 G4', Dm: 'D3 A3 D4 F4 A4', Em: 'E2 E3 B3 E4 G4', Am: 'A2 E3 A3 C4 E4',
  D: 'D3 A3 D4 F#4 A4', Bm: 'B2 F#3 B3 D4 F#4',
  // Without a third, for the night.
  A5: 'A2 E3 A3 C4 E4', G5: 'G2 D3 G3 C4 D4', D5: 'D3 A3 D4 E4 A4', C5: 'C3 G3 C4 E4 G4'
}).map(([name, tones]) => [name, tones.split(' ')])));

// How a bar is plucked: [which string, on which beat, how strong].
const STRUMS = Object.freeze({
  stream: [[1, 0, 1], [2, 0.5, 0.7], [3, 1, 0.8], [4, 1.5, 0.7], [3, 2, 0.9], [2, 2.5, 0.65], [3, 3, 0.8], [2, 3.5, 0.6]],
  rocking: [[1, 0, 1], [3, 1, 0.65], [4, 2, 0.75], [2, 3, 0.9], [4, 4, 0.65], [3, 5, 0.7]],
  dance: [[1, 0, 1], [3, 1, 0.7], [4, 1.5, 0.6], [2, 2, 0.8], [3, 2.5, 0.6]],
  sparse: [[1, 0, 1], [3, 1, 0.7], [4, 2, 0.8]],
  slow: [[1, 0, 1], [2, 1.5, 0.6], [4, 3, 0.6]]
});

// [beat, how strong] for the drum and the rattle.
const BEATS = Object.freeze({
  walk: { drum: [[0, 1], [2, 0.55]], rattle: [] },
  feast: { drum: [[0, 1], [1.5, 0.5], [2, 0.8], [3.5, 0.4]], rattle: [[1, 1], [2.5, 0.5], [3, 1]] }
});

// One bar of strings alone, then `form`: the order of the parts, each with
// who has the tune. Then `rest` bars of soft strings, so it does not wear out.
export const PIECES = Object.freeze({
  // Mixolydian on G: a stream after the snow.
  spring: { beat: 60 / 84, beats: 4, strum: 'stream', rest: 3, form: [['A', 'lyre'], ['A', 'pipe'], ['B', 'pipe'], ['A', 'lyre']], parts: {
    A: { chords: 'G F C G G F Dm G',
      tune: 'D5/1.5 B4/.5 G4/1 A4/.5 B4/.5 | C5/1.5 A4/.5 C5/2 | E5/1.5 D5/.5 C5/1 E5/1 | D5/3 -/1 | G5/1 D5/1 B4/1 D5/1 | C5/1.5 D5/.5 C5/1 A4/1 | F4/1 A4/1 D5/1 C5/1 | B4/1 G4/2 -/1' },
    B: { chords: 'Em Em C G Am C Dm Dm',
      tune: 'B4/1 E5/2 D5/1 | B4/1.5 A4/.5 G4/2 | E4/1 G4/1 C5/1 E5/1 | D5/1.5 C5/.5 B4/2 | C5/1 E5/1.5 D5/.5 C5/1 | E5/1 G5/1.5 F5/.5 E5/1 | D5/2 C5/.5 B4/.5 A4/1 | D5/3 -/1' }
  } },
  // Mixolydian on D, in six: a shepherd in the heat, hardly moving.
  summer: { beat: 60 / 138, beats: 6, strum: 'rocking', rest: 3, form: [['A', 'pipe'], ['B', 'lyre'], ['A', 'pipe'], ['B', 'pipe'], ['A', 'lyre']], parts: {
    A: { chords: 'D D G D C G Am D',
      tune: 'A4/2 D5/1 F#5/2 E5/1 | D5/3 A4/3 | B4/2 D5/1 G5/2 F#5/1 | F#5/3 D5/3 | E5/2 D5/1 C5/2 E5/1 | D5/2 B4/1 G4/3 | A4/2 B4/1 C5/2 E5/1 | D5/5 -/1' },
    B: { chords: 'Bm G Em Am Bm G C D',
      tune: 'B4/2 D5/1 F#5/3 | G5/2 F#5/1 D5/3 | E5/2 D5/1 B4/3 | C5/2 B4/1 A4/3 | D5/2 B4/1 D5/2 F#5/1 | G5/3 D5/3 | E5/2 C5/1 E5/2 G5/1 | F#5/2 E5/1 A4/2 -/1' }
  } },
  // Dorian on D, in three: the harvest comes in, with a hand on a drum.
  autumn: { beat: 60 / 90, beats: 3, strum: 'dance', drums: 'walk', rest: 4, form: [['A', 'lyre'], ['A', 'pipe'], ['B', 'pipe'], ['C', 'lyre'], ['B', 'pipe'], ['A', 'lyre']], parts: {
    A: { chords: 'Dm Dm C Am F C G Dm',
      tune: 'A4/1 D5/1 E5/1 | F5/1.5 E5/.5 D5/1 | E5/1 C5/1 G4/1 | A4/2 C5/1 | F5/1 C5/1 A4/1 | G4/1 C5/1 E5/1 | D5/1.5 B4/.5 G4/1 | A4/2 -/1' },
    B: { chords: 'F C G Dm F G Am Am',
      tune: 'A4/1 C5/1 F5/1 | E5/1.5 D5/.5 C5/1 | B4/1 D5/1 G5/1 | F5/1.5 E5/.5 D5/1 | C5/1 A4/1 F4/1 | G4/1 B4/1 D5/1 | E5/2 C5/1 | E5/2 -/1' },
    C: { chords: 'Dm G Dm C F C Am Dm',
      tune: 'D5/2 F5/1 | G5/1 D5/1 B4/1 | D5/1.5 E5/.5 F5/1 | E5/2 C5/1 | A4/1 F5/1 C5/1 | G4/1 E5/1 C5/1 | C5/1 B4/1 A4/1 | D5/2 -/1' }
  } },
  // Aeolian on E: snow on the roofs, few notes, small bells.
  winter: { beat: 60 / 63, beats: 4, strum: 'sparse', rest: 2, form: [['A', 'chime'], ['B', 'pipe'], ['A', 'lyre']], parts: {
    A: { chords: 'Em C Am Em Em D C Em',
      tune: 'B4/2 E5/2 | E5/1.5 D5/.5 C5/2 | C5/1 B4/1 A4/2 | B4/3 -/1 | E5/1 F#5/1 G5/2 | F#5/1 D5/1 A4/2 | G4/1 C5/1 E5/1 D5/1 | B4/3 -/1' },
    B: { chords: 'Am Em F C Am Em F Em',
      tune: 'A4/1 C5/1 E5/2 | B4/1 E5/1 G5/2 | A5/1 F5/1 C5/2 | E5/1 D5/1 C5/2 | C5/2 A4/1 C5/1 | B4/2 G4/2 | A4/1 C5/1 F5/1.5 E5/.5 | E5/3 -/1' }
  } },
  // Five notes that all four seasons share: the town sleeps.
  night: { beat: 60 / 56, beats: 4, strum: 'slow', soft: 0.75, rest: 2, form: [['A', 'pipe'], ['A', 'chime']], parts: {
    A: { chords: 'A5 A5 C5 G5 A5 D5 C5 A5',
      tune: 'A4/3 G4/1 | E4/3 -/1 | G4/2 C5/2 | D5/3 -/1 | C5/1 A4/1 E4/2 | D4/2 A4/2 | G4/2 E4/2 | A4/3 -/1' }
  } },
  // Feast days: quick, with a reed, a drum and a sistrum.
  festival: { beat: 60 / 124, beats: 4, strum: 'stream', drums: 'feast', rest: 0, form: [['A', 'reed'], ['B', 'reed'], ['A', 'lyre'], ['B', 'reed']], parts: {
    A: { chords: 'G G C G G F C G',
      tune: 'G4/.5 B4/.5 D5/1 B4/.5 D5/.5 G5/1 | F5/.5 D5/.5 B4/1 D5/2 | E5/.5 G5/.5 E5/1 C5/.5 E5/.5 G5/1 | D5/1 B4/1 G4/1 -/1 | G4/.5 B4/.5 D5/1 B4/.5 D5/.5 G5/1 | A5/1 F5/.5 A5/.5 F5/1 C5/1 | E5/.5 D5/.5 C5/1 E5/.5 G5/.5 E5/1 | D5/.5 B4/.5 G4/1 G5/1 -/1' },
    B: { chords: 'C G F C C G Dm G',
      tune: 'E5/1 C5/.5 E5/.5 G5/2 | D5/1 B4/.5 D5/.5 G5/2 | C5/1 A4/.5 C5/.5 F5/2 | E5/.5 F5/.5 E5/.5 D5/.5 C5/2 | E5/1 C5/.5 E5/.5 G5/2 | D5/1 B4/.5 D5/.5 G5/1 A5/1 | F5/.5 E5/.5 D5/1 A4/1 D5/1 | B4/.5 D5/.5 G5/2 -/1' }
  } },
  // The opening screen: evening over the whole city. `phrase` is how many
  // bars are played to the end when the player goes in.
  title: { beat: 60 / 76, beats: 4, strum: 'stream', rest: 2, phrase: 9, form: [['A', 'pipe'], ['B', 'lyre'], ['A', 'lyre'], ['B', 'pipe']], parts: {
    A: { chords: 'Dm C G Dm F C Am Dm',
      tune: 'A4/1 D5/2 E5/1 | E5/1.5 D5/.5 C5/2 | B4/1 D5/1 G5/2 | F5/1 E5/1 D5/2 | F5/2 C5/1 A4/1 | G4/1 C5/1 E5/2 | E5/1 C5/1 A4/1 C5/1 | D5/3 -/1' },
    B: { chords: 'F G Am Dm F C G Dm',
      tune: 'A4/1 C5/1 F5/2 | G5/1.5 F5/.5 D5/2 | E5/1 C5/1 A4/2 | D5/1 F5/1 A5/2 | A5/1 F5/1 C5/2 | G5/1 E5/1 C5/2 | B4/1 D5/1 B4/1 G4/1 | A4/3 -/1' }
  } }
});
export const PIECE_NAMES = Object.keys(PIECES);

const SEMITONE = { C: -9, D: -7, E: -5, F: -4, G: -2, A: 0, B: 2 };
// 'F#5' -> hertz.
export function hertz(name) {
  const [, letter, sharp, octave] = /^([A-G])(#?)(\d)$/.exec(name);
  return 440 * 2 ** ((SEMITONE[letter] + (sharp ? 1 : 0)) / 12 + Number(octave) - 4);
}

// How loud each one plays, and how it begins and ends, in seconds.
export const PLAYERS = Object.freeze({
  pipe: { loud: 0.12, attack: 0.07, release: 0.16 }, reed: { loud: 0.12, attack: 0.02, release: 0.06 }, lyre: { loud: 0.34, attack: 0, release: 0.3 }, chime: { loud: 0.15, attack: 0, release: 0.3 },
  low: { loud: 0.3, attack: 0, release: 0.4 }, pad: { loud: 0.05, attack: 0.9, release: 1.1 },
  drum: { loud: 0.2, attack: 0, release: 0.05 }, rattle: { loud: 0.05, attack: 0, release: 0.02 }
});
const STRUM_LOUD = 0.15;
const RINGS = 1.5; // seconds a string may go on after its beat

const parsed = new Map(); // the tune of a part -> its bars, read once
function barsOf(part) {
  if (!parsed.has(part)) {
    parsed.set(part, part.tune.split(' | ').map((bar) => bar.split(' ').map((one) => {
      const [name, beats] = one.split('/');
      return { pitch: name === '-' ? null : hertz(name), beats: Number(beats) };
    })));
  }
  return parsed.get(part);
}
export function barCount(name) {
  const { form, parts, rest } = PIECES[name];
  return form.reduce((sum, [part]) => sum + barsOf(parts[part]).length, 0) + 1 + rest;
}

// What is played in one bar, `bar` counting on for ever: { voice, pitch, at,
// length, loud, attack, release }, and how long the bar lasts.
export function musicBar(name, bar) {
  const piece = PIECES[name];
  const { beat, soft = 1 } = piece;
  const notes = [];
  const add = (voice, pitch, at, beats, strength = 1, ring = 0) => {
    const { loud, attack, release } = PLAYERS[voice];
    notes.push({ voice, pitch, at: at * beat, length: beats * beat + ring, loud: loud * strength * soft, attack, release });
  };
  let place = bar % barCount(name) - 1; // -1: the strings alone
  let playing = place < 0 ? { part: piece.parts[piece.form[0][0]], lead: null } : null;
  for (const [part, lead] of playing ? [] : piece.form) {
    const count = barsOf(piece.parts[part]).length;
    if (place < count) {
      playing = { part: piece.parts[part], lead };
      break;
    }
    place -= count;
  }
  const strings = CHORDS[(playing?.part ?? piece.parts.A).chords.split(' ')[playing ? Math.max(0, place) : 0]];
  add('pad', hertz(strings[1]), 0, piece.beats, 1, 0.8);
  add('pad', hertz(strings[2]), 0, piece.beats, 0.8, 0.8);
  if (!playing) return { notes, length: piece.beats * beat };
  add('low', hertz(strings[0]), 0, piece.beats, 1, 0.5);
  for (const [string, at, strength] of STRUMS[piece.strum]) add('lyre', hertz(strings[string]), at, 0, strength * STRUM_LOUD / PLAYERS.lyre.loud, RINGS);
  // A pipe breathes between two notes; a string rings on.
  const breathes = playing.lead === 'pipe' || playing.lead === 'reed';
  let at = 0;
  for (const { pitch, beats } of playing.lead ? barsOf(playing.part)[place] : []) {
    if (pitch) add(playing.lead, playing.lead === 'chime' ? pitch * 2 : pitch, at, beats * (breathes ? 0.94 : 1), at === 0 ? 1 : 0.88, breathes ? 0 : 1);
    at += beats;
  }
  const drums = BEATS[piece.drums];
  for (const [voice, pitch] of drums ? [['drum', 100], ['rattle', 1000]] : []) {
    for (const [when, strength] of drums[voice]) add(voice, pitch, when, 0, strength, 0.4);
  }
  return { notes, length: piece.beats * beat };
}
