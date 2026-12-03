// Short, distinct cues for takeoff, contact, reward, and failure.
const cues = {
  jump: { haptic: 12, notes: [['sine', 240, 540, 0, .11, .16]] },
  land: { haptic: 19, notes: [['triangle', 95, 43, 0, .10, .17]] },
  coin: {
    haptic: [14, 24, 19],
    notes: [['sine', 784, 784, 0, .10, .16], ['sine', 1175, 1175, .065, .17, .13]],
  },
  crash: {
    haptic: [60, 38, 100],
    notes: [['triangle', 180, 38, 0, .31, .22], ['square', 77, 43, .025, .14, .045]],
  },
};

export function createRunnerFeedback() {
  const Audio = window.AudioContext || window.webkitAudioContext;
  const supported = { sound: Boolean(Audio), haptics: typeof navigator.vibrate === 'function' };
  const preferences = { sound: true, haptics: true };
  for (const channel of Object.keys(preferences)) {
    try {
      preferences[channel] = localStorage.getItem('nunus.runner.' + channel) !== 'off';
    } catch {
      // Play normally if the browser blocks storage.
    }
  }

  let audio;
  let volume;
  let newestPattern = 0;
  const voices = new Set();

  function unlock() {
    if (!supported.sound || !preferences.sound) return;
    try {
      if (!audio) {
        audio = new Audio();
        volume = audio.createGain();
        volume.gain.value = .65;
        volume.connect(audio.destination);
      }
      if (audio.state === 'suspended' || audio.state === 'interrupted') audio.resume().catch(() => {});
    } catch {
      // Audio device or policy failures must not interrupt gameplay.
    }
  }

  function stopVibration() {
    if (supported.haptics && newestPattern > performance.now()) navigator.vibrate(0);
    newestPattern = 0;
  }

  function stop() {
    stopVibration();
    for (const voice of voices) voice.stop();
    voices.clear();
  }

  function play(event) {
    const { notes, haptic } = cues[event];
    if (supported.haptics && preferences.haptics) {
      const now = performance.now();
      if (navigator.vibrate(haptic)) {
        newestPattern = now + (Array.isArray(haptic) ? haptic.reduce((sum, step) => sum + step, 0) : haptic);
      }
    }
    if (!preferences.sound || audio?.state !== 'running') return;

    const now = audio.currentTime;
    for (const [type, startHz, endHz, delay, length, gain] of notes) {
      const start = now + delay;
      const end = start + length;
      const oscillator = audio.createOscillator();
      const envelope = audio.createGain();
      oscillator.type = type;
      oscillator.frequency.setValueAtTime(startHz, start);
      oscillator.frequency.exponentialRampToValueAtTime(endHz, end);
      envelope.gain.setValueAtTime(.001, start);
      envelope.gain.exponentialRampToValueAtTime(gain, start + .009);
      envelope.gain.exponentialRampToValueAtTime(.001, end);
      oscillator.connect(envelope);
      envelope.connect(volume);
      voices.add(oscillator);
      oscillator.onended = () => voices.delete(oscillator);
      oscillator.start(start);
      oscillator.stop(end);
    }
  }

  window.addEventListener('pagehide', () => {
    stop();
    audio?.close().catch(() => {});
    audio = undefined;
    volume = undefined;
  });

  return {
    supports: channel => supported[channel],
    enabled: channel => preferences[channel],
    unlock,
    play,
    stop,
    toggle(channel) {
      preferences[channel] = !preferences[channel];
      try {
        localStorage.setItem('nunus.runner.' + channel, preferences[channel] ? 'on' : 'off');
      } catch {
        // The setting still works for the current page.
      }
      if (channel === 'haptics' && !preferences.haptics) stopVibration();
      if (channel === 'sound') {
        if (volume) volume.gain.value = preferences.sound ? .65 : 0;
        unlock();
      }
    },
  };
}
