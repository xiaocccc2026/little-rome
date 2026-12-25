// Plays src/music.js on the instruments of src/instruments.js (#102), a bar
// at a time and a little ahead. Another piece fades in while the last one
// fades out. Works on the AudioContext of src/sound.js.
import { EVENT_TUNES, eventTune } from './event-tunes.js';
import { INSTRUMENTS, RATE } from './instruments.js';
import { PIECES, musicBar } from './music.js';

const LOOK_AHEAD = 0.6; // seconds of music written in advance
const CHECK = 250; // ms
export const FADE = 3; // seconds from one piece to the next
const PHRASE = 2; // a piece ends after this many bars, not in between, unless it says so

const ASIDE = 0.25; // how loud the music is under a short tune

export function createMusicPlayer({ context, out, timers }) {
  const buffers = new Map(); // instrument -> AudioBuffer, made when first heard
  let timer = null;
  let deck = null; // the piece that plays: { name, gain, sources, bar, next }
  const leaving = new Set(); // decks that fade out
  let wanted = null;
  let event = null; // the short tune that plays: { name, gain, sources, over }
  let aside = null; // everything else goes through this one
  // One echo for all, as those consoles had: late, dull and soft.
  let echo = null;

  function bufferOf(voice) {
    if (!buffers.has(voice)) {
      const data = INSTRUMENTS[voice].make();
      const buffer = context.createBuffer(1, data.length, RATE);
      buffer.getChannelData(0).set(data);
      buffers.set(voice, buffer);
    }
    return buffers.get(voice);
  }
  function openEcho() {
    aside = context.createGain();
    aside.connect(out);
    const [input, back] = [context.createGain(), context.createGain()];
    const delay = context.createDelay(1);
    const dull = context.createBiquadFilter();
    input.gain.value = 0.3;
    back.gain.value = 0.35;
    delay.delayTime.value = 0.31;
    dull.type = 'lowpass';
    dull.frequency.value = 1800;
    input.connect(delay);
    delay.connect(dull);
    dull.connect(back);
    back.connect(delay);
    dull.connect(out);
    echo = { input, nodes: [aside, input, back, delay, dull] };
  }

  function letGo(from, source) {
    const gain = from.sources.get(source);
    if (!gain) return;
    from.sources.delete(source);
    source.disconnect();
    gain.disconnect();
  }
  function play(on, { voice, pitch, at, length, loud, attack, release }, start) {
    const { base, loop } = INSTRUMENTS[voice];
    const begins = start + at;
    const ends = begins + length;
    const source = context.createBufferSource();
    source.buffer = bufferOf(voice);
    source.playbackRate.value = pitch / base;
    source.loop = Boolean(loop);
    const gain = context.createGain();
    gain.gain.setValueAtTime(attack ? 0 : loud, begins);
    if (attack) gain.gain.linearRampToValueAtTime(loud, begins + Math.min(attack, length / 2));
    gain.gain.setValueAtTime(loud, Math.max(begins + Math.min(attack, length / 2), ends - release));
    gain.gain.linearRampToValueAtTime(0, ends);
    source.connect(gain);
    gain.connect(on.gain);
    on.sources.set(source, gain);
    source.onended = () => letGo(on, source);
    source.start(begins);
    source.stop(ends + 0.01);
  }

  function close(old) {
    for (const source of [...old.sources.keys()]) {
      try { source.stop(); } catch (error) { /* it had stopped */ }
      letGo(old, source);
    }
    old.gain.disconnect();
    leaving.delete(old);
  }
  function change(at) {
    if (deck) {
      deck.gain.gain.setValueAtTime(1, at);
      deck.gain.gain.linearRampToValueAtTime(0, at + FADE);
      deck.over = at + FADE;
      leaving.add(deck);
    }
    const gain = context.createGain();
    gain.gain.setValueAtTime(deck ? 0 : 1, at);
    if (deck) gain.gain.linearRampToValueAtTime(1, at + FADE / 2);
    gain.connect(aside);
    gain.connect(echo.input);
    deck = { name: wanted, gain, sources: new Map(), bar: 0, next: at };
  }
  function keepPlaying() {
    const now = context.currentTime;
    for (const old of [...leaving]) if (old.over < now) close(old);
    if (event && event.over < now) {
      close(event);
      event = null;
    }
    if (deck && deck.next < now) deck.next = now + 0.05; // the page was busy
    if (!deck) change(now + 0.05);
    if (deck.next - now < LOOK_AHEAD) {
      if (deck.name !== wanted && deck.bar % (PIECES[deck.name].phrase ?? PHRASE) === 0) change(deck.next);
      const { notes, length } = musicBar(deck.name, deck.bar);
      notes.forEach((one) => play(deck, one, deck.next));
      deck.bar += 1;
      deck.next += length;
    }
    timer = timers.set(keepPlaying, CHECK);
  }

  return {
    // Which piece it should be, from the next phrase on.
    want(name) { wanted = name; },
    // A short tune over the music (#162), which steps back and returns.
    // One at a time: only something more important cuts in. Says whether it
    // plays.
    interrupt(name) {
      if (!echo || (event && EVENT_TUNES[event.name].weight >= EVENT_TUNES[name].weight)) return false;
      if (event) close(event);
      const start = context.currentTime + 0.05;
      const { notes, length } = eventTune(name);
      const gain = context.createGain();
      gain.connect(out);
      event = { name, gain, sources: new Map(), over: start + length + 1 };
      notes.forEach((one) => play(event, one, start));
      aside.gain.cancelScheduledValues(start);
      aside.gain.setTargetAtTime(ASIDE, start, 0.12);
      aside.gain.setTargetAtTime(1, start + length, 0.6);
      return true;
    },
    start() {
      openEcho();
      keepPlaying();
    },
    stop() {
      timers.clear(timer);
      [...leaving, deck].filter(Boolean).forEach(close);
      if (event) close(event);
      deck = null;
      event = null;
      echo?.nodes.forEach((node) => node.disconnect());
      echo = null;
    },
    sounding: () => [...leaving, deck, event].filter(Boolean).reduce((sum, { sources }) => sum + sources.size, 0)
  };
}
