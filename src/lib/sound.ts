const SOUND_MUTE_STORAGE_KEY = 'fa_sound_muted_v1';

class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted: boolean;

  constructor() {
    let initialMuted = false;
    try {
      initialMuted = localStorage.getItem(SOUND_MUTE_STORAGE_KEY) === 'true';
    } catch {
      initialMuted = false;
    }
    this.muted = initialMuted;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    try {
      localStorage.setItem(SOUND_MUTE_STORAGE_KEY, String(muted));
    } catch {
      // Ignore storage quota errors
    }
  }

  public toggleMute(): boolean {
    this.setMuted(!this.muted);
    if (!this.muted) {
      this.playVoteLock();
    }
    return this.muted;
  }

  private getContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;

    if (!this.ctx) {
      try {
        this.ctx = new AudioCtx();
      } catch {
        return null;
      }
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private playTone(
    freq: number,
    durationSec: number,
    delaySec = 0,
    type: OscillatorType = 'sine',
    volume = 0.1
  ): void {
    const ctx = this.getContext();
    if (!ctx || ctx.state !== 'running') return;

    const now = ctx.currentTime + delaySec;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + durationSec + 0.02);
  }

  public playPlayerJoin(): void {
    this.playTone(523.25, 0.14, 0, 'triangle', 0.09);
    this.playTone(659.25, 0.18, 0.08, 'triangle', 0.1);
  }

  public playCountdownTick(urgent = false): void {
    this.playTone(urgent ? 880 : 660, 0.07, 0, 'sine', urgent ? 0.09 : 0.055);
  }

  public playTurnStart(): void {
    this.playTone(440, 0.12, 0, 'triangle', 0.1);
    this.playTone(554.37, 0.12, 0.09, 'triangle', 0.1);
    this.playTone(659.25, 0.22, 0.18, 'triangle', 0.12);
  }

  public playVoteLock(): void {
    this.playTone(493.88, 0.09, 0, 'sine', 0.09);
    this.playTone(739.99, 0.13, 0.06, 'sine', 0.09);
  }

  public playCaughtAccusation(): void {
    this.playTone(392, 0.15, 0, 'sawtooth', 0.06);
    this.playTone(466.16, 0.15, 0.12, 'sawtooth', 0.06);
    this.playTone(587.33, 0.35, 0.24, 'triangle', 0.11);
  }

  public playFakeArtistWin(): void {
    this.playTone(329.63, 0.14, 0, 'triangle', 0.09);
    this.playTone(392, 0.14, 0.11, 'triangle', 0.09);
    this.playTone(493.88, 0.14, 0.22, 'triangle', 0.1);
    this.playTone(659.25, 0.36, 0.33, 'triangle', 0.11);
  }

  public playWinnerFanfare(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      this.playTone(n, idx === notes.length - 1 ? 0.45 : 0.14, idx * 0.11, 'triangle', 0.11);
    });
  }
}

export const soundEngine = new SoundEngine();
