/**
 * Modular Audio & Voice Engine
 * -----------------------------------------------------------
 * Saat ini menggunakan:
 * 1) Web Audio API untuk efek suara ceria & suara hewan sintetis.
 * 2) Web Speech API (id-ID) untuk membacakan teks.
 *
 * Nanti saat suara Anda (Voice Cloning / rekaman MP3) sudah siap:
 * - Cukup isi `customAudioFiles[audioKey]` dengan path file MP3/WAV, ATAU
 * - Sambungkan `speakWithCustomAPI(text)` ke endpoint TTS / ElevenLabs Anda.
 */
window.VoiceEngine = (() => {
  let audioCtx = null;
  let speechRate = Number(localStorage.getItem('taman_ceria_rate') || '0.95');
  let speechPitch = 1.15;
  let voiceMode = localStorage.getItem('taman_ceria_voice_mode') || 'gadis'; // 'gadis' | 'ardi' | 'browser' | 'silent-tts' | 'custom-demo'
  let selectedVoiceURI = localStorage.getItem('taman_ceria_voice_uri') || '';
  let voicePreset = localStorage.getItem('taman_ceria_voice_preset') || 'bunda';
  let activeVoiceAudio = null;

  // Peta file audio lokal jika nanti Anda merekam/generate per item:
  // Contoh: { cat: 'audio/kucing.mp3', masjid: 'audio/masjid.mp3' }
  const customAudioFiles = {};

  function ensureAudioCtx() {
    if (!audioCtx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (Ctx) audioCtx = new Ctx();
    }
    if (audioCtx && audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  }

  function setRate(rate) {
    speechRate = Number(rate) || 0.9;
    localStorage.setItem('taman_ceria_rate', String(speechRate));
  }

  function setMode(mode) {
    voiceMode = mode;
    localStorage.setItem('taman_ceria_voice_mode', mode);
  }

  function setVoiceURI(uri) {
    selectedVoiceURI = uri || '';
    localStorage.setItem('taman_ceria_voice_uri', selectedVoiceURI);
  }

  function setPreset(preset) {
    voicePreset = preset || 'bunda';
    localStorage.setItem('taman_ceria_voice_preset', voicePreset);
    if (voicePreset === 'kakak') speechPitch = 1.32;
    else if (voicePreset === 'ayah') speechPitch = 0.85;
    else speechPitch = 1.15;
  }

  function getAvailableVoices() {
    if (!('speechSynthesis' in window)) return [];
    const all = window.speechSynthesis.getVoices() || [];
    // Urutkan suara Indonesia (id) di paling atas
    return [...all].sort((a, b) => {
      const aId = (a.lang || '').toLowerCase().startsWith('id') ? 0 : 1;
      const bId = (b.lang || '').toLowerCase().startsWith('id') ? 0 : 1;
      if (aId !== bId) return aId - bId;
      return (a.name || '').localeCompare(b.name || '');
    });
  }

  // Terapkan preset awal
  setPreset(voicePreset);

  function updateCaption(text) {
    const el = document.getElementById('speech-caption-text');
    if (el && text) el.textContent = text;
  }

  function stopSpeaking() {
    if (activeVoiceAudio) {
      activeVoiceAudio.pause();
      activeVoiceAudio.currentTime = 0;
      activeVoiceAudio = null;
    }
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  }

  /**
   * Fungsi utama untuk membacakan teks.
   * Semua mode game memanggil fungsi ini.
   */
  function speak(text, options = {}) {
    const { audioKey = null, onEnd = null } = options;
    updateCaption(text);

    // 1. Jika nanti ada file rekaman / hasil voice clone lokal untuk key ini:
    if (audioKey && customAudioFiles[audioKey]) {
      stopSpeaking();
      const audio = new Audio(customAudioFiles[audioKey]);
      activeVoiceAudio = audio;
      if (onEnd) audio.onended = onEnd;
      audio.play().catch(() => {});
      return;
    }

    // 2. Suara Natural Indonesia (MP3 Real Voice: Gadis / Ardi)
    if ((voiceMode === 'gadis' || voiceMode === 'ardi') && audioKey) {
      stopSpeaking();
      const mp3Path = `assets/voices/${voiceMode}/${audioKey}.mp3`;
      const audio = new Audio(mp3Path);
      audio.playbackRate = Math.max(0.75, Math.min(1.25, speechRate));
      activeVoiceAudio = audio;
      if (onEnd) audio.onended = onEnd;
      audio.onerror = () => speakWithBrowser(text, onEnd);
      audio.play().catch(() => speakWithBrowser(text, onEnd));
      return;
    }

    // Mode hening teks: hanya tampilkan teks di layar & bunyikan suara hewan
    if (voiceMode === 'silent-tts') {
      if (onEnd) setTimeout(onEnd, 600);
      return;
    }

    speakWithBrowser(text, onEnd);
  }

  function speakWithBrowser(text, onEnd) {
    if (!('speechSynthesis' in window)) {
      if (onEnd) setTimeout(onEnd, 900);
      return;
    }

    stopSpeaking();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = 'id-ID';
    utter.rate = speechRate;
    utter.pitch = speechPitch;

    const voices = window.speechSynthesis.getVoices();
    let chosenVoice = null;
    if (selectedVoiceURI) {
      chosenVoice = voices.find((v) => v.voiceURI === selectedVoiceURI) || null;
    }
    if (!chosenVoice) {
      chosenVoice = voices.find((v) => v.lang && v.lang.toLowerCase().startsWith('id')) || null;
    }
    if (chosenVoice) {
      utter.voice = chosenVoice;
      utter.lang = chosenVoice.lang || 'id-ID';
    }

    if (onEnd) utter.onend = onEnd;
    window.speechSynthesis.speak(utter);
  }

  // ---- Sound Effects (Web Audio API) ----

  function playTapPop() {
    const ctx = ensureAudioCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(360, now);
    osc.frequency.exponentialRampToValueAtTime(620, now + 0.08);
    gain.gain.setValueAtTime(0.16, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  function playSuccessChime() {
    const ctx = ensureAudioCtx();
    if (!ctx) return;
    const notes = [523.25, 659.25, 783.99, 1046.5]; // C5 E5 G5 C6
    notes.forEach((freq, idx) => {
      const now = ctx.currentTime + idx * 0.09;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.2, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.3);
    });
  }

  function playGentleBoing() {
    const ctx = ensureAudioCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(280, now);
    osc.frequency.exponentialRampToValueAtTime(190, now + 0.18);
    gain.gain.setValueAtTime(0.15, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.22);
  }

  let activeAnimalAudio = null;
  let activeAnimalTimer = null;

  function stopAnimalAudio() {
    if (activeAnimalTimer) {
      clearTimeout(activeAnimalTimer);
      activeAnimalTimer = null;
    }
    if (activeAnimalAudio) {
      activeAnimalAudio.pause();
      activeAnimalAudio.currentTime = 0;
      activeAnimalAudio = null;
    }
  }

  const realAnimalSounds = {
    kucing: 'assets/sounds/kucing.ogg',
    sapi: 'assets/sounds/sapi.ogg',
    kambing: 'assets/sounds/kambing.ogg',
    ayam: 'assets/sounds/ayam.ogg',
    bebek: 'assets/sounds/bebek.ogg',
    burung: 'assets/sounds/burung.ogg',
    gajah: 'assets/sounds/gajah.ogg',
  };

  /**
   * Memutar suara hewan ASLI (file rekaman .ogg), dibatasi maks 2.6 detik
   * agar pas untuk balita, lalu otomatis lanjut membacakan narasi.
   * Jika file tidak tersedia/tidak didukung browser, otomatis fallback ke synth.
   */
  function playAnimalSound(animalId, onDone) {
    stopAnimalAudio();
    const src = realAnimalSounds[animalId];
    if (src) {
      try {
        const audio = new Audio(src);
        activeAnimalAudio = audio;
        let finished = false;
        const finish = () => {
          if (finished) return;
          finished = true;
          stopAnimalAudio();
          if (onDone) onDone();
        };

        audio.onended = finish;
        audio.onerror = () => {
          if (finished) return;
          finished = true;
          stopAnimalAudio();
          playAnimalSynth(animalId, onDone);
        };

        audio.play().then(() => {
          activeAnimalTimer = setTimeout(finish, 2600);
        }).catch(() => {
          if (!finished) {
            finished = true;
            stopAnimalAudio();
            playAnimalSynth(animalId, onDone);
          }
        });
        return;
      } catch (e) {
        // fallback ke synth
      }
    }
    playAnimalSynth(animalId, onDone);
  }

  function playAnimalSynth(animalId, onDone) {
    const ctx = ensureAudioCtx();
    if (!ctx) {
      if (onDone) onDone();
      return;
    }

    const now = ctx.currentTime;
    let duration = 0.65;

    if (animalId === 'kucing') {
      // Meow: naik lalu turun lembut
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(480, now);
      osc.frequency.linearRampToValueAtTime(760, now + 0.18);
      osc.frequency.exponentialRampToValueAtTime(390, now + 0.62);
      gain.gain.setValueAtTime(0.01, now);
      gain.gain.linearRampToValueAtTime(0.24, now + 0.1);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.65);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.66);
    } else if (animalId === 'sapi') {
      // Moo: rendah & panjang
      duration = 0.8;
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(145, now);
      osc.frequency.linearRampToValueAtTime(118, now + 0.75);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(420, now);
      gain.gain.setValueAtTime(0.01, now);
      gain.gain.linearRampToValueAtTime(0.22, now + 0.12);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.78);
      osc.connect(filter).connect(gain).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.8);
    } else if (animalId === 'kambing') {
      // Mbeek: vibrato cepat
      const osc = ctx.createOscillator();
      const lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(290, now);
      lfo.frequency.setValueAtTime(18, now);
      lfoGain.gain.setValueAtTime(25, now);
      lfo.connect(lfoGain).connect(osc.frequency);
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(900, now);
      gain.gain.setValueAtTime(0.18, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.62);
      osc.connect(filter).connect(gain).connect(ctx.destination);
      lfo.start(now);
      osc.start(now);
      lfo.stop(now + 0.64);
      osc.stop(now + 0.64);
    } else if (animalId === 'ayam') {
      // Kukuruyuk: 4 nada ceria
      duration = 0.72;
      [520, 660, 580, 780].forEach((f, i) => {
        const t = now + i * 0.14;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'square';
        osc.frequency.setValueAtTime(f, t);
        gain.gain.setValueAtTime(0.1, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
        osc.connect(gain).connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 0.13);
      });
    } else if (animalId === 'bebek') {
      // Kwek-kwek: 2 bunyi nasal pendek
      duration = 0.55;
      [0, 0.24].forEach((offset) => {
        const t = now + offset;
        const osc = ctx.createOscillator();
        const filter = ctx.createBiquadFilter();
        const gain = ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(340, t);
        osc.frequency.exponentialRampToValueAtTime(250, t + 0.16);
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(950, t);
        gain.gain.setValueAtTime(0.24, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
        osc.connect(filter).connect(gain).connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 0.19);
      });
    } else if (animalId === 'burung') {
      // Cit-cit-cit: kicau tinggi
      duration = 0.6;
      [0, 0.18, 0.36].forEach((offset) => {
        const t = now + offset;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(1400, t);
        osc.frequency.exponentialRampToValueAtTime(2300, t + 0.1);
        gain.gain.setValueAtTime(0.16, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
        osc.connect(gain).connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 0.13);
      });
    } else if (animalId === 'gajah') {
      // Terompet gajah
      duration = 0.72;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(220, now);
      osc.frequency.exponentialRampToValueAtTime(520, now + 0.25);
      osc.frequency.exponentialRampToValueAtTime(380, now + 0.68);
      gain.gain.setValueAtTime(0.16, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.7);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.71);
    } else {
      // Unta / default hangat
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(180, now);
      osc.frequency.linearRampToValueAtTime(140, now + 0.5);
      gain.gain.setValueAtTime(0.2, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.55);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.56);
    }

    if (onDone) {
      setTimeout(onDone, Math.round(duration * 1000));
    }
  }

  return {
    speak,
    stopSpeaking,
    stopAnimalAudio,
    setRate,
    setMode,
    setVoiceURI,
    setPreset,
    getAvailableVoices,
    playTapPop,
    playSuccessChime,
    playGentleBoing,
    playAnimalSound,
  };
})();
