// Sunset Street Cup — a few small sounds from the Web Audio API, no audio
// files: a thump for a kick, a two-tone whistle for kickoff and full time,
// and a rising cheer of notes for a goal. Everything is guarded, so a
// browser without audio just plays silent.

export function createSounds() {
  let audio = null;

  function context() {
    if (audio) return audio;
    try {
      const Ctor = window.AudioContext ?? window.webkitAudioContext;
      if (!Ctor) return null;
      audio = new Ctor();
    } catch {
      return null;
    }
    return audio;
  }

  function tone(freq, start, length, type, gain) {
    const ac = context();
    if (!ac) return;
    try {
      if (ac.state === 'suspended') void ac.resume();
      const osc = ac.createOscillator();
      const amp = ac.createGain();
      osc.type = type;
      osc.frequency.value = freq;
      amp.gain.setValueAtTime(0, ac.currentTime + start);
      amp.gain.linearRampToValueAtTime(gain, ac.currentTime + start + 0.015);
      amp.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + start + length);
      osc.connect(amp);
      amp.connect(ac.destination);
      osc.start(ac.currentTime + start);
      osc.stop(ac.currentTime + start + length + 0.05);
    } catch {
      // Audio is decoration; a failure never stops the match.
    }
  }

  function kick() {
    tone(140, 0, 0.12, 'sine', 0.5);
    tone(70, 0, 0.1, 'triangle', 0.4);
  }

  function save() {
    tone(520, 0, 0.14, 'square', 0.12);
    tone(660, 0.1, 0.16, 'square', 0.12);
  }

  function goal() {
    const notes = [523, 659, 784, 1047];
    notes.forEach((freq, i) => tone(freq, i * 0.09, 0.22, 'triangle', 0.28));
    tone(1319, 0.4, 0.4, 'triangle', 0.22);
  }

  function whistle(long) {
    tone(2350, 0, long ? 0.55 : 0.18, 'square', 0.1);
    if (long) tone(2350, 0.65, 0.55, 'square', 0.1);
  }

  return { kick, save, goal, whistle };
}
