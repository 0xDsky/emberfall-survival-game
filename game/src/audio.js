// Sound, synthesised with WebAudio: no audio files, no network. Every sound is a few
// oscillators or filtered noise, built lazily on the first user gesture (browsers block audio
// before one). All of it is guarded: if audio is unavailable the game plays on silently.
import { MUTE_KEY } from './config.js';

export function createAudio() {
  let context = null;
  let muted = false;
  try {
    muted = window.localStorage.getItem(MUTE_KEY) === '1';
  } catch {
    muted = false;
  }

  function ensure() {
    if (context) {
      if (context.state === 'suspended') context.resume().catch(() => {});
      return context;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      context = new AC();
      return context;
    } catch {
      return null;
    }
  }

  function tone(freq, dur, type, gain, slideTo) {
    if (muted) return;
    const ctx = ensure();
    if (!ctx) return;
    try {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, ctx.currentTime);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), ctx.currentTime + dur);
      g.gain.setValueAtTime(gain, ctx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + dur + 0.02);
    } catch {
      // Sound is garnish: never let it break the game.
    }
  }

  function noise(dur, gain, filterFreq) {
    if (muted) return;
    const ctx = ensure();
    if (!ctx) return;
    try {
      const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
      const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = filterFreq;
      const g = ctx.createGain();
      g.gain.setValueAtTime(gain, ctx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur);
      src.connect(filter);
      filter.connect(g);
      g.connect(ctx.destination);
      src.start();
    } catch {
      // Sound is garnish: never let it break the game.
    }
  }

  return {
    unlock() {
      ensure();
    },
    isMuted() {
      return muted;
    },
    toggleMute() {
      muted = !muted;
      try {
        window.localStorage.setItem(MUTE_KEY, muted ? '1' : '0');
      } catch {
        // Storage can be off: the mute then lasts this visit only.
      }
      return muted;
    },
    chop() {
      noise(0.09, 0.25, 900);
      tone(140, 0.08, 'triangle', 0.18, 70);
    },
    pickup() {
      tone(660, 0.09, 'sine', 0.16, 990);
    },
    eat() {
      tone(300, 0.08, 'sine', 0.14, 420);
      tone(420, 0.07, 'sine', 0.1, 560);
    },
    hurt() {
      tone(220, 0.18, 'sawtooth', 0.2, 90);
      noise(0.12, 0.18, 600);
    },
    swing() {
      noise(0.12, 0.12, 2400);
    },
    hit() {
      tone(180, 0.1, 'square', 0.16, 90);
      noise(0.08, 0.16, 1200);
    },
    craft() {
      tone(520, 0.1, 'sine', 0.15, 780);
      tone(780, 0.14, 'sine', 0.12, 1040);
    },
    wolf() {
      tone(110, 0.5, 'sawtooth', 0.12, 70);
      tone(165, 0.4, 'sawtooth', 0.07, 90);
    },
    dawn() {
      tone(392, 0.16, 'sine', 0.14, 523);
      tone(523, 0.22, 'sine', 0.12, 659);
    },
    gameOver() {
      tone(330, 0.3, 'triangle', 0.16, 220);
      tone(220, 0.5, 'triangle', 0.14, 110);
    },
    fire() {
      noise(0.25, 0.05, 500);
    },
  };
}
