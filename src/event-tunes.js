// Short tunes for what happens to the city (#162): fire, pirates, a good
// harvest and the arch. Each is played once, over the music, which makes room
// (`interrupt` in src/music-player.js). Written for this game.
import { PLAYERS, hertz } from './music.js';

// `voices`: [who plays, how loud beside its usual, the notes from the start].
// `drum` and `rattle`: the beats they fall on, louder on whole bars.
export const EVENT_TUNES = Object.freeze({
  // Phrygian on E: the half step that will not rest.
  fire: { beat: 60 / 138, beats: 4, weight: 4, drum: [0, 1, 2, 3, 4, 5, 6, 8], rattle: [], voices: [
    ['reed', 1.1, 'E5/.5 F5/.5 E5/.5 F5/.5 E5/1 B4/1 D5/.5 C5/.5 B4/1 C5/1 B4/1 E4/2'],
    ['low', 1, 'E2/2 F2/2 E2/2 F2/2 E2/2'],
    ['pad', 1, 'B3/4 B3/4 B3/2']
  ] },
  // Dorian on D, low horns that come nearer.
  raid: { beat: 60 / 112, beats: 4, weight: 5, drum: [0, 1.5, 2, 4, 5.5, 6, 8, 9.5, 10], rattle: [], voices: [
    ['reed', 1.15, 'D4/1.5 D4/.5 A4/2 G4/.5 F4/.5 E4/1 A4/2 G4/1 E4/1 D4/2'],
    ['reed', 0.6, 'A3/1.5 A3/.5 D4/2 C4/1 C4/1 E4/2 C4/1 C4/1 A3/2'],
    ['low', 1.2, 'D3/4 C3/2 A2/2 C3/2 D3/2']
  ] },
  // Mixolydian on G, in three: the last cart comes in.
  harvest: { beat: 60 / 132, beats: 3, weight: 2, drum: [0, 3, 6, 9, 12], rattle: [1, 2, 4, 5, 7, 8, 10, 11], voices: [
    ['pipe', 1, 'G4/.5 A4/.5 B4/1 D5/1 C5/.5 B4/.5 A4/1 C5/1 B4/.5 C5/.5 D5/1 G5/1 F5/.5 D5/.5 C5/1 A4/1 G4/2.5'],
    ['lyre', 0.6, 'G3/1 D4/1 G4/1 F3/1 C4/1 F4/1 G3/1 D4/1 G4/1 F3/1 C4/1 F4/1 G3/1 D4/1 G4/1'],
    ['low', 1, 'G2/3 F2/3 G2/3 F2/3 G2/3']
  ] },
  // The fifth and the fourth of the opening screen, now with everybody.
  arch: { beat: 60 / 88, beats: 4, weight: 6, drum: [0, 2, 3.5, 4, 6, 7.5, 8], rattle: [4, 6, 8], voices: [
    ['reed', 1, 'D4/1 A4/1 D5/2 C5/.5 D5/.5 E5/1 G5/2 F#5/3'],
    ['pipe', 0.8, 'A4/2 A4/2 G4/1 C5/1 D5/2 D5/3'],
    ['lyre', 0.6, 'D3/.5 A3/.5 D4/.5 A3/.5 D4/.5 A4/.5 D4/.5 A3/.5 C3/.5 G3/.5 C4/.5 G3/.5 G3/.5 D4/.5 G4/.5 D4/.5 D3/.5 A3/.5 D4/.5 F#4/.5 A4/1'],
    ['low', 1, 'D3/4 C3/2 G2/2 D3/3'],
    ['pad', 1.4, 'A3/4 G3/4 A3/3']
  ] }
});
export const EVENT_TUNE_NAMES = Object.keys(EVENT_TUNES);

const RING = 0.9; // seconds a string may go on
const BLOWN = new Set(['pipe', 'reed']);

// { notes, length } in seconds, the notes as in src/music.js.
export function eventTune(name) {
  const { beat, beats, voices, drum, rattle } = EVENT_TUNES[name];
  const notes = [];
  const add = (voice, pitch, at, lasts, much) => {
    const { loud, attack, release } = PLAYERS[voice];
    // The pad of a short tune cannot take its time.
    notes.push({ voice, pitch, at: at * beat, length: lasts, loud: loud * much, attack: Math.min(attack, 0.15), release: Math.min(release, 0.4) });
  };
  let most = 0;
  for (const [voice, much, line] of voices) {
    let at = 0;
    for (const one of line.split(' ')) {
      const [pitch, text] = one.split('/');
      const long = Number(text);
      if (pitch !== '-') add(voice, hertz(pitch), at, BLOWN.has(voice) ? long * beat * 0.92 : long * beat + (voice === 'pad' ? 0.2 : RING), much);
      at += long;
    }
    most = Math.max(most, at);
  }
  for (const [voice, pitch, when] of [['drum', 100, drum], ['rattle', 1000, rattle]]) {
    for (const at of when) add(voice, pitch, at, 0.4, at % beats === 0 ? 1.2 : 0.8);
  }
  return { notes, length: most * beat };
}

// Which tune a piece of the city's news calls for, if any. `card`: the event
// card that is open.
export function tuneFor({ type, item, what }, card = null) {
  if (type === 'fire') return item ? 'fire' : null;
  if (type === 'card') return card?.type === 'raid' ? 'raid' : null;
  return type === 'story' && what === 'harvest_good' ? 'harvest' : null;
}
