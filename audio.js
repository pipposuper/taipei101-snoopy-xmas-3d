// Audio Controller:
// 1. Plays local BGM (/assets/audio/bgm.mp3) if present, or synthesizes a cozy winter holiday music-box loop via Web Audio API.
// 2. Supports /api/tts (OpenRouter Gemini TTS) with automatic fallback to browser zh-TW Web Speech API.
// 3. Smoothly ducks BGM volume (0.28 -> 0.06) while voice narration is speaking.

const MUSIC_BOX_NOTES = [
  523.25, 659.25, 783.99, 659.25, // C5 E5 G5 E5
  587.33, 698.46, 880.0, 698.46,  // D5 F5 A5 F5
  659.25, 783.99, 1046.5, 783.99, // E5 G5 C6 G5
  587.33, 783.99, 987.77, 783.99, // D5 G5 B5 G5
];

export class AudioController {
  constructor(onStatusChange) {
    this.onStatusChange = onStatusChange || (() => {});
    this.bgmPlaying = false;
    this.isSpeaking = false;
    this.audioStatus = { hasBgm: false, bgmUrl: null, ttsReady: false };

    this.bgmAudio = null;
    this.ttsAudio = null;
    this.ctx = null;
    this.masterGain = null;
    this.synthTimer = null;
    this.noteIdx = 0;

    this._fetchStatus();
  }

  async _fetchStatus() {
    const isLocal =
      window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
    if (!isLocal) return;
    try {
      const res = await fetch('/api/audio-status');
      if (res.ok) {
        this.audioStatus = await res.json();
        this.onStatusChange({ ...this.audioStatus, bgmPlaying: this.bgmPlaying, isSpeaking: this.isSpeaking });
      }
    } catch {
      // Static mode fallback
    }
  }

  _ensureSynth() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.28;
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  }

  _playCelestaNote(freq) {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const harm = this.ctx.createOscillator();
    const env = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);
    harm.type = 'triangle';
    harm.frequency.setValueAtTime(freq * 2, now);

    const harmGain = this.ctx.createGain();
    harmGain.gain.value = 0.14;

    env.gain.setValueAtTime(0.0001, now);
    env.gain.exponentialRampToValueAtTime(0.22, now + 0.03);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 1.15);

    osc.connect(env);
    harm.connect(harmGain);
    harmGain.connect(env);
    env.connect(this.masterGain);

    osc.start(now);
    harm.start(now);
    osc.stop(now + 1.2);
    harm.stop(now + 1.2);
  }

  toggleBgm() {
    if (this.bgmPlaying) {
      this.stopBgm();
    } else {
      this.startBgm();
    }
    return this.bgmPlaying;
  }

  startBgm() {
    if (this.bgmPlaying) return;
    this.bgmPlaying = true;

    if (this.audioStatus.hasBgm && this.audioStatus.bgmUrl) {
      if (!this.bgmAudio) {
        this.bgmAudio = new Audio(this.audioStatus.bgmUrl);
        this.bgmAudio.loop = true;
      }
      this.bgmAudio.volume = this.isSpeaking ? 0.06 : 0.28;
      this.bgmAudio.play().catch(() => {});
    } else {
      this._ensureSynth();
      this._setVolume(this.isSpeaking ? 0.06 : 0.28);
      this._playCelestaNote(MUSIC_BOX_NOTES[this.noteIdx++ % MUSIC_BOX_NOTES.length]);
      this.synthTimer = window.setInterval(() => {
        if (!this.bgmPlaying) return;
        this._playCelestaNote(MUSIC_BOX_NOTES[this.noteIdx++ % MUSIC_BOX_NOTES.length]);
      }, 640);
    }

    this.onStatusChange({ bgmPlaying: true, isSpeaking: this.isSpeaking });
  }

  stopBgm() {
    this.bgmPlaying = false;
    if (this.bgmAudio) {
      this.bgmAudio.pause();
    }
    if (this.synthTimer) {
      clearInterval(this.synthTimer);
      this.synthTimer = null;
    }
    this.onStatusChange({ bgmPlaying: false, isSpeaking: this.isSpeaking });
  }

  _setVolume(vol) {
    if (this.bgmAudio) {
      this.bgmAudio.volume = vol;
    }
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(vol, this.ctx.currentTime, 0.15);
    }
  }

  stopNarration() {
    this.isSpeaking = false;
    if (this.ttsAudio) {
      this.ttsAudio.pause();
      this.ttsAudio = null;
    }
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    this._setVolume(0.28);
    this.onStatusChange({ bgmPlaying: this.bgmPlaying, isSpeaking: false });
  }

  async playNarration(island) {
    this.stopNarration();
    if (!island) return;

    const script = `${island.name}，位於${island.district}。${island.summary}`;
    this.isSpeaking = true;
    this._setVolume(0.06); // Duck BGM while narrating
    this.onStatusChange({ bgmPlaying: this.bgmPlaying, isSpeaking: true });

    // Try server /api/tts first if ready
    if (this.audioStatus.ttsReady) {
      try {
        const res = await fetch('/api/tts', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id: island.id, text: script }),
        });
        if (res.ok) {
          const blob = await res.blob();
          const url = URL.createObjectURL(blob);
          this.ttsAudio = new Audio(url);
          this.ttsAudio.onended = () => {
            URL.revokeObjectURL(url);
            this.stopNarration();
          };
          this.ttsAudio.onerror = () => this.stopNarration();
          await this.ttsAudio.play();
          return;
        }
      } catch {
        // Fallback to Web Speech API
      }
    }

    // Graceful zero-key browser voice guide (zh-TW)
    if ('speechSynthesis' in window) {
      const utter = new SpeechSynthesisUtterance(script);
      utter.lang = 'zh-TW';
      utter.rate = 1.02;
      utter.onend = () => this.stopNarration();
      utter.onerror = () => this.stopNarration();
      window.speechSynthesis.speak(utter);
    } else {
      this.stopNarration();
    }
  }
}
