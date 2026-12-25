// Ambient sound: birds, market calls, children and a low murmur, all made
// with Web Audio. `button` switches it on and off; `t` gives its words.
// Returns the function that redraws the button after a language change.
export function createAmbientSound(button, t) {
  let ambientContext = null;
  let ambientMaster = null;
  let ambientEnabled = false;
  let ambientStarting = false;
  let ambientTimers = new Set();
  let ambientSources = new Set();

  function updateAmbientSoundButton() {
    const label = ambientEnabled ? t('ambientOn') : t('ambientOff');
    button.textContent = label;
    button.setAttribute('aria-label', label);
    button.setAttribute('aria-pressed', String(ambientEnabled));
  }

  function scheduleAmbient(callback, delay) {
    const timer = setTimeout(() => {
      ambientTimers.delete(timer);
      if (ambientEnabled) callback();
    }, delay);
    ambientTimers.add(timer);
  }

  function trackAmbientSource(source) {
    ambientSources.add(source);
    source.addEventListener('ended', () => ambientSources.delete(source), { once: true });
    return source;
  }

  function stopAmbientSources() {
    ambientSources.forEach((source) => {
      try { source.stop(); } catch (error) { /* already stopped */ }
      try { source.disconnect(); } catch (error) { /* already disconnected */ }
    });
    ambientSources.clear();
  }

  function stopAmbientSound() {
    ambientEnabled = false;
    ambientTimers.forEach((timer) => clearTimeout(timer));
    ambientTimers.clear();
    stopAmbientSources();
    if (ambientMaster && ambientContext) {
      try {
        ambientMaster.gain.cancelScheduledValues(ambientContext.currentTime);
        ambientMaster.gain.setTargetAtTime(0, ambientContext.currentTime, 0.08);
      } catch (error) { /* context may already be closed */ }
    }
    if (ambientContext) {
      const context = ambientContext;
      ambientContext = null;
      ambientMaster = null;
      setTimeout(() => {
        if (context.state !== 'closed') context.close().catch(() => {});
      }, 250);
    }
    updateAmbientSoundButton();
  }

  function createAmbientNoiseBuffer(context) {
    const buffer = context.createBuffer(1, context.sampleRate * 2, context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let index = 0; index < data.length; index += 1) data[index] = Math.random() * 2 - 1;
    return buffer;
  }

  function playBirdChirp() {
    if (!ambientEnabled || !ambientContext || !ambientMaster) return;
    const context = ambientContext;
    const now = context.currentTime;
    const oscillator = trackAmbientSource(context.createOscillator());
    const gain = context.createGain();
    const base = 1900 + Math.random() * 1100;
    oscillator.type = 'sine';
    oscillator.frequency.setValueAtTime(base, now);
    oscillator.frequency.exponentialRampToValueAtTime(base * 1.35, now + 0.09);
    oscillator.frequency.exponentialRampToValueAtTime(base * 0.9, now + 0.2);
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(0.035, now + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    oscillator.connect(gain).connect(ambientMaster);
    oscillator.start(now);
    oscillator.stop(now + 0.26);
  }

  function playMarketCall() {
    if (!ambientEnabled || !ambientContext || !ambientMaster) return;
    const context = ambientContext;
    const now = context.currentTime;
    const notes = [520, 660, 780];
    notes.forEach((frequency, index) => {
      const oscillator = trackAmbientSource(context.createOscillator());
      const gain = context.createGain();
      const start = now + index * 0.13;
      oscillator.type = 'triangle';
      oscillator.frequency.setValueAtTime(frequency, start);
      oscillator.frequency.linearRampToValueAtTime(frequency * 1.08, start + 0.1);
      gain.gain.setValueAtTime(0, start);
      gain.gain.linearRampToValueAtTime(0.018, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.16);
      oscillator.connect(gain).connect(ambientMaster);
      oscillator.start(start);
      oscillator.stop(start + 0.18);
    });
  }

  function playChildrenChatter() {
    if (!ambientEnabled || !ambientContext || !ambientMaster) return;
    const context = ambientContext;
    const now = context.currentTime;
    const toneCount = 2 + Math.floor(Math.random() * 2);
    for (let tone = 0; tone < toneCount; tone += 1) {
      const oscillator = trackAmbientSource(context.createOscillator());
      const gain = context.createGain();
      const start = now + tone * (0.11 + Math.random() * 0.06);
      const duration = 0.09 + Math.random() * 0.05;
      const frequency = 700 + Math.random() * 450;
      oscillator.type = 'triangle';
      oscillator.frequency.setValueAtTime(frequency, start);
      oscillator.frequency.linearRampToValueAtTime(
        Math.min(1150, frequency + 60 + Math.random() * 120), start + duration);
      gain.gain.setValueAtTime(0, start);
      gain.gain.linearRampToValueAtTime(0.011, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
      oscillator.connect(gain).connect(ambientMaster);
      oscillator.start(start);
      oscillator.stop(start + duration + 0.02);
    }
  }

  function startAmbientSound() {
    if (ambientEnabled || ambientStarting) return;
    ambientStarting = true;
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) {
      ambientStarting = false;
      updateAmbientSoundButton();
      return;
    }
    try {
      const context = new AudioContextClass();
      if (context.state === 'suspended') context.resume().catch(() => {});
      const master = context.createGain();
      master.gain.setValueAtTime(0, context.currentTime);
      master.gain.setTargetAtTime(0.12, context.currentTime, 0.35);
      master.connect(context.destination);
      ambientContext = context;
      ambientMaster = master;
      ambientEnabled = true;
      updateAmbientSoundButton();

      const insectOscillator = trackAmbientSource(context.createOscillator());
      const insectGain = context.createGain();
      const insectFilter = context.createBiquadFilter();
      insectOscillator.type = 'sine';
      insectOscillator.frequency.value = 4200 + Math.random() * 500;
      insectFilter.type = 'lowpass';
      insectFilter.frequency.value = 5200;
      insectGain.gain.value = 0.006;
      insectOscillator.connect(insectFilter).connect(insectGain).connect(master);
      insectOscillator.start();

      const murmurSource = trackAmbientSource(context.createBufferSource());
      const murmurFilter = context.createBiquadFilter();
      const murmurGain = context.createGain();
      murmurSource.buffer = createAmbientNoiseBuffer(context);
      murmurSource.loop = true;
      murmurFilter.type = 'bandpass';
      murmurFilter.frequency.value = 650;
      murmurFilter.Q.value = 0.7;
      murmurGain.gain.value = 0.018;
      murmurSource.connect(murmurFilter).connect(murmurGain).connect(master);
      murmurSource.start();

      const scheduleBirds = () => {
        if (!ambientEnabled) return;
        playBirdChirp();
        scheduleAmbient(scheduleBirds, 1800 + Math.random() * 4200);
      };
      const scheduleCalls = () => {
        if (!ambientEnabled) return;
        playMarketCall();
        scheduleAmbient(scheduleCalls, 6500 + Math.random() * 9000);
      };
      const scheduleChatter = () => {
        if (!ambientEnabled) return;
        playChildrenChatter();
        scheduleAmbient(scheduleChatter, 9000 + Math.random() * 9000);
      };
      scheduleAmbient(scheduleBirds, 900 + Math.random() * 1800);
      scheduleAmbient(scheduleCalls, 3000 + Math.random() * 5000);
      scheduleAmbient(scheduleChatter, 9000 + Math.random() * 9000);
    } catch (error) {
      console.warn('Ambient sound is unavailable:', error);
      stopAmbientSound();
    } finally {
      ambientStarting = false;
    }
  }

  button.addEventListener('click', () => {
    if (ambientEnabled) stopAmbientSound();
    else startAmbientSound();
  });

  return updateAmbientSoundButton;
}
