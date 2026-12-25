// All sound of the game (#71): one AudioContext, three volumes. What is
// played is in src/sound-kit.js; `play(name)` is all the rest of the game
// needs. Without Web Audio everything here quietly does nothing.
import { EFFECTS, endOf, musicBar } from './sound-kit.js';

export const LINES = ['ambience', 'effects', 'music'];
const LOUDEST = { ambience: 0.17, effects: 0.6, music: 0.2 };
export const SAME_AGAIN = 0.3; // seconds before the same effect sounds again
export const MOST_AT_ONCE = 6;
const NIGHT_MUSIC = 0.45;
const LOOK_AHEAD = 0.6; // seconds of music written in advance
const MUSIC_CHECK = 250; // ms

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
  let season = 'spring';
  let buses = null; // line -> gain
  let hiss = null; // two seconds of noise, made once
  const sounding = new Map(); // source -> { line, chain }
  const lastPlayed = new Map(); // name -> time
  let voices = []; // when each effect playing now ends
  const ambience = { on: false, timers: new Set() };
  const music = { on: false, timer: null, bar: 0, next: 0 };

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

  // Birds, market calls, children, over a cricket and a low murmur.
  function later(callback, delay) {
    const timer = timers.set(() => {
      ambience.timers.delete(timer);
      callback();
    }, delay);
    ambience.timers.add(timer);
  }
  const AMBIENT = [
    { first: [900, 1800], again: [1800, 4200], notes: () => {
      const base = 1900 + random() * 1100;
      return [{ wave: 'sine', from: base, to: base * 1.35, at: 0, length: 0.11, loud: 0.035 }, { wave: 'sine', from: base * 1.35, to: base * 0.9, at: 0.1, length: 0.14, loud: 0.03 }];
    } },
    { first: [3000, 5000], again: [6500, 9000], notes: () => [520, 660, 780]
      .map((from, index) => ({ wave: 'triangle', from, to: from * 1.08, at: index * 0.13, length: 0.16, loud: 0.018 })) },
    { first: [9000, 9000], again: [9000, 9000], notes: () => Array.from({ length: 2 + Math.floor(random() * 2) }, (_, index) => {
      const from = 700 + random() * 450;
      return { wave: 'triangle', from, to: Math.min(1150, from + 60 + random() * 120), at: index * 0.14, length: 0.09 + random() * 0.05, loud: 0.011 };
    }) }
  ];
  const between = ([least, more]) => least + random() * more;
  function startAmbience() {
    ambience.on = true;
    const now = context.currentTime;
    const drone = (source, type, frequency, Q, loud) => {
      const filter = context.createBiquadFilter();
      const gain = context.createGain();
      filter.type = type;
      filter.frequency.value = frequency;
      filter.Q.value = Q;
      gain.gain.value = loud;
      begin('ambience', source, [filter, gain], now);
    };
    const cricket = context.createOscillator();
    cricket.type = 'sine';
    cricket.frequency.value = 4200 + random() * 500;
    drone(cricket, 'lowpass', 5200, 1, 0.006);
    const murmur = context.createBufferSource();
    murmur.buffer = noise();
    murmur.loop = true;
    drone(murmur, 'bandpass', 650, 0.7, 0.018);
    for (const { first, again, notes } of AMBIENT) {
      const sing = () => {
        notes().forEach((one) => sound('ambience', one, context.currentTime));
        later(sing, between(again));
      };
      later(sing, between(first));
    }
  }
  function stopAmbience() {
    ambience.on = false;
    ambience.timers.forEach((timer) => timers.clear(timer));
    ambience.timers.clear();
    silence('ambience');
  }

  // One bar at a time, a little ahead, so a new season or a festival is
  // heard from the next bar on.
  function keepPlaying() {
    const now = context.currentTime;
    if (music.next < now) music.next = now + 0.05; // it slept
    if (music.next - now < LOOK_AHEAD) {
      const { notes, length } = musicBar(music.bar, { season, festival });
      notes.forEach((one) => sound('music', one, music.next));
      music.bar += 1;
      music.next += length;
    }
    music.timer = timers.set(keepPlaying, MUSIC_CHECK);
  }
  function stopMusic() {
    music.on = false;
    timers.clear(music.timer);
    music.bar = 0;
    music.next = 0;
    silence('music');
  }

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
      }
      for (const line of LINES) buses[line].gain.setTargetAtTime(levelOf(line), context.currentTime, line === 'effects' ? 0.01 : 0.3);
      const wanted = (line) => !hidden && levels[line] > 0;
      if (wanted('ambience') !== ambience.on) (ambience.on ? stopAmbience : startAmbience)();
      if (wanted('music') !== music.on) {
        if (music.on) stopMusic();
        else {
          music.on = true;
          keepPlaying();
        }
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
      const notes = EFFECTS[name];
      if (!notes) throw new RangeError(`Unknown sound: ${name}`);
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
    },
    setVolume(line, level) {
      levels[line] = level;
      update();
    },
    setHidden(value) {
      hidden = value;
      update();
    },
    // At night the music is softer (#70 calls this).
    setNight(value) {
      if (night === value) return;
      night = value;
      update();
    },
    setMood(mood) { ({ season, festival } = mood); },
    // Sources not yet let go, for tests and ?perf=1 questions.
    sounding: () => sounding.size
  };
}
