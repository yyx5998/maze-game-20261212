// Tiny generated sounds: no audio files, just oscillators with envelopes.
const NOTES = {
  key: [880, 1318], shard: [1568], time: [659, 988], ink: [523, 784],
  locked: [196, 147], caught: [392, 311, 233], gate: [523, 659, 784, 1046],
  over: [440, 349, 262], compass: [1046, 1568], chalk: [740], step: [330],
};

export class SoundBox {
  constructor() { this.ctx = null; this.muted = false; }

  ensure() {
    if (!this.ctx && typeof AudioContext !== 'undefined') this.ctx = new AudioContext();
    if (this.ctx?.state === 'suspended') this.ctx.resume();
  }

  play(event) {
    if (this.muted || !event || !NOTES[event]) return;
    this.ensure();
    if (!this.ctx) return;
    NOTES[event].forEach((freq, i) => {
      const start = this.ctx.currentTime + i * 0.09;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = event === 'caught' || event === 'over' ? 'sawtooth' : 'sine';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.12, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.28);
      osc.connect(gain).connect(this.ctx.destination);
      osc.start(start); osc.stop(start + 0.3);
    });
  }

  toggleMute() { this.muted = !this.muted; return this.muted; }
}
