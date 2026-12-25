// All sound of the game (#71): one AudioContext, three volumes. The effects
// are in src/sound-kit.js, the music in src/music.js (#102); `play(name)` is
// all the rest of the game needs. Without Web Audio everything here quietly does nothing.
import { EVENT_TUNES } from './event-tunes.js';
import { createMusicPlayer } from './music-player.js';
import { EFFECTS, endOf } from './sound-kit.js';
import { HISSES, VOICES, hissesAt } from './street-sounds.js';
import { TAPS, tapOf } from './tap-sounds.js';

export const LINES = ['ambience', 'effects', 'music'];
const LOUDEST = { ambience: 0.6, effects: 0.6, music: 0.65 };
export const SAME_AGAIN = 0.3; // seconds before the same effect sounds again
export const MOST_AT_ONCE = 6;
const NIGHT_MUSIC = 0.7;
const SETTLE = { ambience: 0.3, effects: 0.01, music: 0.8 }; // how softly a volume changes

// `volumes` is 0..1 for each line. `timers` and `random` are for the tests.
export function createSound({
  volumes, contextClass = globalThis.AudioContext ?? globalThis.webkitAudioContext,
  timers = { set: (...args) => setTimeout(...args), clear: (timer) => clearTimeout(timer) }, random = Math.random
}) {
  const levels = { ambience: 0, effects: 0, music: 0, ...volumes };
  let context = null;
  let broken = !contextClass;
  let touched = false; // browsers stay silent until the player did something
  let hidden = false;
  let night = false;
  let festival = false;
  let title = false; // is the opening screen up (#118)?
  let season = 'spring';
  let weather = 'clear';
  const around = () => ({ night, weather, season });
  let buses = null; // line -> gain
  let hiss = null; // two seconds of noise, made once
  const sounding = new Map(); // source -> { line, chain }
  const lastPlayed = new Map(); // name -> time
  let voices = []; // when each effect playing now ends
  const ambience = { on: false, timers: new Set(), hisses: {} };
  let music = null; // the player, once there is a context
  let musicOn = false;

  const levelOf = (line) => LOUDEST[line] * levels[line] * (line === 'music' && night ? NIGHT_MUSIC : 1);

  function release(source) {
    const kept = sounding.get(source);
    if (!kept) return;
    sounding.delete(source);
    kept.chain.forEach((node) => node.disconnect());
  }
  function begin(line, source, chain, start, end = null) {
    [source, ...chain, buses[line]].reduce((from, to) => { from.connect(to); return to; });
    sounding.set(source, { line, chain: [source, ...chain] });
    source.onended = () => release(source);
    source.start(start);
    if (end !== null) source.stop(end);
  }
  function silence(line) {
    for (const [source, kept] of [...sounding]) {
      if (kept.line !== line) continue;
      try { source.stop(); } catch (error) { /* it had stopped */ }
      release(source);
    }
  }

  function noise() {
    if (hiss) return hiss;
    hiss = context.createBuffer(1, context.sampleRate * 2, context.sampleRate);
    const data = hiss.getChannelData(0);
    for (let index = 0; index < data.length; index += 1) data[index] = random() * 2 - 1;
    return hiss;
  }
  function sound(line, { wave, from, to, at, length, loud }, start) {
    const begins = start + at;
    const ends = begins + length;
    const gain = context.createGain();
    gain.gain.setValueAtTime(0, begins);
    gain.gain.linearRampToValueAtTime(loud, begins + Math.min(0.015, length / 4));
    gain.gain.exponentialRampToValueAtTime(0.001, ends);
    const glide = (frequency) => {
      frequency.setValueAtTime(from, begins);
      if (to !== from) frequency.exponentialRampToValueAtTime(to, ends);
    };
    if (wave === 'noise') {
      const source = context.createBufferSource();
      source.buffer = noise();
      const filter = context.createBiquadFilter();
      filter.type = 'bandpass';
      glide(filter.frequency);
      begin(line, source, [filter, gain], begins, ends + 0.02);
      return;
    }
    const source = context.createOscillator();
    source.type = wave;
    glide(source.frequency);
    begin(line, source, [gain], begins, ends + 0.02);
  }

  // The street: src/street-sounds.js says who is heard when.
  function later(callback, delay) {
    const timer = timers.set(() => {
      ambience.timers.delete(timer);
      callback();
    }, delay);
    ambience.timers.add(timer);
  }
  const between = ([least, more]) => least + random() * more;
  function startAmbience() {
    ambience.on = true;
    for (const [name, { frequency, Q }] of Object.entries(HISSES)) {
      const source = context.createBufferSource();
      const filter = context.createBiquadFilter();
      const gain = context.createGain();
      source.buffer = noise();
      source.loop = true;
      filter.type = 'bandpass';
      filter.frequency.value = frequency;
      filter.Q.value = Q;
      gain.gain.value = hissesAt(around())[name];
      begin('ambience', source, [filter, gain], context.currentTime);
      ambience.hisses[name] = gain;
    }
    for (const { first, again, when, notes } of VOICES) {
      const sing = () => {
        if (when(around())) notes(random).forEach((one) => sound('ambience', one, context.currentTime));
        later(sing, between(again));
      };
      later(sing, between(first));
    }
  }
  function changeSky() {
    if (!ambience.on) return;
    for (const [name, loud] of Object.entries(hissesAt(around()))) ambience.hisses[name].gain.setTargetAtTime(loud, context.currentTime, 1.5);
  }
  function stopAmbience() {
    ambience.on = false;
    ambience.timers.forEach((timer) => timers.clear(timer));
    ambience.timers.clear();
    silence('ambience');
  }

  // The opening screen has its own; then feast days, the night, the season.
  const pieceNow = () => (title ? 'title' : festival ? 'festival' : night ? 'night' : season);

  // Bring what plays in line with the volumes and the page.
  function update() {
    if (broken || !touched) return;
    try {
      if (!context) {
        if (!LINES.some((line) => levels[line] > 0)) return;
        context = new contextClass();
        buses = Object.fromEntries(LINES.map((line) => {
          const gain = context.createGain();
          gain.gain.value = 0;
          gain.connect(context.destination);
          return [line, gain];
        }));
        music = createMusicPlayer({ context, out: buses.music, timers });
        music.want(pieceNow());
      }
      for (const line of LINES) buses[line].gain.setTargetAtTime(levelOf(line), context.currentTime, SETTLE[line]);
      const wanted = (line) => !hidden && levels[line] > 0;
      if (wanted('ambience') !== ambience.on) (ambience.on ? stopAmbience : startAmbience)();
      if (wanted('music') !== musicOn) {
        musicOn = !musicOn;
        if (musicOn) music.start();
        else music.stop();
      }
      if (!levels.effects || hidden) silence('effects');
      const run = !hidden && LINES.some((line) => levels[line] > 0);
      if (run && context.state !== 'running') context.resume()?.catch?.(() => {});
      if (!run && context.state === 'running') context.suspend()?.catch?.(() => {});
    } catch (error) {
      console.warn('Sound is unavailable:', error);
      broken = true;
    }
  }

  function heard(name, notes) {
    if (!context || broken || hidden || !(levels.effects > 0)) return false;
    const now = context.currentTime;
    if (now - (lastPlayed.get(name) ?? -Infinity) < SAME_AGAIN) return false;
    voices = voices.filter((end) => end > now);
    if (voices.length >= MOST_AT_ONCE) return false;
    try {
      notes.forEach((one) => sound('effects', one, now));
    } catch (error) {
      console.warn('Sound is unavailable:', error);
      broken = true;
      return false;
    }
    lastPlayed.set(name, now);
    voices.push(now + endOf(notes));
    return true;
  }

  return {
    // The player touched the page: from now on it may be heard. Also wakes
    // a context the phone put to sleep.
    touch() {
      if (touched && (!context || context.state === 'running')) return;
      touched = true;
      update();
    },
    // Says whether it is heard: not when off, hidden, the same one a moment
    // ago, or with too many already.
    play(name) {
      if (!EFFECTS[name]) throw new RangeError(`Unknown sound: ${name}`);
      return heard(name, EFFECTS[name]);
    },
    // The player tapped a home or a building (#118).
    tap: (thing) => heard(`tap ${tapOf(thing)}`, TAPS[tapOf(thing)]),
    // Something happened to the city (#162): its tune, once, over the music.
    // It is music, so whoever turned the music off does not hear it.
    event(name) {
      if (!EVENT_TUNES[name]) throw new RangeError(`Unknown tune: ${name}`);
      if (!context || broken || hidden || !musicOn) return false;
      try {
        return music.interrupt(name);
      } catch (error) {
        console.warn('Sound is unavailable:', error);
        broken = true;
        return false;
      }
    },
    setVolume(line, level) {
      levels[line] = level;
      update();
    },
    setHidden(value) {
      hidden = value;
      update();
    },
    // At night there is another piece, and softer (#70 calls this).
    setNight(value) {
      if (night === value) return;
      night = value;
      music?.want(pieceNow());
      changeSky();
      update();
    },
    // 'clear', 'rain' or 'snow', as it is drawn (#118).
    setWeather(value) {
      if (weather === value) return;
      weather = value;
      changeSky();
    },
    // The opening screen; its tune ends the phrase before the city's begins.
    setTitle(value) {
      if (title === value) return;
      title = value;
      music?.want(pieceNow());
    },
    setMood(mood) {
      ({ season, festival } = mood);
      music?.want(pieceNow());
    },
    // Sources not yet let go, for tests and ?perf=1 questions.
    sounding: () => sounding.size + (music?.sounding() ?? 0)
  };
}
