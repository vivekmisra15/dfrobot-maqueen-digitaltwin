import type { AudioCommand } from '../sim/runtime/RuntimeProtocol';

/**
 * Lightweight native Web Audio synthesizer supporting distinct voices for
 * the BBC micro:bit V2 onboard speaker and (in Phase 2) the Maqueen P0 passive buzzer.
 */
export class AudioEngine {
  private ctx: AudioContext | null = null;
  private muted = false;
  private activeNodes = new Map<
    AudioCommand['source'],
    { osc: OscillatorNode; gain: GainNode; timer?: ReturnType<typeof setTimeout> }
  >();

  public unlock(): void {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (muted) {
      this.stopAll();
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public handleCommand(cmd: AudioCommand): void {
    if (cmd.action === 'stop' || cmd.frequencyHz <= 0 || this.muted) {
      this.stopSource(cmd.source);
      return;
    }

    this.unlock();
    if (!this.ctx) return;

    this.stopSource(cmd.source);

    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    if (cmd.source === 'maqueen_buzzer') {
      osc.type = 'square';
      filter.type = 'bandpass';
      filter.frequency.value = Math.min(4500, Math.max(800, cmd.frequencyHz * 1.4));
      filter.Q.value = 1.8;
    } else {
      osc.type = 'triangle';
      filter.type = 'lowpass';
      filter.frequency.value = 5000;
    }

    osc.frequency.setValueAtTime(
      Math.max(30, Math.min(12000, cmd.frequencyHz)),
      this.ctx.currentTime
    );

    const peakGain = Math.max(0.01, Math.min(0.22, cmd.volume * 0.18));
    gain.gain.setValueAtTime(0.0001, this.ctx.currentTime);
    gain.gain.linearRampToValueAtTime(peakGain, this.ctx.currentTime + 0.006);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start();

    let timer: ReturnType<typeof setTimeout> | undefined;
    if (cmd.durationMs > 0) {
      timer = setTimeout(() => {
        this.stopSource(cmd.source);
      }, cmd.durationMs + 25);
    }

    this.activeNodes.set(cmd.source, { osc, gain, timer });
  }

  public stopSource(source: AudioCommand['source']): void {
    const active = this.activeNodes.get(source);
    if (!active) return;
    if (active.timer) clearTimeout(active.timer);
    try {
      if (this.ctx) {
        active.gain.gain.cancelScheduledValues(this.ctx.currentTime);
        active.gain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.01);
        active.osc.stop(this.ctx.currentTime + 0.03);
      } else {
        active.osc.stop();
      }
    } catch {
      // Oscillator already stopped
    }
    this.activeNodes.delete(source);
  }

  public stopAll(): void {
    this.stopSource('microbit_speaker');
    this.stopSource('maqueen_buzzer');
  }
}
