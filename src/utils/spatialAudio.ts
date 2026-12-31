import { AudioEmitterPreset } from '../types/sadeem';

/**
 * Lightweight local-first Web Audio API acoustic synthesizer for SADEEM Spatial Audio Anchors.
 * Demonstrates real-time Indoor Low-Pass Muffling via BiquadFilterNode without external audio downloads.
 */
class SpatialAudioPreviewEngine {
  private ctx: AudioContext | null = null;
  private activeStop: (() => void) | null = null;

  public stop(): void {
    if (this.activeStop) {
      this.activeStop();
      this.activeStop = null;
    }
  }

  public preview(
    preset: AudioEmitterPreset,
    volumePct: number,
    indoorMuffled: boolean,
    durationMs = 2600,
  ): boolean {
    this.stop();
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return false;
      if (!this.ctx) {
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }

      const ctx = this.ctx;
      const masterGain = ctx.createGain();
      const targetVol = Math.max(0.02, Math.min(0.45, (volumePct / 100) * 0.35));
      masterGain.gain.setValueAtTime(0.001, ctx.currentTime);
      masterGain.gain.linearRampToValueAtTime(targetVol, ctx.currentTime + 0.18);
      masterGain.gain.linearRampToValueAtTime(0.001, ctx.currentTime + durationMs / 1000);

      // Architectural Indoor Low-Pass Muffling Filter (~480 Hz indoors vs ~9500 Hz outdoors)
      const lowPass = ctx.createBiquadFilter();
      lowPass.type = 'lowpass';
      lowPass.frequency.setValueAtTime(indoorMuffled ? 480 : 9500, ctx.currentTime);
      lowPass.Q.setValueAtTime(0.8, ctx.currentTime);

      lowPass.connect(masterGain);
      masterGain.connect(ctx.destination);

      const sources: AudioNode[] = [];
      let timerId = 0;

      if (preset === 'birds_breeze') {
        // Gentle melodic two-note courtyard bird chirp + soft breeze
        const osc = ctx.createOscillator();
        const chirpGain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(2200, ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(3100, ctx.currentTime + 0.16);
        osc.frequency.exponentialRampToValueAtTime(2400, ctx.currentTime + 0.32);
        osc.frequency.setValueAtTime(2600, ctx.currentTime + 0.9);
        osc.frequency.exponentialRampToValueAtTime(3400, ctx.currentTime + 1.15);
        chirpGain.gain.setValueAtTime(0.35, ctx.currentTime);
        osc.connect(chirpGain);
        chirpGain.connect(lowPass);
        osc.start();
        osc.stop(ctx.currentTime + durationMs / 1000);
        sources.push(osc);
      } else {
        // Filtered noise bed tailored for Pool Water, Wind, Distant City, or Custom WAV preview
        const bufferLen = Math.floor(ctx.sampleRate * (durationMs / 1000));
        const noiseBuf = ctx.createBuffer(1, bufferLen, ctx.sampleRate);
        const out = noiseBuf.getChannelData(0);
        let lastOut = 0;
        for (let i = 0; i < bufferLen; i++) {
          const white = Math.random() * 2 - 1;
          // Pink/brown smoothing
          lastOut = (lastOut + 0.04 * white) / 1.04;
          out[i] = lastOut * (preset === 'pool_water' ? 2.4 : 1.8);
        }
        const noise = ctx.createBufferSource();
        noise.buffer = noiseBuf;

        const characterFilter = ctx.createBiquadFilter();
        characterFilter.type = preset === 'pool_water' ? 'bandpass' : 'lowpass';
        characterFilter.frequency.setValueAtTime(
          preset === 'pool_water' ? 920 : preset === 'wind' ? 420 : 280,
          ctx.currentTime,
        );
        characterFilter.Q.setValueAtTime(preset === 'pool_water' ? 1.4 : 0.7, ctx.currentTime);

        noise.connect(characterFilter);
        characterFilter.connect(lowPass);
        noise.start();
        sources.push(noise);
      }

      const stopFn = () => {
        window.clearTimeout(timerId);
        for (const s of sources) {
          try {
            if ('stop' in s && typeof (s as AudioBufferSourceNode).stop === 'function') {
              (s as AudioBufferSourceNode).stop();
            }
          } catch {
            // already stopped
          }
        }
        try {
          masterGain.disconnect();
        } catch {
          // ignore
        }
      };

      timerId = window.setTimeout(stopFn, durationMs + 50);
      this.activeStop = stopFn;
      return true;
    } catch {
      return false;
    }
  }
}

export const spatialAudioEngine = new SpatialAudioPreviewEngine();
