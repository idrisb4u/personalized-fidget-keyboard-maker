import { AcousticProfile } from '../types/fidget';

let audioCtx: AudioContext | null = null;

/**
 * Plays a synthesized Cherry MX switch click/thock tuned to the selected
 * sound profile ('loud', 'pitch', or 'soft') using Web Audio API.
 */
export function playSwitchClickSound(
  isDown = true,
  profile: AcousticProfile = 'soft'
): void {
  try {
    const Ctx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;
    if (!audioCtx) audioCtx = new Ctx();
    if (audioCtx.state === 'suspended') {
      void audioCtx.resume();
    }

    const now = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    const filter = audioCtx.createBiquadFilter();

    if (profile === 'loud') {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(isDown ? 290 : 380, now);
      osc.frequency.exponentialRampToValueAtTime(isDown ? 95 : 140, now + 0.045);

      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(isDown ? 1850 : 2300, now);
      filter.Q.setValueAtTime(1.4, now);

      gain.gain.setValueAtTime(0.32, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
    } else if (profile === 'pitch') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(isDown ? 640 : 780, now);
      osc.frequency.exponentialRampToValueAtTime(isDown ? 240 : 320, now + 0.028);

      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(isDown ? 3200 : 3700, now);
      filter.Q.setValueAtTime(2.6, now);

      gain.gain.setValueAtTime(0.2, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.036);
    } else {
      // 'soft': dampened, warm, muted low thock
      osc.type = 'sine';
      osc.frequency.setValueAtTime(isDown ? 150 : 195, now);
      osc.frequency.exponentialRampToValueAtTime(isDown ? 60 : 85, now + 0.038);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(isDown ? 580 : 720, now);
      filter.Q.setValueAtTime(0.9, now);

      gain.gain.setValueAtTime(0.11, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
    }

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(audioCtx.destination);

    osc.start(now);
    osc.stop(now + 0.06);
  } catch {
    // Ignore audio context restrictions
  }
}
