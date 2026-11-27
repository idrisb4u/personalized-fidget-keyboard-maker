let audioCtx: AudioContext | null = null;

/**
 * Plays a crisp, subtle synthesized Cherry MX tactile click/thock sound
 * using Web Audio API when testing keys in the WYSIWYG viewport.
 */
export function playSwitchClickSound(isDown = true): void {
  try {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;
    if (!audioCtx) audioCtx = new Ctx();
    if (audioCtx.state === 'suspended') {
      void audioCtx.resume();
    }

    const now = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    const filter = audioCtx.createBiquadFilter();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(isDown ? 260 : 340, now);
    osc.frequency.exponentialRampToValueAtTime(isDown ? 90 : 140, now + 0.032);

    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(isDown ? 1400 : 1900, now);
    filter.Q.setValueAtTime(1.8, now);

    gain.gain.setValueAtTime(0.16, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.04);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(audioCtx.destination);

    osc.start(now);
    osc.stop(now + 0.045);
  } catch {
    // Ignore audio context restrictions
  }
}
